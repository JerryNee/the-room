import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { wood } from './materials';
import { hideRelief } from './workbench';

const turn = 2 * Math.PI;
const signed = (n: number, exponent: number) => Math.sign(n) * Math.pow(Math.abs(n), exponent);
type Vertex = [number, number, number, number, number, number];

// Sweep closed cross sections along a bent rail, a leg or a seat profile.
// Twin seam vertices keep the UV cut without a hard line in the highlights.
function loft(rows: number, sides: number, sample: (i: number, a: number) => Vertex) {
    const positions: number[] = [], uv: number[] = [], colors: number[] = [], index: number[] = [];
    for (let i = 0; i < rows; ++i) {
        for (let j = 0; j <= sides; ++j) {
            const [x, y, z, u, v, shade] = sample(i, turn * j / sides);
            positions.push(x, y, z);
            uv.push(u, v);
            colors.push(shade, shade, shade);
            if (i === rows - 1 || j === sides) continue;
            const a = i * (sides + 1) + j, b = a + sides + 1;
            index.push(a, b, a + 1, a + 1, b, b + 1);
        }
    }
    const mesh = new THREE.BufferGeometry();
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    mesh.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    mesh.setIndex(index);
    mesh.computeVertexNormals();
    const n = mesh.attributes.normal;
    const a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < rows; i++) {
        const j = i * (sides + 1);
        a.fromBufferAttribute(n, j).add(b.fromBufferAttribute(n, j + sides)).normalize();
        for (const k of [j, j + sides]) n.setXYZ(k, a.x, a.y, a.z);
    }
    return mesh;
}

