import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { finish, wood } from './materials';

const halfTurn = Math.PI;
const desktop = 0.92;
const leatherTop = 0.926;

function part(name: string) {
    const group = new THREE.Group();
    group.name = name;
    return group;
}

function mount(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material,
    x: number, y: number, z: number) {
    const obj = new THREE.Mesh(geometry, material);
    obj.position.set(x, y, z);
    obj.castShadow = obj.receiveShadow = true;
    parent.add(obj);
    return obj;
}

function box(parent: THREE.Group, mat: THREE.Material, w: number, h: number, d: number,
    x: number, y: number, z: number, bevel = 0) {
    const geometry = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d);
    return mount(parent, geometry, mat, x, y, z);
}

function tube(parent: THREE.Group, mat: THREE.Material, points: number[][], radius: number) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
    mount(parent, new THREE.TubeGeometry(curve, points.length * 5, radius, 8), mat, 0, 0, 0);
}

// A stack of rounded cross sections. The plan radius is independent of the
// height so a low machined case can have broad corners and a tiny edge fillet.
type Section = [y: number, width: number, depth: number, radius: number];
function profile(layers: Section[], steps = 5, uvRect = [0, 0, 1, 1]) {
    const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
    const count = 4 * (steps + 1);
    const width = Math.max(...layers.map(layer => layer[1]));
    const depth = Math.max(...layers.map(layer => layer[2]));
    const [u, v, du, dv] = uvRect;
    layers.forEach(([y, w, d, r], level) => {
        for (let side = 0; side < 4; side++) {
            const cx = (side === 0 || side === 3 ? 1 : -1) * (w / 2 - r);
            const cz = (side < 2 ? 1 : -1) * (d / 2 - r);
            for (let i = 0; i <= steps; i++) {
                const angle = (side + i / steps) * halfTurn / 2;
                const x = cx + r * Math.cos(angle);
                const z = cz + r * Math.sin(angle);
                positions.push(x, y, z);
                uvs.push(u + du * (.5 + x / width), v + dv * (.5 - z / depth));
                if (!level) continue;
                const a = count * (level - 1) + side * (steps + 1) + i;
                const b = count * (level - 1) + ((a + 1) % count);
                indices.push(a, a + count, b, b, a + count, b + count);
            }
        }
    });
    const center = positions.length / 3;
    positions.push(0, layers[0][0], 0, 0, layers[layers.length - 1][0], 0);
    uvs.push(u + du * .5, v + dv * .5, u + du * .5, v + dv * .5);
    for (let i = 0; i < count; i++) {
        const next = (i + 1) % count;
        const top = count * (layers.length - 1);
        indices.push(center, i, next, center + 1, top + next, top + i);
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geom.setIndex(indices);
    geom.computeVertexNormals();
    return geom;
}

function painted(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    if (!c) return null;
    draw(c);
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 8;
    return texture;
}

function writingSurface(desk: THREE.Group) {
    const W = 1024, H = 512;
    const hide = painted(W, H, c => {
        // Fine pebbled grain and burnished edges, with actual dashed thread.
        const grain = c.createImageData(W, H);
        let seed = 74;
        for (let i = 0; i < grain.data.length; i += 4) {
            seed = (seed * 16807) % 2147483647;
            const fleck = seed / 2147483647 * 16 - 8;
            const x = i / 4 % W, y = Math.floor(i / (4 * W));
            const edge = Math.min(x, y, W - x, H - y);
            const tone = fleck - Math.max(0, 17 - edge);
            grain.data[i] = 43 + tone;
            grain.data[i + 1] = 72 + tone;
            grain.data[i + 2] = 63 + tone;
            grain.data[i + 3] = 255;
        }
        c.putImageData(grain, 0, 0);
        c.beginPath();
        if (c.roundRect) c.roundRect(12, 15, W - 24, H - 30, 15);
        else c.rect(12, 15, W - 24, H - 30);
        c.strokeStyle = '#20332b';
        c.lineWidth = 3.5;
        c.stroke();
        c.setLineDash([5, 4]);
        c.strokeStyle = '#b69b6c';
        c.lineWidth = 1.45;
        c.stroke();
        c.font = 'bold 22px Georgia, serif';
        c.fillStyle = '#b59761';
        c.fillText('JN', W - 66, H - 31);
    });
    const surface = new THREE.MeshStandardMaterial({
        color: hide ? 0xffffff : 0x2b483f, map: hide, roughness: .69,
        bumpMap: hide, bumpScale: .00018,
    });
    mount(desk, profile([
        [0, 1.286, .511, .032], [.001, 1.29, .515, .034],
        [.004, 1.29, .515, .034], [.0058, 1.286, .511, .032],
        [.006, 1.278, .503, .028],
    ]), surface, 0, desktop, -4.7075).name = 'WritingPad';
}

function cabinetry(brass: THREE.Material, shadow: THREE.Material) {
    const desk = part('OfficeDeskModel');
    const slab = wood(0x985835, 'x');
    const edge = wood(0x75422b, 'x');
    const side = wood(0x78442b, 'z');
    const legs = wood(0x704027, 'y');
    const front = wood(0x895033, 'x');
    box(desk, slab, 2.88, .068, 1.11, 0, .886, -4.955, .013).name = 'DesktopWalnut';
    box(desk, edge, 2.84, .016, 1.073, 0, .844, -4.955, .006);
    box(desk, shadow, 2.72, .146, .963, 0, .765, -4.948, .009);
    box(desk, edge, 2.746, .018, .99, 0, .687, -4.955, .004);
    box(desk, front, 2.726, .15, .025, 0, .765, -5.428, .004);
    for (const sign of [-1, 1]) {
        box(desk, side, .041, .155, .99, 1.351 * sign, .765, -4.955, .006);
        for (const z of [-5.356, -4.557]) {
            const leg = part('TurnedLeg');
            leg.position.set(sign * 1.254, 0, z);
            leg.rotation.z = sign * .063;
            leg.rotation.x = z < -5 ? .059 : -.059;
            mount(leg, new THREE.CylinderGeometry(.071, .033, .615, 20), legs, 0, .3815, 0);
            mount(leg, new THREE.CylinderGeometry(.034, .03, .077, 20), brass, 0, .0415, 0);
            mount(leg, new THREE.CylinderGeometry(.069, .069, .011, 20), brass, 0, .618, 0);
            desk.add(leg);
        }
    }
    for (const [x, width] of [[-.933, .78], [0, 1.065], [.933, .78]]) {
        box(desk, front, width, .132, .035, x, .765, -4.456, .005);
        for (const dx of [-.092, .092]) {
            mount(desk, new THREE.CylinderGeometry(.009, .009, .027, 12), brass,
                x + dx, .765, -4.427).rotation.x = halfTurn / 2;
        }
        box(desk, brass, .235, .016, .014, x, .765, -4.412, .005);
    }
    writingSurface(desk);
    return desk;
}

function riser(brass: THREE.Material) {
    const stand = part('WoodMonitorRaiserModel');
    box(stand, wood(0xa66338, 'x'), 1.4, .042, .43, 0, 1.039, -5.205, .007).name = 'RiserWalnut';
    const base = wood(0x623722, 'z');
    for (const x of [-.578, .578]) {
        box(stand, base, .044, .091, .364, x, .9725, -5.205, .009);
        box(stand, brass, .047, .007, .356, x, .9235, -5.205, .003);
    }
    return stand;
}

function computer(shadow: THREE.Material, alloy: THREE.Material) {
    const mac = part('MacStudioModel');
    mac.position.set(.467, 1.06, -5.2);
    mount(mac, new THREE.CylinderGeometry(.129, .126, .011, 40), shadow, 0, .0055, 0);
    mount(mac, profile([
        [.009, .303, .303, .031], [.01, .315, .315, .037],
        [.013, .318, .318, .038], [.118, .318, .318, .038],
        [.121, .315, .315, .037], [.122, .308, .308, .034],
    ], 9), alloy, 0, 0, 0);
    for (const x of [-.097, -.068]) {
        box(mac, shadow, .016, .0052, .0018, x, .066, .1593, .0009);
        box(mac, alloy, .01, .00085, .0008, x, .066, .16015);
    }
    box(mac, shadow, .046, .004, .0017, .064, .066, .1595, .0007);
    const status = new THREE.MeshStandardMaterial({ color: 0xffe9bc, emissive: 0xffe9bc, emissiveIntensity: 2 });
    mount(mac, new THREE.SphereGeometry(.0023, 8, 5), status, .112, .066, .159);
    return mac;
}

type Key = string | [string, number];
const layout: Key[][] = [
    ['esc', ...'1234567890-=', ['delete', 2], 'del'],
    [['tab', 1.5], ...'QWERTYUIOP[]', ['\\', 1.5], 'pg↑'],
    [['caps', 1.75], ..."ASDFGHJKL;'", ['return', 2.25], 'pg↓'],
    [['shift', 2.25], ...'ZXCVBNM,./', ['shift', 1.75], '↑', 'end'],
    [['ctrl', 1.25], ['opt', 1.25], ['cmd', 1.25], ['', 6.25], 'cmd', 'fn', 'alt', '←', '↓', '→'],
];

function keyboard(brass: THREE.Material, shadow: THREE.Material, graphite: THREE.Material) {
    const keys = part('KeyboardModel');
    keys.position.set(-.105, leatherTop, -4.684);
    keys.rotation.y = .041;
    const pitch = .041;
    const caps = layout.flatMap((row, j) => {
        let col = 0;
        return row.map(key => {
            const [label, units] = typeof key === 'string' ? [key, 1] : key;
            const start = col;
            col += units;
            return { label, units, col: start, j, accent: label === 'esc',
                dark: (units > 1 && label !== '') || start >= 15 || j === 4 && label !== '' || label === '↑' };
        });
    });
    // One legend atlas for every sculpted key. Spacing in the atlas mirrors
    // the physical key pitch so thin key legends remain sharp at close range.
    const atlas = painted(2048, 512, c => {
        for (const { label, units, col, j, accent, dark } of caps) {
            const x = col * 128, y = j * 102.4, w = units * 128;
            c.fillStyle = accent ? '#d9572f' : dark ? '#484d4e' : '#ede5d3';
            c.fillRect(x, y, w, 103);
            c.textBaseline = 'middle';
            c.textAlign = 'center';
            c.font = (label.length > 1 ? '600 21px' : '600 34px') + ' Helvetica, Arial, sans-serif';
            c.fillStyle = accent || dark ? '#fff5dd' : '#282a29';
            c.fillText(label, x + w / 2, y + 50, w * .73);
        }
    });
    const capMaterial = new THREE.MeshStandardMaterial({
        color: atlas ? 0xffffff : 0xe5decd, map: atlas, roughness: .62,
    });
    box(keys, graphite, .693, .02, .243, 0, .01, 0, .007);
    box(keys, brass, .694, .003, .244, 0, .0205, 0, .001);
    box(keys, finish(0xd9d4c8, .39), .697, .012, .247, 0, .027, 0, .004);
    box(keys, shadow, .666, .004, .213, 0, .033, 0, .001);
    for (const { label, units, col, j } of caps) {
        const w = units * pitch - .003;
        const h = [.035, .032, .03, .029, .03][j];
        const shape = profile([
            [0, w, .038, .003], [.007, w, .038, .003],
            [h - .003, w - .005, .032, .004], [h, w - .009, .028, .003],
            [h - .0003, w - .015, .021, .002],
        ], 2, [col / 16 + .002, 1 - (j + 1) / 5 + .006, units / 16 - .004, .188]);
        const cap = mount(keys, shape, capMaterial, (col + units / 2 - 8) * pitch, .034, (j - 2) * pitch);
        if (label === 'return') cap.name = 'ReturnKey';
    }
    const cord = finish(0x282527, .74);
    tube(keys, cord, [[-.26, .021, -.118], [-.26, .018, -.152], [-.244, .01, -.195],
        [-.178, .006, -.228], [-.013, .0055, -.26], [.18, .004, -.34],
        [.32, .002, -.489], [.373, .002, -.664], [.412, .014, -.784],
        [.502, .082, -.851], [.546, .164, -.797], [.546, .188, -.65]], .0054);
    box(keys, graphite, .023, .014, .028, -.26, .021, -.131, .004);
    return keys;
}

function mouse(shadow: THREE.Material, graphite: THREE.Material, alloy: THREE.Material) {
    const pointer = part('MouseModel');
    pointer.position.set(.415, leatherTop, -4.689);
    pointer.rotation.y = .135;
    mount(pointer, profile([
        [0, .099, .17, .046], [.009, .118, .193, .056], [.023, .127, .201, .058],
        [.03, .127, .204, .06], [.032, .118, .2, .057],
    ], 7), graphite, 0, 0, 0);
    const shell = profile([
        [.032, .119, .196, .056], [.037, .127, .204, .06],
        [.045, .126, .201, .059], [.059, .107, .164, .051],
        [.071, .076, .119, .037], [.077, .046, .075, .022], [.08, .016, .036, .007],
    ], 8);
    // The palm rest crests behind the scroll wheel.
    const p = shell.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i);
        const rise = (p.getY(i) - .032) / .048;
        p.setY(i, p.getY(i) + z * rise * .21);
        p.setZ(i, z + rise * .012);
    }
    shell.computeVertexNormals();
    mount(pointer, shell, finish(0xece5d5, .45), 0, 0, 0);
    mount(pointer, new THREE.CylinderGeometry(.022, .022, .013, 24), shadow, 0, .049, -.05).rotation.z = halfTurn / 2;
    mount(pointer, new THREE.CylinderGeometry(.0195, .0195, .0145, 24), alloy, 0, .049, -.05).rotation.z = halfTurn / 2;
    tube(pointer, graphite, [[0, .035, -.102], [0, .044, -.101], [0, .054, -.084],
        [0, .066, -.059], [0, .075, -.027], [0, .079, -.011]], .0011);
    return pointer;
}

export function createWorkbench(): THREE.Group {
    const root = part('Workbench');
    const brass = finish(0xc99b58, .32, .78);
    const shadow = finish(0x151414, .62);
    const graphite = finish(0x393e40, .48, .2);
    const alloy = finish(0xbfc3c4, .31, .64);
    root.add(cabinetry(brass, shadow), riser(brass), keyboard(brass, shadow, graphite),
        mouse(shadow, graphite, alloy), computer(shadow, alloy));
    return root;
}
