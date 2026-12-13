import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { photographs, printCrop } from './photographs';
import { finish, plaster, wood } from './materials';

type Surface = THREE.Material;
const tau = Math.PI * 2;

function group(parent: THREE.Group, name: string, x: number, y: number, z: number) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    return g;
}

function mesh(parent: THREE.Group, geometry: THREE.BufferGeometry, material: Surface, x: number, y: number, z: number) {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(x, y, z);
    object.receiveShadow = object.castShadow = true;
    parent.add(object);
    return object;
}

function box(parent: THREE.Group, material: Surface, x: number, y: number, z: number,
    w: number, h: number, d: number, bevel = 0) {
    const geo = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d);
    return mesh(parent, geo, material, x, y, z);
}

function pottery(parent: THREE.Group, material: Surface, x: number, y: number, z: number,
    profile: number[][]) {
    const section = profile.map(([r, h]) => new THREE.Vector2(r, h));
    return mesh(parent, new THREE.LatheGeometry(section, 32), material, x, y, z);
}

function randomSequence() {
    let state = 12483;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

function paper(width: number, height: number, paint: (ctx: CanvasRenderingContext2D, tex: THREE.CanvasTexture) => void) {
    if (typeof document === 'undefined') return finish(0xe6dfc8);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d');
    if (!c?.getImageData) return finish(0xe6dfc8);
    const map = new THREE.CanvasTexture(canvas);
    map.encoding = THREE.sRGBEncoding;
    map.anisotropy = 4;
    paint(c, map);
    return new THREE.MeshStandardMaterial({ map, roughness: .87, envMapIntensity: .16 });
}

// A three-colour screen print. Small contour variations break up the silhouettes
// without adding extra geometry or loading a full-size background image.
function fuji() {
    return paper(768, 1024, c => {
        const random = randomSequence();
        const ivory = '#f1dfbc', ink = '#192f39', vermilion = '#db592e';
        c.fillStyle = ivory;
        c.fillRect(0, 0, 768, 1024);
        c.save();
        c.beginPath();
        c.rect(41, 42, 686, 788);
        c.clip();
        c.fillStyle = '#e4c999';
        c.fillRect(41, 42, 686, 788);
        c.fillStyle = vermilion;
        c.beginPath();
        c.arc(451, 343, 231, 0, tau);
        c.fill();
        c.fillStyle = ivory;
        for (const [x, y, w, h] of [[80, 295, 252, 4], [85, 301, 305, 2],
            [502, 352, 240, 4], [545, 360, 237, 2], [123, 426, 315, 2]]) {
            c.fillRect(x, y, w, h);
        }
        function ridge(color: string, contour: number[][], grain: number) {
            c.fillStyle = color;
            c.beginPath();
            c.moveTo(contour[0][0], contour[0][1]);
            for (let i = 1; i < contour.length; i++) {
                const [x0, y0] = contour[i - 1];
                const [x, y] = contour[i];
                const count = Math.ceil(Math.hypot(x - x0, y - y0) / 3);
                for (let j = 1; j <= count; j++) {
                    c.lineTo(x0 + (x - x0) * j / count, y0 + (y - y0) * j / count + (random() - .5) * grain);
                }
            }
            c.closePath();
            c.fill();
        }
        ridge('#64858a', [[0,525],[95,507],[215,454],[389,500],[559,432],[684,478],[768,460],[768,720],[0,700]], 6);
        ridge('#2f5462', [[0,574],[170,505],[255,459],[310,408],[353,345],[414,346],[482,426],
            [578,490],[768,567],[768,720],[0,710]], 4);
        ridge(ink, [[0,580],[242,501],[326,450],[394,348],[414,346],[488,435],[602,498],[768,565],[768,735],[0,712]], 3);
        ridge('#ffedcc', [[197,494],[271,445],[309,406],[353,344],[414,345],[476,419],[536,466],[455,424],
            [440,425],[410,387],[430,444],[398,404],[379,436],[365,415],[324,478],[339,423],[257,490],[325,406]], 4);
        ridge('#52757a', [[0,532],[97,552],[165,542],[235,572],[330,583],[456,573],[645,539],[771,567],[771,750],[0,740]], 8);
        c.fillStyle = '#79918e';
        c.fillRect(0, 609, 768, 240);
        for (let i = 0; i < 330; i++) {
            const x = random() * 768;
            c.fillStyle = x > 362 && x < 540 && random() < .7 ? '#e9b07e' : random() < .5 ? '#b9baa1' : '#50787e';
            c.fillRect(x, 610 + random() * 204, 4 + random() * 63, .6 + random() * 2);
        }
        ridge('#314f55', [[0,536],[78,551],[139,591],[281,623],[315,632],[0,641]], 6);
        ridge(ink, [[768,528],[612,615],[487,670],[420,680],[768,688]], 8);
        ridge(ink, [[0,645],[65,670],[213,716],[262,771],[467,787],[768,762],[768,860],[0,860]], 12);
        for (let i = 0; i < 68; i++) {
            const x = random() * 270, y = 665 + x * .41, h = (270 - x) * (.1 + random() * .4);
            ridge(ink, [[x - h * .16, y + 4],[x,y - h],[x + h * .18,y + 9]], 4);
        }
        c.restore();
        c.fillStyle = ink;
        c.font = 'bold 107px "Helvetica Neue", Arial, sans-serif';
        c.fillText('FUJI', 40, 932);
        c.font = '500 19px "Helvetica Neue", Arial, sans-serif';
        c.fillText('Y A M A N A K A K O    /    J A P A N', 46, 975);
        c.textAlign = 'right';
        c.font = '500 53px "Hiragino Mincho ProN", serif';
        c.fillText('富士山', 727, 917);
        c.font = '20px monospace';
        c.fillText('35° 25′ N   138° 52′ E', 725, 972);
        const frame = c.getImageData(0, 0, 768, 1024);
        for (let i = 0; i < frame.data.length; i += 4) {
            const grain = (random() - .5) * 19;
            for (let n = 0; n < 3; n++) frame.data[i + n] += grain;
        }
        c.putImageData(frame, 0, 0);
    });
}

function wall(parent: THREE.Group, iron: Surface, brass: Surface) {
    const frame = group(parent, 'FujiPrint', -1.932, 2.201, -6.449);
    frame.scale.set(.945, .945, 1);
    const oak = wood(0x553726);
    box(frame, oak, 0, 0, -.013, 1.126, 1.486, .053);
    mesh(frame, new THREE.PlaneGeometry(1.08, 1.44), fuji(), 0, 0, .014);
    for (const sign of [-1, 1]) {
        box(frame, oak, sign * .552, 0, .022, .024, 1.486, .024, .0025);
        box(frame, oak, 0, sign * .732, .022, 1.08, .024, .024, .0025);
        box(frame, brass, sign * .539, 0, .022, .003, 1.44, .003);
    }

    const photos = group(parent, 'TravelPrints', 0, 0, -6.44);
    const paperStock = finish(0xeee6d5, .93);
    const line = wood(0x765039);
    box(photos, line, -.167, 2.61, -.028, 1.62, .032, .034, .004);
    for (const x of [-.94, .606]) {
        mesh(photos, new THREE.CylinderGeometry(.006, .006, .006, 12), brass, x, 2.61, -.009).rotation.x = Math.PI / 2;
    }
    const pin = (index: number, x: number, angle: number, offset: number) => {
        const { name, url, w, h } = photographs[index];
        const width = w - .034, height = h - .068;
        const g = group(photos, name, x, 2.615, -.007 + offset);
        g.rotation.z = angle;
        g.rotation.x = -.045;
        // Keep the brass clip on the rail when a print is picked up.
        const stock = group(g, 'Souvenir', 0, -h / 2, 0);
        box(stock, paperStock, 0, 0, 0, w, h, .004);
        const print = paper(Math.round(384 * width / height), 384, (ctx, map) => {
            const { width: u, height: v } = ctx.canvas;
            ctx.fillStyle = '#ddd1b4';
            ctx.fillRect(0, 0, u, v);
            if (typeof Image === 'undefined') return;
            stock.userData.original = new THREE.ImageLoader().load(url, (image) => {
                const crop = printCrop(index);
                ctx.drawImage(image, 0, image.height * crop.inset, image.width, image.height * crop.height, 0, 0, u, v);
                map.needsUpdate = true;
            });
        });
        mesh(stock, new THREE.PlaneGeometry(width, height), print, 0, .017, .0026);
        box(g, iron, 0, -.005, .005, .071, .04, .013, .003);
        box(g, brass, 0, .014, .008, .073, .009, .011);
        mesh(g, new THREE.TorusGeometry(.017, .0024, 5, 12), brass, 0, .028, .007);
    };
    pin(0, -.75, -.061, 0);
    pin(1, -.24, .034, .003);
    pin(2, .318, -.046, 0);
}

const spines = [
    ['#253c40','FORM AND FIELD'], ['#ab4629','THE POSTER'], ['#dbc9a0','NEW GRAPHIC DESIGN'],
    ['#243443','IN PRAISE OF SHADOWS'], ['#936d3f','The Natural Eye'], ['#ebd9b5','MUJI'],
    ['#536451','THE JAPANESE HOUSE'], ['#613426','PHOTOGRAPHS'], ['#29605d','A FIELD GUIDE'],
    ['#d4a14b','TYPE AND IMAGE'], ['#bba581','LIGHT IN ARCHITECTURE'], ['#29343c','FILM    35 MM'],
];

// Single atlas for all book covers, drawn top-to-bottom when wrapped onto a vertical spine.
function bookCloth() {
    return paper(768, 768, c => {
        spines.forEach(([color, title], i) => {
            const y = i * 64;
            c.fillStyle = color;
            c.fillRect(0, y, 768, 64);
            c.fillStyle = [2, 5, 9, 10].includes(i) ? '#383326' : '#e6d6af';
            c.font = (i % 2 ? '24px Georgia' : 'bold 24px Arial');
            c.fillText(title, 79, y + 41);
            c.fillRect(44, y + 6, 2, 52);
            c.fillRect(662, y + 6, 2, 52);
            c.fillRect(675, y + 6, 2, 52);
            c.font = 'bold 21px Georgia';
            c.fillText('Nº' + (i + 1), 695, y + 40);
            c.fillStyle = '#0003';
            c.fillRect(0, y, 768, 5);
            c.fillRect(0, y + 60, 768, 4);
            c.fillStyle = '#dfcaa7';
            c.fillRect(6, y + 4, 17, 56);
            c.fillStyle = '#89674555';
            for (let p = 8; p < 56; p += 3) c.fillRect(6, y + p, 17, 1);
        });
    });
}

function library(shelf: THREE.Group) {
    const cloth = bookCloth();
    const random = randomSequence();
    function volume(x: number, y: number, h: number, w: number, index: number, angle = 0) {
        const book = group(shelf, 'Volume', x, y, .067 + random() * .032);
        book.rotation.z = angle;
        const len = h * .69;
        const geo = new THREE.BoxGeometry(w, h, len + .008);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
            const u = uv.getX(i), v = uv.getY(i);
            // Front reads vertically. Top, bottom and back sample the page edges.
            if (i < 8) uv.setXY(i, .04 + .012 * u, 1 - (index + .13 + v * .72) / spines.length);
            else if (i < 16 || i >= 20) uv.setXY(i, .012 + .015 * v, 1 - (index + 1 - u) / spines.length);
            else uv.setXY(i, 1 - v, 1 - (index + .97 - .94 * u) / spines.length);
        }
        mesh(book, geo, cloth, 0, 0, 0);
    }
    function run(x: number, y: number, titles: number[]) {
        for (const title of titles) {
            const h = .247 + random() * .117, w = .032 + random() * .037;
            volume(x + w / 2, y + h / 2, h, w, title);
            x += w + .004;
        }
    }
    function stack(x: number, y: number, titles: number[]) {
        for (const title of titles) {
            const h = .312 + random() * .078, w = .036 + random() * .022;
            volume(x + random() * .027, y + w / 2, h, w, title, Math.PI / 2);
            y += w;
        }
    }
    run(.894, .89, [11, 4, 10, 2, 3, 4, 8, 4, 5]);
    stack(1.654, .89, [1, 11, 9, 5]);
    run(.894, 1.352, [2, 0, 6, 5, 1, 7, 11]);
    volume(1.372, 1.352 + .151, .302, .043, 3, .274);
    stack(2.355, 1.352, [1, 4, 6, 2]);
    run(2.747, 1.352, [0, 9, 5, 7, 6, 0]);
    run(1.572, 1.814, [4, 5, 0, 9, 2, 10]);
    run(2.071, 1.814, [11, 7, 9, 1, 4, 5]);
    stack(2.854, 1.814, [5, 6, 4, 7]);
    run(2.081, .89, [0, 3, 11, 5, 1, 8, 7, 4, 6, 2, 10, 0, 7, 3, 6]);
}

