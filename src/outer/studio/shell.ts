import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { finish, plaster, wood, enamel } from './materials';

const LEFT = -2.65;
const RIGHT = 3.6;
const BACK = -6.5;
const FRONT = .4;
const WALL = .26;
const HEIGHT = 3.95;
const SILL = .62;
const SILL_THICKNESS = .052;
const SILL_BASE = SILL - SILL_THICKNESS;
const SPRING = 2.72;
const RADIUS = .87;
const BAYS = [-5.36, -3.25, -1.14];
const frameX = LEFT - .124;
const paneWidth = .282, paneHeight = .42;

// The screen reflects the same openings and glazing bars built below.
export const windows = {frameX, bays: BAYS, radius: RADIUS, sill: SILL, spring: SPRING, paneWidth, paneHeight};

type Point = [number, number, number, number];

// Cut individual French herringbone blocks back to the inlaid border. All
// pieces of each tone share a single mesh and have grain along the long edge.
function parquet(root: THREE.Group) {
    const tones = [0x986143, 0xa66d46, 0x9f6745, 0x8b593d, 0x84533b, 0xaf754b];
    const edge = .15;
    const pitch = .116;
    const length = 6;
    const scale = pitch / Math.SQRT2;
    const buffers = tones.map(() => ({ positions: [] as number[], uvs: [] as number[] }));
    let sequence = 417;
    const random = () => (sequence = (Math.imul(sequence, 1664525) + 1013904223) >>> 0) / 4294967296;

    function clip(poly: Point[], axis: 0 | 1, border: number, sign: number) {
        const out: Point[] = [];
        for (let i = 0; i < poly.length; i++) {
            const p = poly[i], q = poly[(i + 1) % poly.length];
            const a = (p[axis] - border) * sign, b = (q[axis] - border) * sign;
            if (a >= 0) out.push(p);
            if ((a < 0) !== (b < 0)) {
                const alpha = a / (a - b);
                out.push(p.map((v, k) => v + (q[k] - v) * alpha) as Point);
            }
        }
        return out;
    }

    function plank(u: number, v: number, vertical: boolean) {
        const u0 = random() * 2, v0 = random() * 2;
        const corner = (s: number, t: number): Point => {
            const a = u + s, b = v + t;
            return [(a - b) * scale, (a + b) * scale, u0 + (vertical ? t : s) * pitch, v0 + (vertical ? s : t) * pitch];
        };
        const g = .00077 / pitch;
        const w = (vertical ? 1 : length) - g;
        const h = (vertical ? length : 1) - g;
        let poly = [corner(g, g), corner(g, h), corner(w, h), corner(w, g)];
        poly = clip(poly, 0, LEFT + edge, 1);
        poly = clip(poly, 0, RIGHT - edge, -1);
        poly = clip(poly, 1, BACK + edge, 1);
        poly = clip(poly, 1, FRONT - edge, -1);
        if (poly.length < 3) return;
        const mesh = buffers[Math.floor(random() * tones.length)];
        for (let i = 1; i + 1 < poly.length; i++) {
            for (const p of [poly[0], poly[i], poly[i + 1]]) {
                mesh.positions.push(p[0], 0, p[1]);
                mesh.uvs.push(p[2], p[3]);
            }
        }
    }
    for (let j = -8; j <= 1; j++) {
        for (let i = -23; i <= 24; i++) {
            const a = i + j * length, b = -i + j * length;
            plank(a, b, false);
            plank(a + length, b, true);
        }
    }
    buffers.forEach(({ positions, uvs }, i) => {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        geometry.computeVertexNormals();
        root.add(new THREE.Mesh(geometry, wood(tones[i], 'x')));
    });
}

