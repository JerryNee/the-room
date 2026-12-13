// Compact BVH for the non-planar part of the studio bake. Each unique model
// vertex receives a short-range cosine-weighted hemisphere in world space.
// The result is a visibility byte, independent of view and light direction.
#pragma once
#include <array>
#include <atomic>

namespace contact {
using V = std::array<float, 3>;
struct Probe { V point, normal; float radius; };
struct Triangle { V a, b, c; };
struct Node {
    V lo = {1e9f, 1e9f, 1e9f}, hi = {-1e9f, -1e9f, -1e9f};
    int first, end, left = -1, right = -1;
    void grow(const V& v) {
        for (int i = 0; i < 3; ++i) {
            lo[i] = std::min(lo[i], v[i]);
            hi[i] = std::max(hi[i], v[i]);
        }
    }
};

V operator-(const V& a, const V& b) { return {a[0]-b[0], a[1]-b[1], a[2]-b[2]}; }
V operator+(const V& a, const V& b) { return {a[0]+b[0], a[1]+b[1], a[2]+b[2]}; }
V operator*(const V& a, float t) { return {a[0]*t, a[1]*t, a[2]*t}; }
float dot(const V& a, const V& b) { return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
V cross(const V& a, const V& b) {
    return {a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]};
}

struct Scene {
    std::vector<Node> nodes;
    std::vector<Triangle> faces;

    int split(int first, int end) {
        int id = int(nodes.size());
        nodes.emplace_back();
        Node& node = nodes[id];
        node.first = first;
        node.end = end;
        for (int j = first; j < end; ++j) {
            node.grow(faces[j].a);
            node.grow(faces[j].b);
            node.grow(faces[j].c);
        }
        if (end - first > 8) {
            V size = node.hi - node.lo;
            int axis = int(std::max_element(size.begin(), size.end()) - size.begin());
            auto centroid = [&](const Triangle& t) { return t.a[axis] + t.b[axis] + t.c[axis]; };
            int mid = (first + end) / 2;
            std::nth_element(faces.begin()+first, faces.begin()+mid, faces.begin()+end,
                [&](const Triangle& a, const Triangle& b) { return centroid(a) < centroid(b); });
            nodes[id].left = split(first, mid);
            nodes[id].right = split(mid, end);
        }
        return id;
    }

    float trace(int id, const V& p, const V& d, const V& inv, float limit) const {
        const Node& node = nodes[id];
        float near = 0, far = limit;
        for (int i = 0; i < 3; ++i) {
            float a = (node.lo[i] - p[i]) * inv[i], b = (node.hi[i] - p[i]) * inv[i];
            near = std::max(near, std::min(a, b));
            far = std::min(far, std::max(a, b));
        }
        if (near > far) return limit;
        if (node.left >= 0) {
            return trace(node.right, p, d, inv, trace(node.left, p, d, inv, limit));
        }
        for (int i = node.first; i < node.end; ++i) {
            const auto& face = faces[i];
            V a = face.b - face.a, b = face.c - face.a, r = cross(d, b);
            float det = dot(a, r);
            if (std::abs(det) < 1e-11f) continue;
            V s = p - face.a;
            float u = dot(s, r) / det;
            if (u < 0 || u > 1) continue;
            V q = cross(s, a);
            float v = dot(d, q) / det;
            if (v < 0 || u + v > 1) continue;
            float t = dot(b, q) / det;
            if (t > .00008f && t < limit) limit = t;
        }
        return limit;
    }

    unsigned char visibility(const Probe& probe, const std::vector<V>& directions) const {
        V n = probe.normal;
        if (probe.radius <= 0 || dot(n, n) < .5f) return 255;
        V u = cross(n, std::abs(n[1]) > .95f ? V{1,0,0} : V{0,1,0});
        u = u * (1.f / std::sqrt(dot(u, u)));
        V v = cross(n, u), p = probe.point + n * .00055f;
        float blocked = 0;
        for (const V& local : directions) {
            V d = u * local[0] + v * local[1] + n * local[2];
            V inv;
            for (int i = 0; i < 3; ++i) inv[i] = std::abs(d[i]) > 1e-8f ? 1.f / d[i] : 1e8f;
            float w = 1.f - trace(0, p, d, inv, probe.radius) / probe.radius;
            blocked += w * w;
        }
        return (unsigned char)std::round(255.f * std::exp(-2.17f * blocked / directions.size()));
    }
};

bool bake(const char* model, const char* input, const char* output, int samples) {
    std::ifstream world(model, std::ios::binary | std::ios::ate);
    std::ifstream points(input, std::ios::binary | std::ios::ate);
    if (!world || !points || world.tellg() <= 0 || points.tellg() <= 0 || samples < 1) return false;
    Scene scene;
    scene.faces.resize(world.tellg() / sizeof(Triangle));
    std::vector<Probe> probes(points.tellg() / sizeof(Probe));
    world.seekg(0).read(reinterpret_cast<char*>(scene.faces.data()), scene.faces.size()*sizeof(Triangle));
    points.seekg(0).read(reinterpret_cast<char*>(probes.data()), probes.size()*sizeof(Probe));
    if (!world || !points) return false;
    scene.split(0, int(scene.faces.size()));
    std::vector<V> directions;
    for (int j = 0; j < samples; ++j) {
        float theta = j * 2.39996323f;
        float r2 = (j + .5f) / samples;
        directions.push_back({std::sqrt(r2)*std::cos(theta), std::sqrt(r2)*std::sin(theta), std::sqrt(1.f-r2)});
    }
    std::vector<unsigned char> result(probes.size());
    std::vector<std::thread> threads;
    std::atomic<size_t> next{0};
    int workers = std::clamp(int(std::thread::hardware_concurrency()) - 2, 1, 6);
    for (int i = 0; i < workers; ++i) threads.emplace_back([&] {
        for (size_t start; (start = next.fetch_add(64)) < probes.size();) {
            for (size_t j = start; j < std::min(start+64, probes.size()); ++j) {
                result[j] = scene.visibility(probes[j], directions);
            }
        }
    });
    for (auto& thread : threads) thread.join();
    std::ofstream out(output, std::ios::binary);
    out.write(reinterpret_cast<char*>(result.data()), result.size());
    std::cout << "Contact visibility baked at " << probes.size() << " vertices." << std::endl;
    return bool(out);
}
}
