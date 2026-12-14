import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { photographs } from './photographs';
import { finish, plaster, wood } from './materials';

type Point = [number, number, number];
const PI = Math.PI;

function item(parent: THREE.Group, name: string, x: number, z: number, yaw = 0) {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(x, .92, z);
    group.rotation.y = yaw;
    parent.add(group);
    return group;
}

function place(group: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material,
    x = 0, y = 0, z = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
}

function box(group: THREE.Group, m: THREE.Material, size: Point, at: Point, bevel = 0) {
    return place(group, bevel ? new RoundedBoxGeometry(...size, bevel < .002 ? 1 : 2, bevel) :
        new THREE.BoxGeometry(...size), m, ...at);
}

function turned(group: THREE.Group, m: THREE.Material, path: [number, number][], steps = 40) {
    return place(group, new THREE.LatheGeometry(path.map(([r, y]) => new THREE.Vector2(r, y)), steps), m);
}

function cord(group: THREE.Group, m: THREE.Material, points: Point[], radius: number, segments = 24) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    return place(group, new THREE.TubeGeometry(curve, segments, radius, 7, false), m);
}

function paint(width: number, height: number, draw: (c: CanvasRenderingContext2D) => void) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d');
    if (!c) return null;
    draw(c);
    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    map.anisotropy = 4;
    return map;
}

function lamp(group: THREE.Group, brass: THREE.Material, ink: THREE.Material) {
    const g = item(group, 'StudioLamp', -1.16, -5.23);
    turned(g, ink, [[0, 0], [.117, 0], [.12, .006], [.12, .01], [0, .01]]);
    turned(g, brass, [[.12, .006], [.125, .01], [.124, .018], [.115, .022], [.078, .024],
        [.053, .028], [.04, .037], [.033, .049], [.027, .066], [.023, .091],
        [.022, .286], [.027, .306], [.037, .325], [.042, .329], [.042, .36], [0, .36]]);
    // Turned collars join the spun brass foot and shade to the drawn tube.
    for (const h of [.085, .286]) {
        turned(g, brass, [[.022, -.007], [.026, -.005], [.027, -.003], [.027, .003],
            [.026, .005], [.022, .007]]).position.y = h;
        turned(g, ink, [[.027, -.001], [.0274, 0], [.027, .001]]).position.y = h;
    }
    turned(g, brass, [[.118, .016], [.119, .021], [.118, .0225], [.111, .023], [.107, .021]]);
    // Pressed opal glass. The flutes soften where the crown gathers at the finial.
    const ribs = 44;
    const glaze = paint(1024, 256, c => {
        const wash = c.createLinearGradient(0, 0, 0, 256);
        wash.addColorStop(0, '#cb7242');
        wash.addColorStop(.28, '#ffb169');
        wash.addColorStop(.62, '#fff1c4');
        wash.addColorStop(1, '#ffd599');
        c.fillStyle = wash;
        c.fillRect(0, 0, 1024, 256);
        for (let u = 0; u < 1024; u++) {
            const shading = (1 - Math.cos(2 * PI * u * ribs / 1024)) * .068;
            c.fillStyle = 'rgba(133,48,9,' + shading + ')';
            c.fillRect(u, 0, 1, 256);
        }
    });
    const opal = new THREE.MeshStandardMaterial({
        color: 0xffddae, map: glaze, roughness: .28, emissive: 0xffb75b, envMapIntensity: .32,
        emissiveMap: glaze, emissiveIntensity: .7, side: THREE.DoubleSide,
    });
    opal.name = 'Opal';
    const shade = turned(g, opal, [[.041, .351], [.123, .347], [.188, .342], [.202, .345],
        [.21, .353], [.213, .369], [.213, .393], [.209, .419], [.2, .451], [.185, .483],
        [.164, .515], [.138, .54], [.106, .561], [.076, .575], [.043, .584], [.019, .587],
        [0, .587]], ribs * 6);
    const p = shade.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i);
        const amp = .014 * Math.min(1, Math.hypot(x, z) * 12);
        const s = 1 + amp * Math.cos(ribs * Math.atan2(x, z));
        p.setXYZ(i, x * s, p.getY(i), z * s);
    }
    shade.geometry.computeVertexNormals();
    // The shared flute at the UV seam faces the camera.
    const normals = shade.geometry.getAttribute('normal');
    const rings = normals.count / (ribs * 6 + 1);
    const n = new THREE.Vector3(), other = new THREE.Vector3();
    for (let i = 0; i < rings; ++i) {
        const j = normals.count - rings + i;
        n.fromBufferAttribute(normals,i).add(other.fromBufferAttribute(normals,j)).normalize();
        normals.setXYZ(i,n.x,n.y,n.z);
        normals.setXYZ(j,n.x,n.y,n.z);
    }
    // Let the light under the diffuser reach the desk.
    shade.castShadow = false;
    turned(g, brass, [[.028, .584], [.028, .587], [.025, .589], [.015, .591],
        [.011, .595], [.011, .6], [.008, .603], [0, .604]]);
    cord(g, ink, [[-.076, .011, -.053], [-.148, .005, -.089], [-.199, .004, -.153],
        [-.187, .004, -.228], [-.147, .002, -.288], [-.143, -.117, -.31],
        [-.157, -.52, -.326], [-.159, -.913, -.48]], .0036, 38);
    box(g, ink, [.036, .009, .02], [.052, .028, .067], .004);
    const switchCap = box(g, brass, [.023, .006, .016], [.052, .033, .067], .002);
    switchCap.name = 'LampSwitch';
    switchCap.rotation.z = -.13;
}

