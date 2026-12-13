import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import * as THREE from 'three';

const { outputFiles } = await build({
    entryPoints: [new URL('../src/outer/v2/framing.ts', import.meta.url).pathname],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
});
const { CAMERA_POSES, frameScene, monitorWidth } = await import(
    'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
const models = JSON.parse(readFileSync(new URL('../tools/bake/live_transforms.json', import.meta.url)));

// Project all eight corners of the bounds used by the shadow baker. This is
// deliberately more conservative than the silhouettes of the chair and lamp.
function project(model, camera) {
    const [x, y, z] = model.bboxMin;
    const [X, Y, Z] = model.bboxMax;
    const box = new THREE.Box3();
    for (const a of [x, X]) for (const b of [y, Y]) for (const c of [z, Z]) {
        box.expandByPoint(new THREE.Vector3(a, b, c).project(camera));
    }
    return box;
}

const viewports = [
    [320, 568], [390, 844], [430, 932], [844, 390], [768, 1024],
    [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1080],
];

for (const [width, height] of viewports) {
    const id = width + '×' + height;
    const portrait = width / height <= .8 || (width <= 700 && width < height);
    const camera = new THREE.PerspectiveCamera(42, width / height, .05, 100);
    const setPose = (pose, entry, desk) => {
        camera.position.copy(pose.position);
        camera.lookAt(pose.target);
        frameScene(camera, width, height, portrait, entry, desk);
        camera.updateMatrixWorld();
    };
    setPose(CAMERA_POSES.entry, 1, 0);
    const door = project({ bboxMin: [-.51, 0, -.05], bboxMax: [.51, 2.22, .05] }, camera);
    assert.ok(door.max.x < .96 && door.max.y < .85 && door.min.y > -.8, id + ' door crop');
    if (portrait) {
        assert.ok(door.min.y > -.09 && Math.abs(door.getCenter(new THREE.Vector3()).x) < .04, id + ' title clearance');
    } else {
        assert.ok(door.min.x > .03, id + ' door overlaps type');
    }

    setPose(CAMERA_POSES.room, 0, 1);
    for (const [name, model] of Object.entries(models)) {
        const { min, max } = project(model, camera);
        assert.ok(min.x > -1 && max.x < 1 && min.y > -.95 && max.y < .95, id + ' clipped ' + name);
    }
    const logical = monitorWidth(width, height, 16 / 9, width <= 768);
    assert.ok(width <= 768 ? logical <= width : logical >= 800, id + ' incorrect desktop size');

    // Returning to the computer must remove every asymmetric projection term.
    frameScene(camera, width, height, portrait, 0, 0);
    assert.equal(camera.zoom, 1);
    assert.ok(Math.abs(camera.projectionMatrix.elements[8]) < 1e-9);
    assert.ok(Math.abs(camera.projectionMatrix.elements[9]) < 1e-9);
}
console.log('Door, desk and monitor fit checks passed at ' + viewports.length + ' viewport sizes.');