function rangefinder(parent: THREE.Group, iron: Surface, brass: Surface) {
    const camera = group(parent, 'Rangefinder', 1.205, 1.814, .076);
    camera.rotation.y = -.32;
    const silver = finish(0xbeb9a8, .31, .73), glass = finish(0x15373b, .16, .5);
    box(camera, iron, 0, .096, 0, .313, .192, .111, .016);
    box(camera, silver, 0, .174, 0, .317, .05, .116, .008);
    box(camera, silver, 0, .011, 0, .315, .02, .116, .006);
    box(camera, glass, .104, .174, .06, .054, .03, .006);
    box(camera, iron, -.091, .174, .06, .042, .026, .005);
    for (const x of [-.113, .11]) {
        mesh(camera, new THREE.CylinderGeometry(.031, .031, .023, 24), silver, x, .208, 0);
        mesh(camera, new THREE.CylinderGeometry(.033, .033, .007, 24), iron, x, .205, 0);
    }
    for (const [z, r, d, mat] of [
        [.06, .077, .026, silver], [.108, .068, .078, iron],
        [.127, .071, .008, brass], [.153, .071, .024, iron], [.165, .048, .004, silver],
        [.168, .043, .004, glass],
    ] as const) {
        mesh(camera, new THREE.CylinderGeometry(r, r, d, 32), mat, .016, .095, z).rotation.x = Math.PI / 2;
    }
    const graphite = finish(0x393936, .42, .45);
    for (const [r, z] of [[.06,.165],[.066,.165],[.035,.17],[.025,.171]]) {
        mesh(camera, new THREE.TorusGeometry(r,.0014,5,48),graphite,.016,.095,z);
    }
    for (let i=0; i<64; i++) {
        const a = i*Math.PI/32;
        box(camera,graphite,.016+Math.sin(a)*.069,.095+Math.cos(a)*.069,.109,
            .002,.002,.025).rotation.z = -a;
    }
    const lettering = paper(512,512,(c) => {
        c.clearRect(0,0,512,512);
        c.translate(256,256);
        c.font = 'bold 24px Helvetica';
        c.fillStyle = '#f2ead6';
        const text = '35 mm    1 : 2    ASPH.     •     Ø 49     ';
        for (const glyph of text) {
            c.fillText(glyph,-7,-188);
            c.rotate(Math.PI*2/text.length);
        }
    });
    lettering.transparent = true;
    mesh(camera,new THREE.PlaneGeometry(.141,.141),lettering,.016,.095,.166).castShadow=false;
    const optics = finish(0x244653,.105,.57);
    mesh(camera,new THREE.SphereGeometry(.033,32,16),optics,.016,.095,.17).scale.z=.18;
    mesh(camera,new THREE.CircleGeometry(.012,32),iron,.016,.095,.176);
    mesh(camera,new THREE.CircleGeometry(.004,16),silver,.002,.11,.176);
    mesh(camera,new THREE.CircleGeometry(.009,20),finish(0xb3321a,.41),-.104,.124,.056);
    for (const x of [-.133,.13]) {
        mesh(camera,new THREE.CircleGeometry(.003,12),iron,x,.013,.059);
        box(camera,brass,x,.013,.06,.004,.0006,.001);
    }
    box(camera,iron,.013,.203,0,.054,.01,.044);
    box(camera,brass,-.117,.222,0,.022,.005,.019);

}

