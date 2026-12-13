// Run from the repository root with Node, a C++17 compiler and Pillow/WebP.
// No browser, GPU context or geometry export is needed.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { Group, Matrix3, Vector3 } from 'three';

const samples = Number(process.argv[2] ?? 1024);
if (!Number.isInteger(samples) || samples < 1) throw new Error('Expected a positive integer sample count');
const work = mkdtempSync(join(tmpdir(), 'studio-occlusion-'));
const bundle = join(work, 'scene.mjs');
const triangles = join(work, 'model.bin');
const render = join(work, 'bake');
const image = join(work, 'atlas.pgm');
const webp = join(work, 'atlas.webp');

function publish(file, data) {
    if (existsSync(file) && readFileSync(file).equals(data)) return;
    writeFileSync(file, data);
}

try {
    await build({
        stdin: {
            contents: `
                export { createChair } from './chair';
                export { createDisplay } from './display';
                export { createWorkbench } from './workbench';
                export { createShell } from './shell';
                export { createObjects } from './objects';
                export { createCollection } from './collection';
                export { islands, atlasSize, contactLayout } from './occlusion';
            `,
            resolveDir: join(process.cwd(), 'src/outer/studio'),
        },
        outfile: bundle, bundle: true, platform: 'node', format: 'esm',
        loader: { '.jpg': 'dataurl' },
    });
    const scene = await import(pathToFileURL(bundle).href);
    const root = new Group();
    const interiors = [scene.createShell(), scene.createWorkbench(), scene.createCollection(), scene.createObjects()];
    // Seat and monitor use their own shading but still occlude the floor,
    // riser and other static surfaces. Bake with the actual production meshes.
    root.add(...interiors, scene.createChair(), scene.createDisplay().display);

    root.updateMatrixWorld(true);
    const buffers = [];
    const p = new Vector3();
    root.traverseVisible(mesh => {
        if (!mesh.isMesh || mesh.material.opacity < .5) return;
        const { attributes: { position }, index } = mesh.geometry;
        const count = index ? index.count : position.count;
        const data = new Float32Array(count * 3);
        for (let i = 0; i < count; ++i) {
            p.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
            p.toArray(data, i * 3);
        }
        buffers.push(Buffer.from(data.buffer));
    });
    writeFileSync(triangles, Buffer.concat(buffers));

    const layout = scene.islands.map(({ axes, plane, extent, rect, radius }) =>
        [axes, plane, ...extent, ...rect, radius].join(' ')).join('\n');
    execFileSync(process.env.CXX ?? 'clang++', ['-O3', '-std=c++17', '-pthread', 'scripts/studio-ao.cpp', '-o', render]);
    const points = join(work, 'points.bin');
    const contacts = join(work, 'contacts.bin');
    const vertices = [], groups = [];
    const normal = new Vector3(), size = new Vector3();
    for (const group of interiors) {
        const { hash, count, offsets } = scene.contactLayout(group);
        const probes = new Float32Array(count * 7);
        for (const [mesh, start] of offsets) {
            const { geometry, matrixWorld } = mesh;
            const attr = geometry.attributes;
            geometry.computeBoundingBox();
            geometry.boundingBox.getSize(size);
            const scale = Math.max(size.x, size.y, size.z);
            // Broad, sparsely tessellated spans use the higher-resolution
            // receiver atlas instead. Do not smear dark corners across a wall.
            const radius = scale > .8 ? 0 : Math.max(.09, Math.min(.32, .11 + scale * .52));
            const matrix = new Matrix3().getNormalMatrix(matrixWorld);
            for (let j = 0; j < attr.position.count; j++) {
                const at = 7 * (start + j);
                p.fromBufferAttribute(attr.position, j).applyMatrix4(matrixWorld).toArray(probes, at);
                normal.fromBufferAttribute(attr.normal, j).applyNormalMatrix(matrix).toArray(probes, at + 3);
                probes[at + 6] = radius;
            }
        }
        vertices.push(Buffer.from(probes.buffer));
        groups.push({ name: group.name, hash, count });
    }
    writeFileSync(points, Buffer.concat(vertices));
    execFileSync(render, ['--contact', triangles, points, contacts, String(Math.min(samples, 160))],
        { stdio: 'inherit' });
    const bytes = readFileSync(contacts);
    const baked = {};
    let start = 0;
    for (const { name, hash, count } of groups) {
        baked[name] = { hash, data: bytes.toString('base64', start, start + count) };
        start += count;
    }
    if (bytes.length !== start) throw new Error('Invalid contact vertex count');

    execFileSync(render, [triangles, image], {
        input: `${scene.atlasSize} ${samples}\n${layout}\n`,
        stdio: ['pipe', 'inherit', 'inherit'],
    });

    execFileSync('python3', ['-c', `
import sys
from PIL import Image, ImageFilter
with Image.open(sys.argv[1]) as atlas:
    atlas.filter(ImageFilter.GaussianBlur(.72)).convert('RGB').save(
        sys.argv[2], lossless=True, method=5)
`, image, webp]);
    // Leave the last working bake intact if either pass or the WebP encoder fails.
    mkdirSync('public/textures/studio', { recursive: true });
    publish('public/textures/studio/occlusion.webp', readFileSync(webp));
    publish('src/outer/studio/contact.generated.json', Buffer.from(JSON.stringify(baked, null, 2) + '\n'));
} finally {
    rmSync(work, { recursive: true, force: true });
}