function radio(group: THREE.Group, brass: THREE.Material, ink: THREE.Material) {
    const g = item(group, 'Radio', -.878, -4.84, .26);
    for (const x of [-.097, .097]) {
        box(g, ink, [.036, .015, .108], [x, .0075, 0], .004);
    }
    box(g, wood(0x894826), [.29, .166, .15], [0, .095, 0], .017);
    box(g, brass, [.27, .147, .008], [0, .095, .075], .004);
    box(g, ink, [.266, .143, .006], [0, .095, .078], .003);
    // A pair of rounded linen yarns passes over and under each crossing.
    // Their value also supplies a small relief under the angled window light.
    const cloth = paint(768, 576, c => {
        c.fillStyle = '#422e20';
        c.fillRect(0, 0, 768, 576);
        for (let y = 0; y < 576; y += 8) {
            c.fillStyle = '#ac8357';
            c.fillRect(0, y, 768, 6);
            c.fillStyle = '#e0be88';
            c.fillRect(0, y + 1, 768, 2);
            for (let x = 0; x < 768; x += 8) {
                const high = (x + y) % 16 === 0;
                c.fillStyle = high ? '#d6b381' : '#9a7652';
                c.fillRect(x, y, 6, 8);
                c.fillStyle = high ? '#fff0bd' : '#dabb89';
                c.fillRect(x + 1, y, 2, 8);
                if (!high) {
                    c.fillStyle = '#e8cc97';
                    c.fillRect(x, y + 1, 7, 4);
                }
            }
        }
        const speaker = c.createRadialGradient(364, 292, 0, 364, 292, 288);
        speaker.addColorStop(0, '#231a1447');
        speaker.addColorStop(.32, '#21151139');
        speaker.addColorStop(.79, '#2115115a');
        speaker.addColorStop(.94, '#21151100');
        c.fillStyle = speaker;
        c.fillRect(0, 0, 768, 576);
        c.strokeStyle = '#35170c42';
        for (let b = 0; b < 9; b+=2) c.strokeRect(b,b,768-2*b,576-2*b);
    });
    const linen = new THREE.MeshStandardMaterial({ map: cloth, bumpMap: cloth, bumpScale: .00032,
        color: cloth ? 0xffffff : 0xbdae8c, roughness: .91 });
    place(g, new THREE.PlaneGeometry(.171, .133), linen, -.042, .095, .0815);
    const badge = paint(256, 96, c => {
        c.fillStyle = '#39281e';
        c.fillRect(0, 0, 256, 96);
        c.font = 'italic 72px Georgia,serif';
        c.textAlign = 'center';
        c.fillStyle = '#ffe6a9';
        c.fillText('Café', 128, 70);
    });
    box(g, brass, [.058,.023,.003], [.008,.048,.0825], .0015);
    place(g, new THREE.PlaneGeometry(.055,.02), new THREE.MeshStandardMaterial({
        map: badge, roughness: .32, metalness: .13, bumpMap: badge, bumpScale: .00018,
    }), .008,.048,.08415);
    // Fine brass reveal around the inset tuning scale and cloth edge.
    box(g, brass, [.0016,.133,.0016], [.0454,.095,.0812], .0007);
    for (const s of [-1,1]) {
        box(g, brass, [.075,.00145,.0017], [.088,.139+s*.01775,.0814], .0006);
        box(g, brass, [.00145,.034,.0017], [.088+s*.03675,.139,.0814], .0006);
    }
    const dial = paint(256, 128, c => {
        c.fillStyle = '#c18e52';
        c.fillRect(0, 0, 256, 128);
        c.fillStyle = '#34251a';
        for (let i = 0; i <= 40; i++) c.fillRect(8 + i * 6, 65, 2, i % 5 ? 14 : 30);
        c.font = 'bold 24px monospace';
        c.fillText('88  94  100  108', 9, 49);
        c.fillStyle = '#a91e06';
        c.fillRect(142, 3, 5, 118);
    });
    const tuner = new THREE.MeshStandardMaterial({ map: dial, emissiveMap: dial,
        emissive: 0xffad56, emissiveIntensity: .44, roughness: .24 });
    tuner.name = 'RadioDial';
    place(g, new THREE.PlaneGeometry(.072, .034), tuner, .088, .139, .0815);
    for (const [y, r] of [[.092, .021], [.047, .013]]) {
        // Cut flutes only along the grip. Leave a spun bevel and a smooth
        // annular groove on the face, all rotating with the pointer.
        const teeth = r > .02 ? 48 : 30;
        const knob = turned(g, brass, [[r * 1.11, 0], [r * 1.11, .001], [r, .0025],
            [r, .0035], [r, .012], [r, .0128], [.94*r, .0146], [.89*r, .015],
            [.86*r, .01465], [.83*r, .015], [0, .015]], teeth*4);
        const positions = knob.geometry.getAttribute('position');
        for (let i = 0; i < positions.count; i++) {
            const y = positions.getY(i);
            if (y < .003 || y > .0125) continue;
            const x = positions.getX(i), z = positions.getZ(i);
            const scale = 1 - .00032 / r * (1 - Math.cos(teeth*Math.atan2(x,z)));
            positions.setXYZ(i, x*scale, y, z*scale);
        }
        knob.geometry.computeVertexNormals();
        const control = y > .07 ? 'Volume' : 'Tune';
        knob.name = control + 'Knob';
        knob.rotation.x = PI / 2;
        knob.position.set(.088, y, .081);
        box(g, ink, [.0017, r * .58, .0008], [.088, y + r * .48, .0964]).name = control + 'Mark';
    }
}

