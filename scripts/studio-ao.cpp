// Offline cosine-weighted ambient visibility. A depth raster per light direction
// shares the ray work over a whole flat receiver, including curved occluders.
#include <algorithm>
#include <cmath>
#include <fstream>
#include <iostream>
#include <string>
#include <thread>
#include <vector>
#include "studio-contact.hpp"

using namespace std;
struct Point { float u, v, d; };
struct Face { Point a, b, c; };
struct WorldFace { float xyz[3][3]; };

struct Island {
    string axes;
    float plane, u, v, length, depth;
    int x, y, width, height;
    float radius;
    vector<Face> faces;

    void collect(const vector<WorldFace>& world) {
        int i = axes[0] - 'x', j = axes[1] - 'x', k = axes[2] - 'x';
        const auto local = [&](const float* p) -> Point {
            // A small offset suppresses coplanar self-shadow without losing the
            // edge where a thin object (paper, leather) touches the wood.
            return {p[i] - u, p[j] - v, p[k] - plane - .00025f};
        };
        for (const auto& tri : world) {
            Point a = local(tri.xyz[0]), b = local(tri.xyz[1]), c = local(tri.xyz[2]);
            if (max({a.d,b.d,c.d}) <= 0 || min({a.d,b.d,c.d}) >= radius ||
                max({a.u,b.u,c.u}) <= -radius || min({a.u,b.u,c.u}) >= length + radius ||
                max({a.v,b.v,c.v}) <= -radius || min({a.v,b.v,c.v}) >= depth + radius) continue;
            faces.push_back({a,b,c});
        }
    }

    void raster(Point a, Point b, Point c, float* z) const {
        if (a.v > b.v) swap(a,b);
        if (b.v > c.v) swap(b,c);
        if (a.v > b.v) swap(a,b);
        int first = max(0, int(ceil(a.v))), last = min(height - 1, int(floor(c.v)));
        if (first > last || a.v == c.v) return;
        auto interpolate = [](Point p, Point q, float y) -> Point {
            float t = (y - p.v) / (q.v - p.v);
            return {p.u + t * (q.u - p.u), y, p.d + t * (q.d - p.d)};
        };
        for (int row = first; row <= last; ++row) {
            Point l = interpolate(a, c, row);
            Point r = (row < b.v || b.v == c.v) ? interpolate(a, b, row) : interpolate(b, c, row);
            if (l.u > r.u) swap(l,r);
            int start = max(0, int(ceil(l.u))), end = min(width - 1, int(floor(r.u)));
            if (start > end || l.u == r.u) continue;
            float step = (r.d - l.d) / (r.u - l.u);
            float* line = z + row * width;
            for (int col = start; col <= end; ++col) {
                float d = l.d + step * (col - l.u);
                if (d > 0 && d < line[col]) line[col] = d;
            }
        }
    }

    void sample(int index, int count, vector<float>& z, vector<float>& sum) const {
        // A Fibonacci disk mapped to a cosine hemisphere. Project all triangles
        // along this direction onto the island and retain the first blocker.
        float r2 = (index + .5f) / count, normal = sqrt(1.f - r2);
        float angle = index * 2.39996323f, slope = sqrt(r2) / normal;
        float su = slope * cos(angle), sv = slope * sin(angle);
        float limit = normal * radius, sx = width / length, sy = height / depth;
        auto project = [&](Point p) -> Point {
            return {(p.u - p.d * su) * sx - .5f, (p.v - p.d * sv) * sy - .5f, p.d};
        };
        fill(z.begin(), z.end(), limit);
        for (const Face& f : faces) {
            if (min({f.a.d,f.b.d,f.c.d}) >= limit) continue;
            Point a = project(f.a), b = project(f.b), c = project(f.c);
            if (max({a.u,b.u,c.u}) < 0 || min({a.u,b.u,c.u}) >= width ||
                max({a.v,b.v,c.v}) < 0 || min({a.v,b.v,c.v}) >= height) continue;
            raster(a,b,c,z.data());
        }
        for (size_t i = 0; i < z.size(); ++i) {
            float w = 1.f - z[i] / limit;
            sum[i] += w * w;
        }
    }

    void bake(int samples, vector<unsigned char>& image, int size) const {
        int pixels = width * height;
        int workers = min(samples, min(6, max(1, int(thread::hardware_concurrency()) - 2)));
        vector<vector<float>> sums(workers, vector<float>(pixels));
        vector<thread> threads;
        for (int i = 0; i < workers; ++i) {
            threads.emplace_back([&, i] {
                vector<float> z(pixels);
                for (int j = i; j < samples; j += workers) sample(j, samples, z, sums[i]);
            });
        }
        for (auto& t : threads) t.join();
        double average = 0;
        int darkest = 255;
        for (int i = 0; i < pixels; ++i) {
            float occlusion = 0;
            for (const auto& sum : sums) occlusion += sum[i];
            // Contact contrast survives the broad indirect daylight and ACES shoulder.
            float visibility = clamp(1.f - .93f * occlusion / samples, .07f, 1.f);
            visibility *= .64f + .36f * visibility;
            int gray = int(255 * visibility + .5f);
            image[(y + i / width) * size + x + i % width] = gray;
            darkest = min(darkest,gray);
            average += gray;
        }
        // Extend edges into the gutter to prevent bright seams in lower mips.
        for (int row = -4; row < height + 4; ++row) {
            for (int col = -4; col < width + 4; ++col) {
                if (row >= 0 && row < height && col >= 0 && col < width) continue;
                int ix = x + clamp(col, 0, width - 1);
                int iy = y + clamp(row, 0, height - 1);
                image[(y + row) * size + x + col] = image[iy * size + ix];
            }
        }
        cout << axes << " at " << plane << ": " << faces.size() << " triangles, minimum "
             << darkest << ", mean " << average / pixels << endl;
    }
};

int main(int argc, char** argv) {
    if (argc == 6 && string(argv[1]) == "--contact")
        return contact::bake(argv[2], argv[3], argv[4], stoi(argv[5])) ? 0 : 1;
    if (argc != 3) return 1;
    ifstream input(argv[1], ios::binary | ios::ate);
    if (!input || input.tellg() <= 0) return 1;
    vector<WorldFace> world(input.tellg() / sizeof(WorldFace));
    input.seekg(0);
    input.read(reinterpret_cast<char*>(world.data()), world.size() * sizeof(WorldFace));
    int size, samples;
    if (!input || !(cin >> size >> samples)) return 1;
    vector<unsigned char> image(size * size, 255);
    while (true) {
        Island p;
        if (!(cin >> p.axes)) break;
        if (!(cin >> p.plane >> p.u >> p.v >> p.length >> p.depth >> p.x >> p.y >> p.width >> p.height >> p.radius)) return 1;
        if (p.x < 4 || p.y < 4 || p.x + p.width + 4 > size || p.y + p.height + 4 > size) return 1;
        p.collect(world);
        p.bake(samples, image, size);
    }
    ofstream pgm(argv[2], ios::binary);
    pgm << "P5\n" << size << ' ' << size << "\n255\n";
    pgm.write(reinterpret_cast<char*>(image.data()), image.size());
    return pgm ? 0 : 1;
}