export function createShell(): THREE.Group {
    const root = new THREE.Group();
    root.name = 'StudioArchitecture';
    const width = RIGHT - LEFT, depth = FRONT - BACK;
    const cx = (LEFT + RIGHT) / 2, cz = (BACK + FRONT) / 2;
    const lime = plaster(0xdbcca9);
    const reveal = plaster(0xb19c81);
    const mortar = plaster(0x9e866b);
    const brick = [0x9a5b43, 0x965941, 0xa56a4f, 0x84503c].map(n => plaster(n));
    const panel = enamel(0x38504d, .53), bead = enamel(0x48625b, .44);
    const base = enamel(0x222e2e, .65), face = enamel(0x2a433f, .57);
    const iron = enamel(0x272f30, .36, .43);
    const steel = finish(0x3f413f, .41, .58);
    const bronze = finish(0xb1874e, .36, .68);
    const oak = wood(0x744227, 'x'), walnut = wood(0x6c4128, 'z');
    const joist = wood(0x643d29, 'x');
    const cache = new Map<string, THREE.BufferGeometry>();
    function box(mat: THREE.Material, x: number, y: number, z: number, a: number, b: number, c: number, bevel = 0) {
        const key = [a, b, c, bevel].join('/');
        if (!cache.has(key)) cache.set(key, bevel ? new RoundedBoxGeometry(a,b,c,1,bevel) : new THREE.BoxGeometry(a,b,c));
        const mesh = new THREE.Mesh(cache.get(key)!, mat);
        mesh.position.set(x, y, z);
        root.add(mesh);
        return mesh;
    }
    function pipe(mat: THREE.Material, x: number, y: number, z: number, radius: number, len: number, axis: 'x'|'y'|'z' = 'y') {
        const key = 'tube/' + radius + '/' + len;
        if (!cache.has(key)) cache.set(key, new THREE.CylinderGeometry(radius, radius, len, 12));
        const mesh = new THREE.Mesh(cache.get(key)!, mat);
        mesh.position.set(x, y, z);
        if (axis === 'z') mesh.rotation.x = Math.PI / 2;
        if (axis === 'x') mesh.rotation.z = Math.PI / 2;
        root.add(mesh);
        return mesh;
    }

    box(base, cx, -.049, cz, width, .094, depth);
    parquet(root);
    for (const z of [BACK + .072, FRONT - .072]) box(oak, cx, -.016, z, width, .032, .144);
    for (const x of [LEFT + .072, RIGHT - .072]) box(walnut, x, -.016, cz, .144, .032, depth - .288);

    box(lime, cx, HEIGHT / 2, BACK - .1, width, HEIGHT, .20);
    box(lime, RIGHT + .10, HEIGHT / 2, cz, .20, HEIGHT, depth);
    for (const [a, b] of [[LEFT, -1.25], [1.25, RIGHT]]) {
        box(lime, (a + b) / 2, HEIGHT / 2, FRONT + .1, b - a, HEIGHT, .2);
    }
    box(lime, 0, 3.4, FRONT + .1, 2.5, 1.1, .20);

    // Recessed panel fields and a stepped, varnished chair rail.
    function wainscot(side: boolean, from: number, to: number, inset: number) {
        const mid = (from + to) / 2, len = to - from;
        const steps = Math.round(len / .56);
        const strip = (mat: THREE.Material, p: number, y: number, h: number, d: number, w = len) => {
            const bevel = h < .04 || w < .08 ? .002 : 0;
            if (side) box(mat, inset - d / 2, y, p, d, h, w, bevel);
            else box(mat, p, y, inset + d / 2, w, h, d, bevel);
        };
        strip(face, mid, .489, .976, .014);
        for (let j = 0; j <= steps; j++) {
            const p = from + j * len / steps;
            strip(panel, p, .5, .88, .032, .064);
            if (j < steps) strip(bead, p + .035, .51, .78, .022, .008);
            if (j > 0) strip(bead, p - .035, .51, .78, .022, .008);
        }
        strip(base, mid, .038, .076, .052);
        strip(panel, mid, .095, .062, .04);
        strip(bead, mid, .132, .012, .029);
        strip(panel, mid, .934, .094, .036);
        strip(bead, mid, .884, .012, .026);
        strip(base, mid, .983, .014, .042);
        strip(side ? walnut : oak, mid, 1.004, .033, .064);
    }
    wainscot(false, LEFT + .032, RIGHT - .037, BACK);
    wainscot(true, BACK + .048, FRONT - .032, RIGHT);

    // The punched window wall uses real, open arches. Local shape coordinates
    // are horizontal along z and vertical along y, extruded out through the reveal.
    function extrusion(shape: THREE.Shape, mat: THREE.Material, x: number, z: number, d: number, segments = 28) {
        const geometry = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: segments });
        geometry.rotateY(-Math.PI / 2);
        const mesh = new THREE.Mesh(geometry, mat);
        mesh.position.set(x, SPRING, z);
        root.add(mesh);
        return mesh;
    }
    function arc(z: number, a: number, b: number, r1: number, r2: number, mat: THREE.Material, x: number, d: number) {
        const shape = new THREE.Shape();
        shape.absarc(0, 0, r2, a, b, false);
        shape.absarc(0, 0, r1, b, a, true);
        shape.closePath();
        extrusion(shape, mat, x, z, d, Math.ceil((b - a) * 28 / Math.PI));
    }
    const midX = LEFT - WALL / 2;
    const piers = [BACK, ...BAYS.flatMap(c => [c - RADIUS, c + RADIUS]), FRONT];
    for (let j = 0; j < piers.length; j += 2) {
        const a = piers[j], b = piers[j + 1];
        box(lime, midX, HEIGHT / 2, (a + b) / 2, WALL, HEIGHT, b - a);
    }
    for (const z of BAYS) {
        // Stop the plaster under the board. A second face at sill height
        // would flicker through the walnut as the camera moves.
        box(reveal, midX, SILL_BASE / 2, z, WALL, SILL_BASE, RADIUS * 2);
        const upper = new THREE.Shape();
        upper.absarc(0, 0, RADIUS, 0, Math.PI, false);
        upper.lineTo(-RADIUS, HEIGHT - SPRING);
        upper.lineTo(RADIUS, HEIGHT - SPRING);
        upper.closePath();
        extrusion(upper, lime, LEFT, z, WALL);
        // Radially tapered brick voussoirs set proud of the plaster return.
        arc(z, 0, Math.PI, RADIUS - .004, RADIUS + .132, mortar, LEFT + .011, .022);
        const delta = Math.PI / 35;
        for (let j = 0; j < 35; j++) {
            const h = (j * 13 + Math.floor(j / 3)) % 4;
            arc(z, j * delta + .005, (j + 1) * delta - .005, RADIUS - .008, RADIUS + .13,
                brick[h], LEFT + .023 + .0015 * h, .042);
        }
        for (const sign of [-1, 1]) {
            const edge = z + sign * (RADIUS + .061);
            box(mortar, LEFT, (SILL + SPRING) / 2, edge, .025, SPRING - SILL, .135);
            const step = (SPRING - SILL) / 24;
            for (let j = 0; j < 24; j++) {
                const h = (j + (j % 3) + (sign + 1)) % 4;
                box(brick[h], LEFT - .025, SILL + step * (j + .5), edge, .097 + h * .003, step - .008, .137, .003);
            }
            box(iron, frameX, (SILL + SPRING) / 2, z + sign * (RADIUS - .016), .095, SPRING - SILL, .042);
        }

        box(walnut, LEFT - .066, SILL - SILL_THICKNESS / 2, z, .432, SILL_THICKNESS, 2.025, .005);
        box(walnut, LEFT + .092, SILL_BASE - .014, z, .063, .028, 1.964, .004);
        box(iron, frameX, SILL + .024, z, .10, .049, RADIUS * 2);
        box(iron, frameX, SPRING - .009, z, .11, .055, RADIUS * 2);
        box(steel, frameX + .051, SPRING - .025, z, .014, .008, RADIUS * 2);
        arc(z, 0, Math.PI, RADIUS - .035, RADIUS + .004, iron, frameX + .042, .084);
        arc(z, 0, Math.PI, .245, .268, iron, frameX + .026, .052);
        for (let j = 1; j < 8; j++) {
            const a = Math.PI * j / 8;
            const spoke = box(iron, frameX, SPRING + .55 * Math.sin(a), z + .55 * Math.cos(a), .041, .017, .597);
            spoke.rotation.x = -a;
        }
        for (let j = -2; j <= 2; j++) {
            box(iron, frameX, (SPRING + SILL) / 2, z + j * paneWidth, .052, SPRING - SILL, j === 0 ? .036 : .018);
        }
        for (let j = 1; j < 5; j++) {
            box(iron, frameX, SILL + paneHeight * j, z, .048, j === 2 ? .035 : .018, 1.72);
        }
        // Centers of the two casements meet under the bronze turn latch.
        box(steel, frameX + .031, 1.48, z, .018, .145, .04, .004);
        for (const dy of [-.052,.052]) pipe(bronze, frameX + .041, 1.48+dy, z, .0045, .004, 'x');
        pipe(bronze, frameX + .044, 1.48, z, .022, .009, 'x');
        pipe(steel, frameX + .055, 1.48, z, .013, .014, 'x');
        pipe(bronze, frameX + .067, 1.48, z, .017, .012, 'x');
        box(bronze, frameX + .066, 1.454, z + .051, .019, .018, .123, .006).rotation.x = .46;
        pipe(bronze, frameX + .066, 1.428, z + .105, .013, .023, 'x');
        for (const sign of [-1, 1]) {
            for (const y of [1.02, 2.31]) {
                pipe(steel, frameX + .043, y, z + sign * .833, .013, .094);
            }
        }
    }

    // The two columns of each casting meet in radiused shoulders. Keep
    // the end caps, connecting nipples and feet separate from the ribs.
    const casting = enamel(0x51554b, .43, .26);
    const rz = BAYS[0], axisX = LEFT + .16;
    pipe(iron, LEFT + .073, .086, cz, .022, depth, 'z');
    for (let j = 0; j < 18; j++) {
        const z = rz + (j - 8.5) * .083;
        for (const x of [LEFT + .118, LEFT + .202]) {
            box(casting, x, .31, z, .059, .399, .063, .026);
        }
        for (const y of [.134, .486]) {
            box(casting, axisX, y, z, .163, .082, .073, .027);
            if (j<17) pipe(casting, axisX, y, z+.0415, .027, .036, 'z');
        }
        if (j===1 || j===16) {
            for (const x of [LEFT+.118, LEFT+.202]) {
                box(casting,x,.065,z,.051,.113,.046,.01);
                box(casting,x,.009,z,.073,.018,.062,.005);
            }
        }
    }
    for (const sign of [-1, 1]) {
        const z = rz + sign*.79;
        for (const y of [.134,.486]) {
            pipe(casting,axisX,y,rz+sign*.755,.034,.042,'z');
            pipe(bronze,axisX,y,rz+sign*.774,.027,.012,'z');
            pipe(steel,axisX,y,z,.019,.022,'z');
        }
        pipe(iron,axisX,.134,z,.024,.069,'z');
        pipe(iron,axisX,.073,z+sign*.024,.023,.146);
        pipe(bronze,axisX,.116,z+sign*.024,.027,.011);
    }

    box(lime, cx, HEIGHT + .045, cz, width, .09, depth);
    for (const z of [-6.406, -4.305, -2.195, -.085]) {
        box(joist, cx, HEIGHT - .124, z, width, .247, .156);
        for (const x of [LEFT + .163, RIGHT - .163]) {
            box(iron, x, HEIGHT - .246, z, .326, .018, .197);
            box(steel, x, HEIGHT - .143, z, .098, .239, .166);
        }
    }
    box(oak, cx, HEIGHT - .219, BACK + .053, width, .16, .106);
    box(oak, cx, HEIGHT - .308, BACK + .035, width, .023, .072);
    root.traverse(object => {
        if (object instanceof THREE.Mesh) object.castShadow = object.receiveShadow = true;
    });
    return root;
}