function cup(group: THREE.Group) {
    const g = item(group, 'Coffee', -1.214, -4.643, .41);
    turned(g, plaster(0xac724a), [[0, 0], [.112, 0], [.112, .007], [.107, .01], [0, .01]]);
    const glaze = finish(0x527e75, .23);
    turned(g, glaze, [[.042, .01], [.053, .012], [.065, .022], [.074, .043],
        [.078, .07], [.079, .126], [.078, .131], [.075, .1325], [.072, .131],
        [.071, .127], [.071, .069], [.067, .045], [.052, .026], [0, .024]]);
    cord(g, glaze, [[.073, .101, 0], [.098, .108, 0], [.118, .095, 0],
        [.117, .064, 0], [.094, .044, 0], [.068, .04, 0]], .009);
    const crema = paint(256, 256, c => {
        const grad = c.createRadialGradient(122, 135, 48, 128, 128, 128);
        grad.addColorStop(0, '#a86031');
        grad.addColorStop(.83, '#92431d');
        grad.addColorStop(.97, '#cf8646');
        grad.addColorStop(1, '#512308');
        c.fillStyle = grad;
        c.fillRect(0, 0, 256, 256);
        c.beginPath();
        c.moveTo(129, 198);
        c.bezierCurveTo(-35, 95, 75, 30, 128, 81);
        c.bezierCurveTo(189, 29, 281, 97, 129, 198);
        c.fillStyle = '#fff0d4';
        c.fill();
        c.strokeStyle = '#c37f45';
        c.lineWidth = 3;
        for (let i = 1; i <= 4; i++) {
            const y = 92 + i * 20;
            c.beginPath();
            c.moveTo(39, y - 52);
            c.quadraticCurveTo(78, y - 35, 127, y);
            c.quadraticCurveTo(173, y - 36, 217, y - 52);
            c.stroke();
        }
    });
    const brew = new THREE.MeshStandardMaterial({ map: crema, color: crema ? 0xffffff : 0x743915, roughness: .2 });
    place(g, new THREE.CircleGeometry(.0715, 48), brew, 0, .119).rotation.x = -PI / 2;
}

