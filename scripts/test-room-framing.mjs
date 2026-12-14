import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
import * as THREE from 'three';

const { outputFiles } = await build({
    stdin: {
        resolveDir: new URL('../src/outer/', import.meta.url).pathname,
        contents: `
            export * from './v2/framing';
            export * from './studio/display';
            export * from './studio/chair';
            export * from './studio/workbench';
            export * from './studio/objects';
            export * from './studio/collection';
            export * from './studio/shell';
            export { contactLayout } from './studio/occlusion';
            export { prepareStudio } from './studio/prepare';
        `,
    },
    loader: {'.jpg':'empty'},
    bundle: true,
    write: false,
    platform: 'node',
    format: 'esm',
});
const { CAMERA_POSES, frameScene, monitorFit, monitorWidth, studioViews, screen, createDisplay, createChair,
    createWorkbench, createObjects, createShell, createCollection, contactLayout, prepareStudio } = await import(
    'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);
const studio = new THREE.Group();
const interiors = [createWorkbench(),createObjects(),createShell(),createCollection()];
studio.add(...interiors,createDisplay().display,createChair());
studio.updateMatrixWorld(true);
const bake = JSON.parse(readFileSync(new URL('../src/outer/studio/contact.generated.json', import.meta.url)));
for (const group of interiors) {
    const {hash,count} = contactLayout(group);
    assert.equal(bake[group.name].hash,hash,group.name + ' needs a new bake');
    assert.equal(Buffer.from(bake[group.name].data,'base64').length,count);
}

// Probe between the metal sash and the wall face. A coplanar plaster cap
// can alternate with the walnut here even on very small camera movements.
const shell = studio.getObjectByName('StudioArchitecture');
const sillProbe = new THREE.Raycaster(new THREE.Vector3(), new THREE.Vector3(0,-1,0), 0, .2);
for (const bay of [-5.36, -3.25, -1.14]) {
    for (const offset of [-.68, .14, .68]) {
        sillProbe.ray.origin.set(-2.69, .8, bay + offset);
        const hits = sillProbe.intersectObject(shell, true);
        assert.equal(hits.length, 1, 'Expected a single sill surface at z=' + (bay + offset));
        assert.equal(hits[0].object.material.userData.grain, 'z');
        assert(Math.abs(hits[0].point.y - .62) < .0001);
    }
}

function bounds(name) {
    if (name === 'Display') {
        // Exclude the power cord, which trails down to the floor.
        return new THREE.Box3().setFromCenterAndSize(screen.center,
            new THREE.Vector3(screen.width+.046,screen.height+.046,.086));
    }
    const box = new THREE.Box3().setFromObject(studio.getObjectByName(name));
    if (name === 'StudioLamp' || name === 'KeyboardModel') box.min.y = Math.max(.92,box.min.y);
    assert.ok(!box.isEmpty(),name);
    return box;
}

function project(model, camera) {
    const [x,y,z] = model.min.toArray();
    const [X,Y,Z] = model.max.toArray();
    const box = new THREE.Box3();
    for (const a of [x, X]) for (const b of [y, Y]) for (const c of [z, Z]) {
        box.expandByPoint(new THREE.Vector3(a, b, c).project(camera));
    }
    return box;
}

const viewports = [
    [320, 568], [375, 812], [1280, 800], [390, 844], [430, 932], [844, 390], [768, 1024],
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
    const door = project(new THREE.Box3(new THREE.Vector3(-.53,0,-.06),new THREE.Vector3(.53,2.25,.06)), camera);
    assert.ok(door.max.x < .96 && door.max.y < .85 && door.min.y > -.8, id + ' door crop');
    if (portrait) {
        assert.ok(door.min.y > -.09 && Math.abs(door.getCenter(new THREE.Vector3()).x) < .04, id + ' title clearance');
    } else {
        assert.ok(door.min.x > .03, id + ' door overlaps type');
    }

    const poses = studioViews(camera.aspect);
    setPose(poses[0],0,1);
    // The wide view includes the desk objects. A phone focuses on the
    // keyboard and display and has dedicated close-ups for the side bays.
    const objects = ['Display','KeyboardModel','MouseModel','MacStudioModel','Radio'];
    if (!portrait) objects.push('Coffee','StudioLamp','Photograph','Sketchbook');
    for (const name of objects) {
        const {min,max} = project(bounds(name),camera);
        assert.ok(min.x > -1 && max.x < 1 && min.y > -.94 && max.y < .92, id+' clipped '+name);
        if (name === 'Display') assert.ok((max.x-min.x)/2 > (portrait ? .33 : .185),id+' screen too small');
    }
    for (const name of ['Uji','WinterPark','Sapporo','DeskFrame','PocketJournal']) {
        const center = bounds(name).getCenter(new THREE.Vector3()).project(camera);
        assert.ok(Math.abs(center.x)<.972 && Math.abs(center.y)<.95, id+' unreachable '+name);
    }
    const details = [['Coffee','Radio'],[],['TravelPrints'],['Rangefinder'],['KeyboardModel'],
        ['VolumeKnob','TuneKnob','Radio'],['PocketJournal']];
    assert.equal(poses.length,details.length+1);
    details.forEach((names,i) => {
        setPose(poses[i+1],0,0);
        for (const name of names) {
            const c = bounds(name).getCenter(new THREE.Vector3()).project(camera);
            assert.ok(Math.abs(c.x)<.965 && Math.abs(c.y)<.83 && c.z<1,id+' detail misses '+name);
        }
    });
    setPose(poses[6],0,0);
    const [upper,lower] = ['VolumeKnob','TuneKnob'].map(name =>
        bounds(name).getCenter(new THREE.Vector3()).project(camera));
    assert.ok((upper.y-lower.y)*height/2 >= 34,id+' overlapping dial centers');
    const aspect = screen.width / screen.height;
    const logical = monitorWidth(width,height,aspect,false);
    assert.ok(logical>=800 && logical<=1536,id+' desktop width');
    if (width <= 1024) {
        const fit = monitorFit(true);
        const w = Math.min(width*fit.width, height*fit.height*aspect);
        const compact = monitorWidth(width,height,aspect,true);
        assert.ok(compact>=320 && Math.abs(w-compact)<18, id+' touch scale');
        assert.ok(w*1.081/screen.width < width && w*.627/screen.width < height, id+' bezel clipped');
    }

    // Returning to the computer must remove every asymmetric projection term.
    frameScene(camera, width, height, portrait, 0, 0);
    assert.equal(camera.zoom, 1);
    assert.ok(Math.abs(camera.projectionMatrix.elements[8]) < 1e-9);
    assert.ok(Math.abs(camera.projectionMatrix.elements[9]) < 1e-9);
}
console.log('Door, desk and monitor fit checks passed at ' + viewports.length + ' viewport sizes.');

// Exercise the actual vertex colours and UVs after the same batching used in
// the browser. Non-finite normals can silently black out a sculpted surface.
prepareStudio(studio);
studio.traverse(node => {
    if (!node.isMesh) return;
    const attrs = node.geometry.attributes;
    for (const attr of Object.values(attrs)) {
        assert.equal(attr.count,attrs.position.count);
        assert(attr.array.every(Number.isFinite), 'Invalid surface in '+(node.name || node.parent.name));
    }
});

// Adjacent faces duplicate vertices along a rounded edge. Their walnut
// coordinates must agree or the grain will visibly break on the corner.
for (const name of ['DesktopWalnut','RiserWalnut']) {
    const {position,uv} = studio.getObjectByName(name).geometry.attributes;
    const grain = new Map();
    for (let i=0; i<position.count; i++) {
        const point = [position.getX(i),position.getY(i),position.getZ(i)].join('/');
        const coords = [uv.getX(i),uv.getY(i)];
        if (grain.has(point)) assert.deepEqual(grain.get(point),coords,name+' grain seam');
        else grain.set(point,coords);
    }
    assert(grain.size>1 && grain.size<position.count);
}
console.log('Batched studio surfaces and continuous walnut grain passed.');
