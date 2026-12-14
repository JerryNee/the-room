import { microfinish } from './materials';
import * as THREE from 'three';
import TWEEN from '@tweenjs/tween.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// The jamb and the hinge axis straddle z=0. Dimensions are in studio metres.
const hingeX = .427;
const hingeZ = .034;
const portalHalfWidth = .455, portalHeight = 2.165, portalDepth = -.015;
const walnutUrl = '/textures/studio/walnut.webp';
const color = (hex: number) => new THREE.Color(hex).convertSRGBToLinear();
const ease = THREE.MathUtils.smoothstep;

function mesh<G extends THREE.BufferGeometry>(parent: THREE.Object3D, geometry: G,
    material: THREE.Material, x = 0, y = 0, z = 0) {
    const part = new THREE.Mesh(geometry, material);
    part.position.set(x, y, z);
    parent.add(part);
    return part;
}

function casing(parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number,
    w: number, h: number, d: number, radius = .002) {
    return mesh(parent, new RoundedBoxGeometry(w, h, d, 2, radius), material, x, y, z);
}

function metal(parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number,
    radius: number, length: number) {
    const barrel = mesh(parent, new THREE.CylinderGeometry(radius, radius, length, 32), material, x, y, z);
    barrel.rotation.x = Math.PI / 2;
    return barrel;
}

// Keep the frame, swing and lever independently movable. Within one assembly,
// group static details by finish so screws and moldings cost no extra draws.
function batch(parent: THREE.Object3D) {
    const bins = new Map<THREE.Material, THREE.BufferGeometry[]>();
    for (const part of [...parent.children]) {
        if (!(part instanceof THREE.Mesh)) continue;
        part.updateMatrixWorld(true);
        part.traverse(child => {
            if (!(child instanceof THREE.Mesh)) return;
            const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry;
            const local = new THREE.Matrix4().copy(parent.matrixWorld).invert().multiply(child.matrixWorld);
            if (!bins.has(child.material)) bins.set(child.material, []);
            bins.get(child.material)!.push(geometry.applyMatrix4(local));
        });
        parent.remove(part);
    }
    for (const [finish, parts] of bins) mesh(parent, mergeBufferGeometries(parts), finish);
}

function enamel() {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 240;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#18342d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = ctx.strokeStyle = '#ffe4ad';
    ctx.lineWidth = 3;
    ctx.strokeRect(13, 13, 998, 214);
    ctx.font = 'italic 144px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Jerry’s Room', 512, 132, 810);
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    return texture;
}

// Closed field and its inset bead share the same arch centre. Bevels, stops
// and the reveal are geometry, so they catch light as the leaf swings inward.
function field(bottom: number, spring: number, half: number, arched: boolean) {
    const shape = new THREE.Shape();
    shape.moveTo(-half, bottom);
    shape.lineTo(half, bottom);
    shape.lineTo(half, spring);
    if (arched) shape.absarc(0, spring, half, 0, Math.PI, false);
    else shape.lineTo(-half, spring);
    shape.closePath();
    return shape;
}

// The walnut map has horizontal grain. Maintain the same pore size across
// rails, stiles and recessed fields rather than stretching UVs per piece.
function timber(geometry: THREE.BufferGeometry, offset: number, horizontal = false) {
    const { position, uv } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
        const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
        uv.setXY(i, (horizontal ? x : y) * .45 + offset, (horizontal ? y : x) * .84 + offset + z * .68);
    }
    return geometry;
}

