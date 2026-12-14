import * as THREE from 'three';
import { createWorkbench } from './workbench';
import { createShell } from './shell';
import { createGarden } from './garden';
import { createObjects } from './objects';
import { createCollection } from './collection';
import { createChair } from './chair';
import { createDisplay } from './display';
import { atmosphere } from './atmosphere';
import { prepareStudio } from './prepare';

export function createStudio(scene: THREE.Scene, compact: boolean) {
    const root = new THREE.Group();
    const garden = createGarden();
    const {display, glass} = createDisplay();
    root.add(createShell(), createCollection(), createObjects(), createWorkbench());
    prepareStudio(root);
    root.add(display, garden.group, createChair());
    scene.add(root);

    const sun = new THREE.DirectionalLight();
    sun.target.position.set(0, 1, -3.38);
    sun.position.copy(sun.target.position).add(new THREE.Vector3(-8, 4.26, 5.45));
    sun.castShadow = true;
    Object.assign(sun.shadow.camera, {left:-4.8,right:4.8,bottom:-3.65,top:3.65,near:.4,far:18});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(compact ? 1536 : 3072, compact ? 1024 : 2048);
    sun.shadow.bias = -.00008;
    sun.shadow.normalBias = .002;
    sun.shadow.radius = 2.9;
    const sky = new THREE.HemisphereLight();
    const lamp = new THREE.PointLight(0xff8c42, 1, 2.65, 2);
    lamp.position.set(-1.16, 1.316, -5.23);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(compact ? 192 : 384,compact ? 192 : 384);
    lamp.shadow.camera.near = .025;
    lamp.shadow.camera.far = lamp.distance;
    lamp.shadow.bias = -.002;
    lamp.shadow.radius = 3;
    lamp.shadow.normalBias = .001;
    const monitor = new THREE.PointLight(0x88b5ff, 0, 1.32, 2);
    monitor.position.set(0, 1.44, -4.895);
    scene.add(sun, sun.target, sky, lamp, monitor);

    const evening = {value: 0};
    const materials = new Set<THREE.MeshStandardMaterial>();
    let shade: THREE.MeshStandardMaterial, dial: THREE.MeshStandardMaterial;
    root.traverse(obj => {
        if (!(obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial)) return;
        const mat = obj.material;
        if (mat.name === 'Opal') shade = mat;
        if (mat.name === 'RadioDial') dial = mat;
        if (mat.envMapIntensity === 1) mat.envMapIntensity = .19;
        materials.add(mat);
    });

    const switchCap = root.getObjectByName('LampSwitch')!;
    const enterKey = root.getObjectByName('ReturnKey')!;
    const keyHeight = enterKey.position.y;
    const plant = root.getObjectByName('Pothos')!;
    plant.traverse(o => {
        if (o instanceof THREE.Mesh && o.material.side === THREE.DoubleSide) {
            o.material.color.multiplyScalar(.69);
            o.material.roughness = .61;
        }
    });
    const air = atmosphere(root,evening,compact);
    glass.material.uniforms.treeMask = air.canopy;
    for (const mat of materials) air.shade(mat);
    // Diffusion in the opal shade prevents the brass riser from casting
    // an infinitely hard circular shadow through the centre of the pool.
    root.getObjectByName('StudioLamp')!.traverse(o => { o.castShadow = false; });

    function setTime(t: number) {
        garden.setEvening(t);
        evening.value = t;
        // Interpolate radiance, not RGB gels on a common white source.
        sun.color.setRGB(4.65,3.26,1.82).lerp(new THREE.Color(.058,.126,.285),t);
        sky.color.setRGB(.356,.458,.612).lerp(new THREE.Color(.12,.18,.36),t);
        sky.groundColor.setRGB(.49,.29,.172).lerp(new THREE.Color(.15,.093,.096),t);
        lamp.color.setRGB(1,.414,.124);
        lamp.intensity = .026 + 2.43*t;
        monitor.intensity = .03 + .69*t;
        shade.emissiveIntensity = .012 + 2.44*t;
        switchCap.rotation.z = -.19 + t*.38;
        glass.material.uniforms.evening.value = t;
    }
    setTime(0);
    function animate(time: number, quality: number, key: number) {
        air.update(time,quality);
        garden.animate(time);
        enterKey.position.y = keyHeight - key*.008;
    }
    return {root, glass, dial, animate, setTime};
}