function photograph(group: THREE.Group, brass: THREE.Material) {
    const g = item(group, 'Photograph', .87, -5.108, -.265);
    const walnut = wood(0x73432a);
    box(g, walnut, [.276, .033, .098], [0, .0165, 0], .005);
    box(g, brass, [.26, .0018, .089], [0, .005, .005], .0008);
    const frame = new THREE.Group();
    g.add(frame);
    const photo = photographs[3];
    frame.name = photo.name;
    frame.rotation.x = -.153;
    frame.position.set(0, .021, .012);
    box(frame, walnut, [photo.w, photo.h, .023], [0, .177, 0], .005);
    // A recessed bevel holds the print below the narrow brass sight edge.
    const mount = finish(0xfff7e1, .87);
    for (const s of [-1, 1]) {
        box(frame, brass, [.258,.0035,.005], [0,.177+s*.16825,.013], .001);
        box(frame, brass, [.0035,.333,.005], [s*.12725,.177,.013], .001);
        box(frame, mount, [.018,.333,.003], [s*.1165,.177,.0126], .001);
    }
    box(frame, mount, [.215,.0285,.003], [0,.02475,.0126], .001);
    box(frame, mount, [.215,.0165,.003], [0,.33525,.0126], .001);
    const image = new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: .44, envMapIntensity: .14 });
    if (typeof document !== 'undefined' && typeof Image !== 'undefined') {
        const map = new THREE.TextureLoader().load(photo.url, texture => {
            frame.userData.original = texture.image;
        });
        map.encoding = THREE.sRGBEncoding;
        map.anisotropy = 4;
        image.map = map;
    }
    place(frame, new THREE.PlaneGeometry(.217, .29), image, 0, .183, .012);
}