// Project the light bands of a high side window onto both the fixed casing and
// the moving leaf. Only the direct component is interrupted by the mullions.
// Local coordinates below rotate with the leaf to keep the hardware grounded.
function sidelight(material: THREE.MeshStandardMaterial, angle: THREE.IUniform<number>, night: THREE.IUniform<number>) {
    material.onBeforeCompile = shader => {
        shader.uniforms.doorAngle = angle;
        shader.uniforms.night = night;
        shader.vertexShader = 'varying vec3 vHall;\n' + shader.vertexShader.replace(
            '#include <project_vertex>', `
            #include <project_vertex>
            vHall = (modelMatrix * vec4(transformed, 1.)).xyz;
        `);
        shader.fragmentShader = 'varying vec3 vHall; uniform float doorAngle, night;\n' + shader.fragmentShader.replace(
            '#include <aomap_fragment>', `
            #include <aomap_fragment>
            float height = vHall.y + .8 * vHall.x - .39 * vHall.z;
            float sun = smoothstep(.62, 1.44, height) * (1. - smoothstep(1.89, 2.37, height));
            sun *= 1. - .77 * (1. - smoothstep(.01, .12, abs(height - 1.23)));
            sun += .53 * smoothstep(.34, .69, height) * (1. - smoothstep(.76, .94, height));
            float lamp = 1. - smoothstep(.06, 1.48, distance(vHall.xy, vec2(-.26, 1.34)));
            float direct = mix(.025 + .975 * sun, .012 + lamp * lamp * .91, night);
            reflectedLight.directDiffuse *= direct;
            reflectedLight.directSpecular *= .38 + .62 * direct;
            float foot = smoothstep(-.18, .44, vHall.y);
            float occlusion = mix(.4, 1., foot);
            float s = sin(doorAngle), c = cos(doorAngle);
            vec2 local = mat2(c, s, -s, c) * (vHall.xz - vec2(.427, .034)) + vec2(.427, .034);
            if (local.y < .032 && abs(local.x) < .425) {
                vec2 q = vec2(local.x, vHall.y);
                float plate = length(max(abs(q - vec2(.008, 1.49)) - vec2(.235, .06), 0.));
                float handle = length(max(abs(q - vec2(-.262, .972)) - vec2(.077, .009), 0.));
                float corner = min(local.x + .426, 2.13 - q.y);
                occlusion *= (1. - .75 * exp(-65. * plate)) * (1. - .5 * exp(-52. * handle));
                occlusion *= 1. - .69 * exp(-max(corner, 0.) * 24.) * smoothstep(-.56, 0., doorAngle);
            }
            reflectedLight.directDiffuse *= occlusion;
            reflectedLight.indirectDiffuse *= occlusion;
            reflectedLight.indirectSpecular *= occlusion;
        `);
    };
}