function foliage(shelf: THREE.Group, pot: Surface, soil: Surface) {
    const plant = group(shelf, 'TrailingPothos', 1.536, 2.276, .08);
    pottery(plant, pot, 0, 0, 0, [[0,0],[.095,0],[.126,.172],[.131,.174],[.131,.189],[.116,.189],[.113,.16]]);
    mesh(plant, new THREE.CylinderGeometry(.116, .116, .012, 32), soil, 0, .163, 0);
    const leaves = [0x345338, 0x566b3d, 0x788048, 0x405a35].map(v => {
        const mat = finish(v, .61).clone();
        mat.side = THREE.DoubleSide;
        return mat;
    });
    const rnd = randomSequence();
    const leaf = new THREE.Shape();
    leaf.moveTo(0, 0);
    leaf.bezierCurveTo(-.058, -.022, -.066, .023, 0, .139);
    leaf.bezierCurveTo(.066, .023, .058, -.022, 0, 0);
    const shape = new THREE.ShapeGeometry(leaf, 6);
    const pos = shape.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        pos.setZ(i, .5 * Math.abs(pos.getX(i)) - 3.5 * pos.getY(i) ** 2);
    }
    shape.computeVertexNormals();
    for (let j = 0; j < 12; j++) {
        const hanging = j < 4;
        const x = (j % 2 ? 1 : -1) * (.186 + .142 * rnd());
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(0,.162,0),
            new THREE.Vector3(x * .31, .255 + rnd() * .134, .03),
            new THREE.Vector3(x * .68, .289 + rnd() * .06, hanging ? .21 : -.041),
            new THREE.Vector3(x, hanging ? -.08 : .216 + rnd() * .175, hanging ? .248 : -.083),
            new THREE.Vector3(x + .092 * (rnd() - .5), hanging ? -.16 - rnd() * .47 : .237, hanging ? .243 : -.072),
        ]);
        mesh(plant, new THREE.TubeGeometry(curve, 15, .0024, 4), leaves[0], 0, 0, 0);
        for (let i = 0; i < 9; i++) {
            const t = .16 + .84 * i / 8;
            const pt = curve.getPointAt(t);
            const petal = mesh(plant, shape, leaves[Math.floor(rnd() * 4)], pt.x, pt.y, pt.z);
            const offset = i % 2 ? 1 : -1;
            petal.rotation.set(.55 + rnd(), (rnd() - .5) * 1.9,
                (hanging && pt.y < .18 ? 2.54 : .91) * offset + rnd() * .41);
            petal.scale.setScalar(.57 + rnd() * .65);
        }
    }
}