function pothos(group: THREE.Group) {
    const g = item(group, 'Pothos', 1.229, -5.197);
    // Fine throwing marks follow the clay circumference. Sample by height
    // so the foot, rolled lip and belly all keep the same thread pitch.
    const slip = paint(512, 256, c => {
        c.fillStyle = '#d17b54';
        c.fillRect(0, 0, 512, 256);
        for (let j = 0; j < 256; j += 3) {
            c.strokeStyle = j % 2 ? '#5d190e24' : '#ffdbab35';
            c.beginPath();
            for (let x = 0; x <= 512; x += 8) c.lineTo(x, j + .76 * Math.sin(x*PI/64 + j*.13));
            c.stroke();
        }
        let seed = 91;
        for (let i = 0; i < 8800; i++) {
            seed = Math.imul(seed, 16807) >>> 0;
            c.fillStyle = i % 3 ? '#3f160d32' : '#ffeac450';
            c.fillRect(seed % 512, (seed >>> 10) % 256, 1, 1);
        }
    });
    const clay = new THREE.MeshStandardMaterial({ map: slip, bumpMap: slip, bumpScale: .00052,
        roughness: .79, envMapIntensity: .14 });
    const saucer = turned(g, clay, [[.081, 0], [.117, .002], [.124, .012], [.127, .021], [.126, .024],
        [.122, .025], [.119, .024], [.114, .012], [.09, .01], [0, .01]], 56);
    const pot = turned(g, clay, [[0,.009], [.08,.009], [.084,.012], [.085,.016], [.084,.019],
        [.085,.023], [.113,.169], [.114,.173], [.119,.175], [.123,.176], [.124,.18], [.124,.186],
        [.125, .213], [.124, .217], [.121, .219], [.114, .219], [.111, .212], [.107, .174]], 56);
    for (const vessel of [saucer, pot]) {
        const {uv, position} = vessel.geometry.attributes;
        for (let i=0; i<uv.count; i++) uv.setY(i,position.getY(i)/.22);
    }
    turned(g, finish(0x382219, .98), [[.109, .196], [0, .198]]);
    const veins = paint(256, 256, c => {
        const gradient = c.createLinearGradient(0, 0, 256, 22);
        gradient.addColorStop(0, '#c3d076');
        gradient.addColorStop(.43, '#749760');
        gradient.addColorStop(.5, '#90ba67');
        gradient.addColorStop(.62, '#8cb169');
        gradient.addColorStop(1, '#cbd577');
        c.fillStyle = gradient;
        c.fillRect(0, 0, 256, 256);
        c.strokeStyle = '#d4f69e92';
        c.lineWidth = 2;
        for (const side of [-1, 1]) {
            for (let j = 1; j < 9; j++) {
                c.beginPath();
                const base = 32 * j + side * 6;
                c.moveTo(128, base);
                c.quadraticCurveTo(128 + 75 * side, base - 47, 128 + 130 * side, base - 49);
                c.stroke();
            }
        }
        c.fillStyle = '#e6fea5ac';
        c.fillRect(126, 0, 4, 256);
    });
    const leaves = [0x739448, 0x54823c, 0x9cab4c].map(color => new THREE.MeshStandardMaterial({
        map: veins, side: THREE.DoubleSide, color: new THREE.Color(color).multiplyScalar(veins ? 1.28 : 1),
        roughness: .44, bumpMap: veins, bumpScale: .00019, envMapIntensity: .28,
    }));
    const stem = finish(0x607c34, .6);
    // Rounded shoulders, a raised centre vein and a tapered, recurved tip.
    function blade(base: THREE.Vector3, angle: number, size: number, slope: number, phase: number) {
        const leaf = new THREE.PlaneGeometry(1, 1, 8, 14);
        const p = leaf.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
            const a = p.getX(i) * 2, t = p.getY(i) + .5;
            const shoulder = Math.pow(Math.sin(PI * t), .55) * (1 - .66 * t);
            const width = a * shoulder;
            const x = width * .55;
            const y = Math.sin(PI * t) * .21 - t * t * .29 + Math.abs(width) * .19 +
                width * .08 * Math.sin(phase + t * 6) + width * width * .035 * Math.sin(phase + 19 * t);
            const z = t - .26 * width * width;
            p.setXYZ(i, x * size, y * size, z * size);
        }
        leaf.computeVertexNormals();
        const mesh = place(g, leaf, leaves[phase % 3], base.x, base.y, base.z);
        mesh.rotation.set(slope, angle, Math.sin(phase * 3) * .49, 'YXZ');
    }
    for (let j = 0; j < 15; j++) {
        const a = j * 2.4;
        const height = .297 + .25 * (j / 14);
        const spread = .064 + .075 * Math.cos(1.4 * j) ** 2;
        const x = Math.sin(a) * spread, z = Math.cos(a) * spread;
        cord(g, stem, [[x * .32, .193, z * .28], [x * .49, height * .65 + .063, z * .48],
            [x, height, z]], .0023, 8);
        const yaw = x < -.04 && height < .43 ? -2.98 : a;
        blade(new THREE.Vector3(x, height, z), yaw, .145 + .026 * Math.sin(j * .69),
            .28 - j * .065, j);
    }
    const trailing: Point[] = [[.014, .204, .012], [.088, .284, .066], [.19, .229, .105],
        [.234, .087, .124], [.256, -.07, .124], [.24, -.197, .135]];
    cord(g, stem, trailing, .0027);
    const vine = new THREE.CatmullRomCurve3(trailing.map(p => new THREE.Vector3(...p)));
    for (let i = 0; i < 7; i++) {
        blade(vine.getPointAt(.2 + .13 * i), i % 2 ? .41 : 2.41, .139 - i * .006,
            .18 + i * .12, i);
    }
}

