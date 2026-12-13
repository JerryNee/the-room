import * as THREE from 'three';

// Shared by the offline visibility bake and its world-space projector.
// Pixel rectangles use a top-left origin. Every island has a gutter for mipmaps.
export const atlasSize = 2048;
type Island = {
    axes: 'xzy' | 'xyz' | 'zyx';
    plane: number;
    extent: [number, number, number, number]; // u, v, width, height (metres)
    rect: [number, number, number, number];
    radius: number;
};
export const islands: Island[] = [
    { axes: 'xzy', plane: 0, extent: [-2.65, -6.5, 6.25, 6.9], rect: [1028, 4, 1016, 1120], radius: 2.8 },
    { axes: 'xzy', plane: .92, extent: [-1.45, -5.52, 2.9, 1.13], rect: [4, 4, 1016, 396], radius: .83 },
    { axes: 'xzy', plane: .926, extent: [-.65, -4.97, 1.3, .525], rect: [1028, 1132, 826, 335], radius: .83 },
    { axes: 'xzy', plane: .93, extent: [-1.329, -4.758, .23, .23], rect: [1862, 1132, 182, 182], radius: .23 },
    { axes: 'xzy', plane: 1.007, extent: [.828, -4.901, .38, .38], rect: [1862, 1322, 182, 182], radius: .22 },
    { axes: 'xzy', plane: 1.06, extent: [-.71, -5.43, 1.42, .45], rect: [4, 408, 1016, 308], radius: .7 },
    ...[.89, 1.352, 1.814, 2.276].map((plane, i): Island => ({
        axes: 'xzy', plane, extent: [.83, -6.46, 2.4, .45], rect: [1544, 1540 + i * 120, 500, 95], radius: .65,
    })),
    { axes: 'xyz', plane: -6.5, extent: [-2.65, 0, 6.25, 3.95], rect: [4, 726, 1016, 475], radius: 1.8 },
    { axes: 'xyz', plane: -6.486, extent: [-2.65, 0, 6.25, 1.02], rect: [4, 1209, 1016, 163], radius: 1.8 },
    { axes: 'xyz', plane: -6.4, extent: [.85, .03, 2.36, 2.25], rect: [1028, 1540, 508, 500], radius: .69 },
    { axes: 'xyz', plane: -4.4385, extent: [-1.35, .69, 2.7, .15], rect: [4, 1970, 1016, 56], radius: .31 },
    { axes: 'zyx', plane: -2.65, extent: [-6.5, 0, 6.9, 3.95], rect: [4, 1380, 1016, 582], radius: 1.8 },
];

// Compute a second UV set once instead of branching through fifteen
// receiver planes in the fragment shader. Split corners at island boundaries
// so the top and rim of the leather pad cannot interpolate across the atlas.
export function projectOcclusion(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4) {
    const { position } = geometry.attributes;
    const bounds = new THREE.Box3().setFromBufferAttribute(position as THREE.BufferAttribute).applyMatrix4(matrix);
    const epsilon = .0013;
    const candidates = islands.filter(({ axes, plane, extent: [u, v, w, h] }) => {
        const [i, j, k] = axes;
        return bounds.min[k] <= plane + epsilon && bounds.max[k] >= plane - epsilon &&
            bounds.max[i] >= u && bounds.min[i] <= u + w && bounds.max[j] >= v && bounds.min[j] <= v + h;
    });
    if (!candidates.length) return geometry;
    const tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const normal = new THREE.Vector3(), side = new THREE.Vector3();
    const count = geometry.index?.count ?? position.count;
    let uv: THREE.BufferAttribute | undefined;
    for (let n = 0; n < count; n += 3) {
        for (let t = 0; t < 3; t++) {
            tri[t].fromBufferAttribute(position, geometry.index?.getX(n + t) ?? n + t).applyMatrix4(matrix);
        }
        normal.subVectors(tri[1], tri[0]).cross(side.subVectors(tri[2], tri[0])).normalize();
        for (const { axes, plane, extent: [u, v, w, h], rect: [x, y, width, height] } of candidates) {
            const [i, j, k] = axes;
            if (normal[k] < .82 || tri.some(p => Math.abs(p[k] - plane) > epsilon ||
                p[i] < u - epsilon || p[i] > u + w + epsilon || p[j] < v - epsilon || p[j] > v + h + epsilon)) continue;
            if (!uv) {
                uv = new THREE.BufferAttribute(new Float32Array(2 * count), 2);
                // Neutral texel in the free margin below the drawer island.
                for (let a = 0; a < count; ++a) uv.setXY(a, .25, 8 / atlasSize);
            }
            for (let t = 0; t < 3; t++) {
                uv.setXY(n + t, (x + (tri[t][i] - u) * width / w) / atlasSize,
                    1 - (y + (tri[t][j] - v) * height / h) / atlasSize);
            }
            break;
        }
    }
    if (!uv) return geometry;
    const projected = geometry.index ? geometry.toNonIndexed() : geometry;
    const color = projected.attributes.color;
    if (color) {
        for (let n = 0; n < count; ++n) {
            if (uv.getY(n) !== 8 / atlasSize) color.setXYZ(n, 255, 255, 255);
        }
    }
    return projected.setAttribute('uv2', uv);
}

// The offline baker and the browser both walk the original geometry before
// batching. Never rely on material IDs (Canvas textures exist only in the DOM).
// Quantized transforms keep a stale stream from shading unrelated vertices.
export function contactLayout(group: THREE.Object3D) {
    const offsets = new Map<THREE.Mesh, number>();
    let hash = 2166136261;
    let count = 0;
    const mix = (n: number) => { hash = Math.imul(hash ^ n, 16777619) >>> 0; };
    group.traverse(node => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh) return;
        offsets.set(mesh, count);
        const pos = mesh.geometry.attributes.position;
        mix(pos.count);
        for (const n of mesh.matrixWorld.elements) mix(Math.round(n * 10000));
        mix(Math.round(pos.getX(0) * 10000));
        mix(Math.round(pos.getY(0) * 10000));
        mix(Math.round(pos.getZ(0) * 10000));
        count += pos.count;
    });
    return { hash, count, offsets };
}