function shelves(parent: THREE.Group, iron: Surface, brass: Surface) {
    const g = group(parent, 'TeakCabinet', 0, 0, -6.24);
    const grain = wood(0x925734, 'x'), stile = wood(0x774123, 'y'), inset = wood(0x4a2c1c, 'y');
    const glaze = finish(0xb85f3a, .4), bisque = plaster(0xdac7a4);
    box(g, inset, 2.03, 1.155, -.184, 2.36, 2.244, .048);
    for (const x of [.867, 2.03, 3.193]) {
        box(g, stile, x, 1.14, 0, .042, 2.266, .416, .003);
    }
    for (const y of [.101, .89, 1.352, 1.814, 2.276]) {
        box(g, grain, 2.03, y - .02, .004, 2.386, .04, .436, .003);
    }
    for (const x of [1.162, 1.732, 2.328, 2.898]) {
        box(g, stile, x, .473, .197, .557, .727, .044, .004);
        box(g, brass, x + (x < 2 ? .181 : -.18), .686, .24, .109, .012, .049, .004);
    }
    library(g);
    rangefinder(g, iron, brass);
    pottery(g, bisque, 1.741, 1.352, .064, [[0,0],[.084,0],[.117,.097],[.114,.148],[.084,.216],[.041,.253],
        [.041,.329],[.034,.329],[.034,.264],[.052,.242],[.069,.12],[0,.034]]);
    pottery(g, glaze, 2.67, 2.276, .024, [[0,0],[.112,0],[.181,.128],[.187,.175],[.143,.28],
        [.071,.338],[.079,.372],[.069,.372],[.067,.347],[.132,.274],[0,.04]]);
    foliage(g, bisque, iron);
}

export function createCollection(): THREE.Group {
    const art = new THREE.Group();
    art.name = 'PrintsAndLibrary';
    const iron = finish(0x202322, .55, .29), brass = finish(0xbe8f50, .37, .71);
    wall(art, iron, brass);
    shelves(art, iron, brass);
    return art;
}