function createLeaf(leaf: THREE.Group, grain: THREE.Texture, brass: THREE.MeshStandardMaterial,
    label: THREE.Texture, lever: THREE.Group) {
    const oak = (hex: number) => new THREE.MeshStandardMaterial({
        color: color(hex), map: grain, bumpMap: grain, bumpScale: .00072,
        roughnessMap: grain, roughness: .65, envMapIntensity: .19,
    });
    const walnut = oak(0x78523b), bead = oak(0x8b5c41), recess = oak(0x4a3022);
    const panel = oak(0x7d553f);
    const bronze = new THREE.MeshStandardMaterial({
        color: color(0x714222), metalness: .58, roughness: .36, envMapIntensity: .33,
    });

    // Through stiles enclose a deep central rail and two removable panels.
    mesh(leaf, timber(new RoundedBoxGeometry(.848, 2.12, .036, 2, .003), .23), recess, 0, 1.069, -.011);
    for (const side of [-1, 1]) {
        mesh(leaf, timber(new RoundedBoxGeometry(.118, 2.12, .035, 2, .002), side * .36),
            walnut, side * .365, 1.069, .010);
    }
    for (const [y, h] of [[.083, .147], [1.004, .15], [2.057, .143]]) {
        mesh(leaf, timber(new RoundedBoxGeometry(.612, h, .036, 2, .002), y, true), walnut, 0, y, .0095);
    }
    for (const arched of [false, true]) {
        const bottom = arched ? 1.076 : .156;
        const spring = arched ? 1.68 : .93;
        if (arched) {
            // Fill the two spandrels above the arch.
            const panelTop = new THREE.Shape();
            panelTop.moveTo(-.306, 1.986);
            panelTop.lineTo(-.306, spring);
            panelTop.absarc(0, spring, .306, Math.PI, 0, true);
            panelTop.lineTo(.306, 1.986);
            panelTop.closePath();
            mesh(leaf, timber(new THREE.ExtrudeGeometry(panelTop, {
                bevelEnabled: false, depth: .02, curveSegments: 32,
            }), .13, true), walnut, 0, 0, .0075);
        }
        for (const [inset, insetDepth, bevel, mat] of [
            [.002, .025, .004, bead], [.013, .027, .004, walnut],
            [.026, .017, .003, recess], [.037, .015, .008, panel],
        ] as const) {
            const top = arched ? spring : spring - inset;
            const shape = field(bottom + inset, top, .306 - inset, arched);
            if (mat !== panel) {
                shape.holes.push(field(bottom + inset + .012, arched ? top : top - .012, .294 - inset, arched));
            }
            const geometry = new THREE.ExtrudeGeometry(shape, {
                curveSegments: 28, depth: insetDepth - bevel - .003,
                bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3,
            });
            mesh(leaf, timber(geometry, arched ? .64 : .87), mat, 0, 0, .003);
        }
    }

    const plaque = casing(leaf, brass, 0, 1.5, .025, .473, .124, .017, .006);
    plaque.name = 'DoorPlaque';
    const ceramic = new THREE.MeshStandardMaterial({
        map: label, roughness: .43, envMapIntensity: .12,
    });
    mesh(plaque, new THREE.PlaneGeometry(.462, .113), ceramic, 0, 0, .0087);
    for (const x of [-.205, .205]) {
        metal(plaque, brass, x, 0, .009, .0058, .003);
        casing(plaque, bronze, x, 0, .0106, .008, .001, .0005).rotation.z = x * 2.1;
    }
    for (const y of [.27, 1.04, 1.86]) {
        const hinge = metal(leaf, bronze, hingeX, y, hingeZ, .007, .081);
        hinge.rotation.x = 0;
        for (const offset of [-.031, .031]) metal(leaf, brass, hingeX, y + offset, hingeZ, .008, .022).rotation.x = 0;
    }

    // Stepped rosette and a tapered, pivoting lever with an ebonised insert.
    const x = -.355;
    for (const [z, r, d] of [[.029, .036, .006], [.034, .033, .006], [.04, .02, .008], [.065, .012, .047]]) {
        metal(leaf, brass, x, 1, z, r, d);
    }
    metal(leaf, brass, x, .91, .031, .019, .008);
    metal(leaf, bronze, x, .91, .0353, .0065, .002);
    casing(leaf, bronze, x, .903, .0355, .005, .014, .002);
    lever.position.set(x, 1, .089);
    lever.name = 'DoorHandle';
    leaf.add(lever);
    metal(lever, brass, 0, 0, 0, .015, .025);
    casing(lever, brass, .073, 0, 0, .153, .022, .024, .009);
    casing(lever, bronze, .086, 0, .012, .101, .012, .002);
    casing(leaf, brass, -.424, .977, -.003, .003, .15, .026);
    metal(leaf, bronze, x, 1, -.058, .011, .06);
    casing(leaf, brass, x + .071, 1, -.088, .16, .022, .022, .009);
}

// Project the moving bottom rail and its two jambs on the floor analytically.
// A broad penumbra follows the sun; the finer contact band stays under the feet.
function ground(angle: THREE.IUniform<number>, night: THREE.IUniform<number>) {
    return new THREE.ShaderMaterial({
        uniforms: { angle, night }, transparent: true, depthWrite: false, toneMapped: false,
        stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
        vertexShader: `
            varying vec2 ground;
            void main() {
                vec4 world = modelMatrix * vec4(position, 1.);
                ground = world.xz;
                gl_Position = projectionMatrix * viewMatrix * world;
            }`,
        fragmentShader: `
            varying vec2 ground;
            uniform float angle, night;
            float distanceToSegment(vec2 p, vec2 a, vec2 b) {
                vec2 v = b - a;
                return length(p - a - v * clamp(dot(p - a, v) / dot(v, v), 0., 1.));
            }
            void main() {
                vec2 a = vec2(.427, .034);
                vec2 b = a + .85 * vec2(-cos(angle), sin(angle));
                float d = distanceToSegment(ground, a, b);
                vec2 p = vec2(abs(ground.x) - .478, ground.y);
                float jamb = length(max(abs(p) - vec2(.05, .055), 0.));
                float contact = min(jamb, max(0., d - .022));
                float shade = .65 * exp(-contact * 55.) + .30 * exp(-contact * 10.);
                float depth = max(0., -ground.y);
                float feather = .035 + .25 * depth;
                float edge = abs(ground.x - depth * 1.25) - .52;
                float reach = smoothstep(-.06, .1, -ground.y) * (1. - smoothstep(.03, 1.82, depth));
                shade += .28 * reach * (1. - smoothstep(-feather, feather, edge));
                gl_FragColor = vec4(mix(vec3(.13, .085, .056), vec3(.014, .019, .023), night), min(.88, shade));
            }`,
    });
}