function sketchbook(group: THREE.Group, brass: THREE.Material, ink: THREE.Material) {
    const stack = item(group, 'Sketchbook', 1.018, -4.711, -.107);
    // Horizontal signatures at the fore-edge, with a fine bound cloth over
    // the boards. Both covers use the same weave in different dye colours.
    const edges = paint(32, 192, c => {
        c.fillStyle = '#f9efd9';
        c.fillRect(0,0,32,192);
        for (let y = 0; y < 192; y += 3) {
            c.fillStyle = y % 24 ? '#99634143' : '#74493498';
            c.fillRect(0,y,32,1);
        }
    });
    const paper = new THREE.MeshStandardMaterial({
        map: edges, color: 0xfff8ea, bumpMap: edges, bumpScale: .00018, roughness: .9,
    });
    const cloth = paint(512, 512, c => {
        c.fillStyle = '#fefdf8';
        c.fillRect(0,0,512,512);
        let seed = 803;
        for (let i = 0; i < 512; i += 2) {
            seed = Math.imul(seed, 16807) >>> 0;
            c.fillStyle = 'rgba(64,47,32,' + (.04 + .14 * seed / 4294967296) + ')';
            c.fillRect(i,0,1,512);
            c.fillRect(0,i,512,1);
        }
        c.strokeStyle = '#8061456a';
        c.strokeRect(12,12,488,488);
        c.strokeStyle = '#ffedc9b0';
        c.strokeRect(13,13,486,486);
    });
    const binding = (color: number) => new THREE.MeshStandardMaterial({
        color, map: cloth, roughness: .78, bumpMap: cloth, bumpScale: .00042,
    });
    function book(w: number, d: number, h: number, y: number, angle: number, cover: THREE.Material) {
        const g = new THREE.Group();
        stack.add(g);
        g.position.y = y;
        g.rotation.y = angle;
        box(g, paper, [w - .009, h - .007, d - .01], [0, h / 2, 0], .001);
        box(g, cover, [w, .004, d], [0, .002, 0], .001);
        const lid = box(g, cover, [w, .004, d], [0, h - .002, 0], .001);
        if (y > 0) lid.name = 'JournalCover';
        box(g, cover, [.009, h, d], [-w / 2 + .004, h / 2, 0], .004);
        return g;
    }
    book(.39, .335, .052, 0, -.04, binding(0xb95735));
    const notes = book(.281, .321, .035, .052, .215, binding(0x30564e));
    // These pieces need to remain separate after batching. Attach the
    // movable hinge at runtime so the mesh transforms match the bake.
    notes.name = 'PocketJournal';
    box(notes, ink, [.012, .003, .322], [.104, .036, 0], .001).name = 'JournalBand';
    box(notes, ink, [.012, .035, .004], [.104, .0175, .161], .001).name = 'JournalReturn';
    box(notes, brass, [.054, .0008, .034], [-.06, .0354, -.095], .0004).name = 'JournalBadge';
    box(notes, finish(0x9d4125), [.012, .0012, .057], [-.057, .009, .176]).rotation.y = .14;
    const pencil = new THREE.Group();
    pencil.name = 'Graphite';
    notes.add(pencil);
    pencil.rotation.set(0, .88, PI / 2, 'YXZ');
    pencil.position.set(-.008, .042, .029);
    place(pencil, new THREE.CylinderGeometry(.007, .007, .246, 6), finish(0xe99b35, .49));
    turned(pencil, brass, [[.0068,.12], [.0072,.121], [.0072,.123], [.0075,.124],
        [.0072,.125], [.0072,.127], [.0075,.128], [.0072,.129], [.0072,.14],
        [.0075,.141], [.0072,.142], [.0072,.144], [.0064,.144]], 20);
    place(pencil, new THREE.CylinderGeometry(.0066, .0066, .012, 16), ink, 0, .15);
    place(pencil, new THREE.CylinderGeometry(.0068, .001, .024, 12), wood(0xf1c28f,'y'), 0, -.135);
    place(pencil, new THREE.CylinderGeometry(.0015, .0005, .007, 8), ink, 0, -.15);
}

export function createObjects(): THREE.Group {
    const group = new THREE.Group();
    group.name = 'StudioObjects';
    const brass = finish(0xcf9755, .32, .76);
    const ink = finish(0x24201a, .46, .23);
    lamp(group, brass, ink);
    radio(group, brass, ink);
    cup(group);
    photograph(group, brass);
    pothos(group);
    sketchbook(group, brass, ink);
    return group;
}