export function createChair() {
    const chair = new THREE.Group();
    chair.name = 'BentwoodChair';
    chair.position.set(.95, 0, -4.28);
    chair.rotation.y = .29;
    function part(material: THREE.MeshStandardMaterial, pieces: THREE.BufferGeometry[]) {
        const mesh = new THREE.Mesh(mergeBufferGeometries(pieces), material);
        mesh.castShadow = mesh.receiveShadow = true;
        chair.add(mesh);
    }

    const walnut = wood(0x71422a).clone();
    walnut.color.setHex(0x71422a).convertSRGBToLinear();
    walnut.vertexColors = true;
    walnut.roughness = .46;
    walnut.envMapIntensity = .32;
    const frame: THREE.BufferGeometry[] = [];
    const hardware: THREE.BufferGeometry[] = [];

    // A steam-bent back with a broad central splat and tapered rolled ends.
    frame.push(loft(49, 24, (i, angle) => {
        const t = Math.sin(Math.PI * (i / 48 - .5)), t2 = t * t;
        const cap = Math.sqrt(Math.max(0, 1 - (Math.max(0, Math.abs(t) - .927) / .073) ** 2));
        const y = (.077 - .028 * t2) * signed(Math.sin(angle), .63) * cap;
        const d = (.022 + .003 * t2) * signed(Math.cos(angle), .73) * cap;
        const slope = .89 * t, dz = d / Math.hypot(1, slope);
        return [.372*t + slope*dz, .942 - .045*t2 + y, .328 - .166*t2 + dz + y*.15,
            .54*t + .29, .28 + 1.88*y + d*.8, .9 + .1*Math.sign(d)];
    }));

    // Front and rear stiles splay towards the floor. The rear pair sweeps
    // continuously from the brass ferrules up into the curved backrest.
    for (const side of [-1, 1]) for (const back of [-1, 1]) {
        const x = side * .297, z = back * .274;
        const ferrule = new THREE.CylinderGeometry(.018, .016, .026, 16);
        hardware.push(ferrule.translate(x, .013, z));
        const profile = [[.024, .297, .274, .017, .48], [.044, .296, .271, .018, .76],
            [.346, .256, .216, .027, .89], [.422, .251, .205, .031, .68],
            [.467, .252, .204, .031, .49]];
        if (back > 0) profile.push([.509,.254,.209,.029,.62], [.578,.26,.222,.024,.84],
            [.784,.257,.245,.021,1], [.887,.247,.251,.024,.82], [.917,.244,.252,.024,.4]);
        frame.push(loft(profile.length, 16, (i, a) => {
            const [h, u, v, r, shade] = profile[i];
            return [side*u + Math.cos(a)*r, h, back*v + Math.sin(a)*r, h*.92, .31*side + .2*back + a*.043, shade];
        }));
    }

    // Shaped side rails are tenoned into both stiles. The centre of each
    // bows under the pan, carrying the load away from the thin outer edge.
    for (const side of [-1, 1]) {
        frame.push(loft(11, 16, (i, a) => {
            const t = i / 5 - 1;
            return [side * (.218 + .033*t*t) + .016*signed(Math.sin(a), .65),
                .401 + .009*t*t + .034*signed(Math.cos(a), .63), t*.206,
                t*.31, .08*Math.cos(a) + .13, .69 - .21*t*t];
        }));
    }

    const footprint = (a: number, r: number, y: number) => {
        const z = signed(Math.sin(a), .72);
        return new THREE.Vector3(.309 * r * signed(Math.cos(a), .7) * (1 - .074 * z),
            y - .013 * r * z, .261 * z * r - .014);
    };
    function pan(rings: number[][], scale: number, depthScale = scale) {
        return loft(rings.length, 64, (i, a) => {
            const [r, y, shade] = rings[i], p = footprint(a, r, y);
            return [p.x, p.y, p.z, p.x*scale, (p.z + p.y*.6)*depthScale, shade];
        });
    }
    frame.push(pan([[0,.409,.61],[.71,.411,.72],[.93,.427,.83],[.995,.447,.92],
        [1,.455,1],[.995,.463,.76],[.96,.47,.51],[0,.47,.3]], .97));
    part(walnut, frame);

    const leather = new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x2f4f46).convertSRGBToLinear(),
        roughness: .78, envMapIntensity: .35, vertexColors: true,
        bumpMap: hideRelief(), roughnessMap: hideRelief(), bumpScale: .00044,
    });
    part(leather, [pan([[0,.469,.4],[.92,.469,.56],[.962,.471,.62],[.984,.48,.91],
        [.985,.497,1],[.981,.506,.79],[.984,.509,.73],[.98,.515,1],
        [.962,.526,1],[.927,.533,1],[.864,.537,.97],[.7,.54,.94],
        [.41,.539,.92],[.18,.536,.9],[0,.535,.87]], .84, 1.68)]);

    const loop = new THREE.CatmullRomCurve3(Array.from({length: 72}, (_, i) => footprint(turn * i / 72, .925, .534)), true);
    const stitches: number[] = [];
    const count = 154;
    for (let i = 0; i < count; ++i) {
        const a = loop.getPointAt(i / count), b = loop.getPointAt((i + .61) / count);
        const v = b.clone().sub(a).normalize();
        const x = v.z * .00078, z = -v.x * .00078;
        stitches.push(a.x+x,a.y,a.z+z, a.x-x,a.y,a.z-z, b.x+x,b.y,b.z+z,
            b.x+x,b.y,b.z+z, a.x-x,a.y,a.z-z, b.x-x,b.y,b.z-z);
    }
    const seam = new THREE.BufferGeometry();
    seam.setAttribute('position', new THREE.Float32BufferAttribute(stitches, 3));
    seam.computeVertexNormals();
    part(new THREE.MeshStandardMaterial({ color: new THREE.Color(0xad996e).convertSRGBToLinear(),
        side: THREE.DoubleSide, roughness: .83 }), [seam]);
    part(new THREE.MeshStandardMaterial({ color: new THREE.Color(0xb79553).convertSRGBToLinear(),
        metalness: .79, roughness: .36, envMapIntensity: .66 }), hardware);
    return chair;
}