export class EntryDoor {
    readonly scene = new THREE.Scene();
    readonly objects: THREE.Object3D[] = [];
    readonly ready: Promise<void>;
    private readonly aperture = new THREE.Scene();
    private readonly screen = document.getElementById('css')!;
    private readonly corners = [
        [-portalHalfWidth, 0], [-portalHalfWidth, portalHeight],
        [portalHalfWidth, portalHeight], [portalHalfWidth, 0],
    ];
    private readonly projected = new THREE.Vector3();
    private readonly pivot = new THREE.Group();
    private readonly lever = new THREE.Group();
    private readonly floor: THREE.Mesh;
    private readonly key = new THREE.DirectionalLight();
    private readonly sky = new THREE.HemisphereLight();
    private readonly rim = new THREE.DirectionalLight();
    private readonly angle = { value: 0 };
    private readonly night = { value: 0 };
    private readonly hover = { value: 0 };
    private hoverTween?: { stop: () => void };
    private readonly grain = new THREE.Texture();
    private readonly label = enamel();
    private press = 0;

    constructor(environment: THREE.Texture | null) {
        this.scene.environment = environment;
        this.key.position.set(-3.7, 5.5, 3.1);
        this.rim.position.set(3.5, 2.6, -2);
        this.scene.add(this.key, this.sky, this.rim, this.pivot);
        this.setEvening(0);
        const grain = this.grain;
        grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
        grain.anisotropy = 4;
        this.ready = new Promise<void>((resolve, reject) => {
            new THREE.ImageLoader().load(walnutUrl, image => {
                grain.image = image;
                grain.needsUpdate = true;
                resolve();
            }, undefined, reject);
        });

        const plaster = new THREE.MeshStandardMaterial({ color: color(0xe5d5ba), roughness: .68, envMapIntensity: .17 });
        const trim = new THREE.MeshStandardMaterial({ color: color(0xf9efdb), roughness: .55, envMapIntensity: .16 });
        const brass = new THREE.MeshStandardMaterial({
            color: color(0xe5b568), metalness: .72, roughness: .37, envMapIntensity: .72,
            roughnessMap: microfinish('alloy'),
        });
        for (const side of [-1, 1]) {
            casing(this.scene, plaster, side * .477, 1.11, 0, .1, 2.22, .143, .005);
            casing(this.scene, trim, side * .515, 1.107, .072, .022, 2.214, .025, .004);
            casing(this.scene, trim, side * .452, 1.082, .071, .022, 2.164, .012);
            casing(this.scene, trim, side * .477, .082, .012, .108, .164, .166, .004);
            casing(this.scene, brass, side * .477, .166, .012, .109, .005, .168);
        }
        casing(this.scene, plaster, 0, 2.177, 0, .856, .086, .143);
        casing(this.scene, trim, 0, 2.154, .072, .884, .022, .012);
        casing(this.scene, trim, 0, 2.217, 0, 1.076, .025, .175, .005);
        casing(this.scene, trim, 0, 2.195, .073, 1.055, .024, .024, .005);

        this.pivot.name = 'DoorSwing';
        this.pivot.position.set(hingeX, 0, hingeZ);
        const leaf = new THREE.Group();
        leaf.position.set(-hingeX, 0, -hingeZ);
        this.pivot.add(leaf);
        createLeaf(leaf, grain, brass, this.label, this.lever);
        this.scene.updateMatrixWorld(true);
        for (const assembly of [this.scene, leaf, this.lever]) batch(assembly);
        const finishes = new Set<THREE.MeshStandardMaterial>();
        this.scene.traverse(part => {
            if (!(part instanceof THREE.Mesh)) return;
            part.userData.hotspotKey = 'door';
            this.objects.push(part);
            finishes.add(part.material);
        });
        finishes.forEach(material => sidelight(material, this.angle, this.night));

        this.floor = mesh(this.scene, new THREE.PlaneGeometry(7, 5), ground(this.angle, this.night), .8, 0, -.75);
        this.floor.rotation.x = -Math.PI / 2;
        mesh(this.aperture, new THREE.PlaneGeometry(2 * portalHalfWidth, portalHeight), new THREE.MeshBasicMaterial({
            depthWrite: false, colorWrite: false, stencilWrite: true, stencilRef: 1,
            stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
        }), 0, portalHeight / 2, portalDepth);
    }

    setEvening(mix: number) {
        this.night.value = mix;
        this.key.color.copy(color(0xffebc8)).lerp(color(0xffbb70), mix);
        this.key.intensity = 2.55 - .75 * mix;
        this.sky.color.copy(color(0xe1eaff)).lerp(color(0x82adff), mix);
        this.sky.groundColor.copy(color(0xe7d6c4)).lerp(color(0x7f82ae), mix);
        this.sky.intensity = .4 - .33 * mix;
        this.rim.color.copy(color(0xffefd6)).lerp(color(0x85baff), mix);
        this.rim.intensity = .4 + .42 * mix;
    }

    setHover(active: boolean, reducedMotion = false) {
        this.hoverTween?.stop();
        if (reducedMotion) return;
        this.hoverTween = new TWEEN.Tween(this.hover).to({ value: active ? 1 : 0 }, 320)
            .easing(TWEEN.Easing.Cubic.Out).onUpdate(() => this.updateLever()).start();
    }

    private updateLever() {
        this.lever.rotation.z = -.107 * this.hover.value * (1 - this.press) - .44 * this.press;
    }

    setOpen(amount: number) {
        this.press = ease(amount, 0, .135) * (1 - ease(amount, .16, .43));
        this.updateLever();
        this.pivot.rotation.y = this.angle.value = -1.72 * ease(amount, .09, 1);
    }

    render(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, room?: THREE.Scene) {
        renderer.clear();
        if (!room) {
            if (!this.grain.image) return;
            renderer.domElement.classList.add('has-entry');
            return renderer.render(this.scene, camera);
        }

        // Keep the mask until the aperture fills the frustum. No exposure
        // changes, screen overlays or transient image of the room are needed.
        if (camera.position.z <= .14) {
            this.screen.style.removeProperty('clip-path');
            renderer.render(room, camera);
            // Wide lenses can still see the edge of the leaf beside the
            // camera after crossing. Keep it in the shared depth buffer.
            if (camera.position.z > -.85) {
                this.floor.visible = false;
                renderer.render(this.scene, camera);
                this.floor.visible = true;
            }
            return;
        }
        // The live desktop is DOM beneath an alpha canvas. Its outer edge
        // can peek past the freestanding jamb before the camera centres.
        // Project the same four corners into CSS and clip that layer too.
        const polygon = this.corners.map(([x, y]) => {
            const p = this.projected.set(x, y, portalDepth).project(camera);
            return (50 + 50 * p.x) + '% ' + (50 - 50 * p.y) + '%';
        });
        this.screen.style.clipPath = 'polygon(' + polygon.join(',') + ')';
        renderer.render(this.aperture, camera);
        const stencil = renderer.state.buffers.stencil;
        stencil.setFunc(THREE.EqualStencilFunc, 1, 0xff);
        stencil.setOp(THREE.KeepStencilOp, THREE.KeepStencilOp, THREE.KeepStencilOp);
        stencil.setLocked(true);
        try {
            renderer.render(room, camera);
        } finally {
            stencil.setLocked(false);
            stencil.setTest(false);
        }
        renderer.clearDepth();
        renderer.render(this.scene, camera);
    }

    dispose() {
        this.hoverTween?.stop();
        this.screen.style.removeProperty('clip-path');
        const materials = new Set<THREE.Material>();
        for (const scene of [this.scene, this.aperture]) {
            scene.traverse(part => {
                if (!(part instanceof THREE.Mesh)) return;
                part.geometry.dispose();
                materials.add(part.material);
            });
            scene.clear();
        }
        this.pivot.clear();
        this.lever.removeFromParent();
        this.lever.clear();
        materials.forEach(material => material.dispose());
        this.grain.dispose();
        this.label.dispose();
        this.grain.image = this.label.image = null;
        this.objects.length = 0;
    }
}
