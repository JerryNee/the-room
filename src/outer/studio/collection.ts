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
    return mesh(parent, new THREE.LatheGeometry(section, 48), material, x, y, z);
}

function randomSequence() {
    let state = 12483;
    return () => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}

function paper(width: number, height: number, paint: (ctx: CanvasRenderingContext2D, tex: THREE.CanvasTexture) => void) {
    if (typeof document === 'undefined') return finish(0xe6dfc8).clone();
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d');
    if (!c?.getImageData) return finish(0xe6dfc8).clone();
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
    const oak = wood(0x553726), upright = wood(0x553726, 'y');
    box(frame, oak, 0, 0, -.013, 1.126, 1.486, .053);
    mesh(frame, new THREE.PlaneGeometry(1.08, 1.44), fuji(), 0, 0, .014);
    for (const sign of [-1, 1]) {
        box(frame, upright, sign * .552, 0, .022, .024, 1.486, .024, .0025);
        box(frame, oak, 0, sign * .732, .022, 1.08, .024, .024, .0025);
        box(frame, brass, sign * .539, 0, .022, .003, 1.44, .003);
        box(frame, brass, 0, sign * .719, .022, 1.074, .003, .003);
    }

    const photos = group(parent, 'TravelPrints', 0, 0, -6.44);
    const paperStock = finish(0xeee6d5, .69);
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
        box(stock, paperStock, 0, 0, 0, w, h, .004, .0012);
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
        print.roughness = .48;
        mesh(stock, new THREE.PlaneGeometry(width, height), print, 0, .017, .0026);
        box(g, iron, 0, -.005, .005, .071, .04, .013, .003);
        box(g, brass, 0, .014, .008, .073, .009, .011, .002);
        for (const side of [-1,1]) {
            mesh(g, new THREE.CylinderGeometry(.003,.003,.025,10), brass,
                side*.021, -.021, .012).rotation.z = Math.PI / 2;
        }
        mesh(g, new THREE.TorusGeometry(.017, .0024, 6, 20), brass, 0, .028, .007);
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
        const random = randomSequence();
        spines.forEach(([color, title], i) => {
            const y = i * 64;
            c.fillStyle = color;
            c.fillRect(0, y, 768, 64);
            // Reserve the first quarter of the tile for the boards and pages.
            // The title and rules occupy only the curved binding.
            for (let x = 0; x < 768; x += 2) {
                c.fillStyle = random() < .5 ? '#f7edce11' : '#20190719';
                c.fillRect(x, y, 1, 64);
            }
            for (let j = 0; j < 64; j += 2) {
                c.fillStyle = random() < .5 ? '#f7edce13' : '#20190716';
                c.fillRect(0, y + j, 768, 1);
            }
            c.fillStyle = '#dfcaa7';
            c.fillRect(0, y, 76, 64);
            for (let p = 0; p < 64; p += 2) {
                c.fillStyle = random() < .5 ? '#82644555' : '#fff3d199';
                c.fillRect(0, y + p, 76, 1);
            }
            c.fillStyle = '#0002';
            c.fillRect(180, y, 588, 6);
            c.fillRect(180, y + 58, 588, 6);
            c.fillStyle = [2, 5, 9, 10].includes(i) ? '#383326' : '#e6d6af';
            c.font = (i % 2 ? '22px Georgia' : 'bold 22px Arial');
            c.fillText(title, 240, y + 40);
            c.fillRect(214, y + 6, 2, 52);
            c.fillRect(662, y + 6, 2, 52);
            c.fillRect(675, y + 6, 2, 52);
            c.font = 'bold 21px Georgia';
            c.fillText('Nº' + (i + 1), 695, y + 40);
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
        // Case binding. The blocks sit just inside the boards and expose a
        // thin lip on three sides. All pieces still batch into the same atlas.
        const row = (u: number) => 1 - (index + .95 - .9 * u) / spines.length;
        for (const side of [-1,0,1]) {
            const geo = side ? new THREE.BoxGeometry(.003,h,len) :
                new THREE.BoxGeometry(w-.006,h-.008,len-.005);
            const uv = geo.attributes.uv;
            for (let i = 0; i < uv.count; i++) {
                const u = uv.getX(i), v = uv.getY(i);
                uv.setXY(i, side ? .12 + .09 * v : .01 + .075 * v, row(u));
            }
            mesh(book,geo,cloth,side*(w-.003)/2,0,side ? 0 : .0025);
        }
        const binding = new THREE.PlaneGeometry(w,h,8,3);
        const {position,uv} = binding.attributes;
        for (let i=0; i<position.count; i++) {
            const u=uv.getX(i), v=uv.getY(i);
            const end = v === 0 || v === 1;
            position.setY(i, (v>.5 ? 1 : -1)*(h/2-(end ? 0 : .001)));
            position.setZ(i, end ? 0 : .0055*Math.sqrt(1-(2*u-1)**2));
            uv.setXY(i,(v>.5 ? .25 : .985) + (end ? 0 : v>.5 ? .009 : -.009),row(u));
        }
        binding.computeVertexNormals();
        mesh(book,binding,cloth,0,0,len/2+.0001);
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
    // A pebble-grain wrap stops at the lips of the two machined plates.
    const leather = paper(256,128,c => {
        const rand=randomSequence();
        c.fillStyle='#30302c';
        c.fillRect(0,0,256,128);
        for (let i=0;i<3600;i++) {
            c.fillStyle=rand()>.5 ? '#171918ac' : '#58554d9c';
            c.beginPath();
            c.ellipse(rand()*256,rand()*128,1+rand()*1.8,.8+rand(),rand()*tau,0,tau);
            c.fill();
        }
    });
    leather.bumpMap=leather.map;
    leather.bumpScale=.00088;
    leather.roughness=.59;
    box(camera, leather, 0, .096, 0, .313, .192, .111, .016);
    box(camera, silver, 0, .174, 0, .317, .05, .116, .008);
    box(camera, silver, 0, .011, 0, .315, .02, .116, .006);
    const graphite = finish(0x43433f, .42, .45);
    for(const [x,w] of [[.104,.054],[-.091,.042]]) {
        box(camera,graphite,x,.174,.059,w+.009,.037,.006,.0025);
        box(camera,glass,x,.174,.062,w,.029,.003,.001);
        box(camera,finish(0x619196,.19,.43),x-w*.3,.18,.064,w*.13,.013,.001);
    }
    for(const x of [-.155,.155]) {
        box(camera,silver,x,.129,0,.012,.022,.012,.004);
        mesh(camera,new THREE.TorusGeometry(.012,.0026,6,16),silver,
            x*1.073,.121,0).rotation.x=.47;
    }
    for (const x of [-.113, .11]) {
        mesh(camera, new THREE.CylinderGeometry(.031, .031, .023, 24), silver, x, .208, 0);
        mesh(camera, new THREE.CylinderGeometry(.033, .033, .007, 24), iron, x, .205, 0);
        for(let i=0;i<32;i++) {
            const a=i*tau/32;
            box(camera,graphite,x+.031*Math.sin(a),.214,.031*Math.cos(a),
                .0016,.009,.0016).rotation.y=a;
        }
    }
    for (const [z, r, d, mat] of [
        [.06, .077, .026, silver], [.108, .068, .078, iron],
        [.127, .071, .008, brass], [.153, .071, .024, iron], [.165, .048, .004, silver],
        [.168, .043, .004, glass],
    ] as const) {
        mesh(camera, new THREE.CylinderGeometry(r, r, d, 32), mat, .016, .095, z).rotation.x = Math.PI / 2;
    }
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
    // The iris and internal barrel sit under a convex, reflective front element.
    const optics = paper(256,256,c => {
        const gradient=c.createRadialGradient(137,145,29,128,128,128);
        for(const [p,v] of [[0,'#101c25'],[.28,'#254959'],[.63,'#133139'],
            [.82,'#28535c'],[.87,'#17303f'],[1,'#080d19']] as const) gradient.addColorStop(p,v);
        c.fillStyle=gradient;
        c.fillRect(0,0,256,256);
        c.translate(128,128);
        c.fillStyle='#030509';
        c.beginPath();
        for(let i=0;i<9;i++) c.lineTo(Math.cos(i*tau/9)*42,Math.sin(i*tau/9)*42);
        c.closePath();
        c.fill();
        c.rotate(-.32);
        c.fillStyle='#a2e3f5a6';
        for(let i=0;i<3;i++) c.fillRect(-58+i*18,-91,14,31-i*3);
        c.fillStyle='#d4a4e7a3';
        c.beginPath();
        c.arc(41,61,9,0,tau);
        c.fill();
    });
    optics.roughness=.102;
    optics.metalness=.35;
    optics.envMapIntensity=.67;
    const lens = new THREE.SphereGeometry(.033,36,9,0,tau,0,Math.PI/2).rotateX(Math.PI/2);
    const {position,uv}=lens.attributes;
    for(let i=0;i<uv.count;i++) uv.setXY(i,.5+position.getX(i)/.066,.5+position.getY(i)/.066);
    mesh(camera,lens,optics,.016,.095,.1702).scale.z=.2;
    mesh(camera,new THREE.TorusGeometry(.0093,.001,5,24),silver,-.104,.124,.056);
    mesh(camera,new THREE.CircleGeometry(.009,20),finish(0xb3321a,.41),-.104,.124,.056);
    mesh(camera,new THREE.CylinderGeometry(.012,.012,.006,20),silver,-.094,.058,.057).rotation.x=Math.PI/2;
    box(camera,graphite,-.104,.069,.061,.009,.038,.006,.002).rotation.z=.72;
    for (const x of [-.133,.13]) {
        mesh(camera,new THREE.CircleGeometry(.003,12),iron,x,.013,.059);
        box(camera,brass,x,.013,.06,.004,.0006,.001);
    }
    box(camera,iron,.013,.203,0,.054,.01,.044);
    box(camera,brass,-.117,.222,0,.022,.005,.019);

}

function foliage(shelf: THREE.Group, pot: Surface, soil: Surface) {
    const plant = group(shelf, 'TrailingPothos', 1.536, 2.276, .08);
    pottery(plant, pot, 0, 0, 0, [[0,0],[.086,0],[.088,.008],[.095,.012],
        [.124,.157],[.125,.169],[.13,.172],[.132,.175],[.132,.185],[.13,.189],
        [.119,.189],[.116,.186],[.113,.16]]);
    mesh(plant, new THREE.CylinderGeometry(.116, .116, .012, 32), soil, 0, .163, 0);
    const veins = paper(128,256,c => {
        const pigment = c.createLinearGradient(0,0,128,0);
        pigment.addColorStop(0,'#eceadd');
        pigment.addColorStop(.45,'#c4d5ce');
        pigment.addColorStop(.53,'#efebc1');
        pigment.addColorStop(1,'#c9dac5');
        c.fillStyle=pigment;
        c.fillRect(0,0,128,256);
        c.strokeStyle='#fffcad94';
        for(let i=0;i<9;i++) {
            const y=252-i*28;
            c.beginPath();
            c.moveTo(0,y-46);
            c.quadraticCurveTo(24,y-19,64,y);
            c.quadraticCurveTo(96,y-14,128,y-51);
            c.stroke();
        }
        c.fillStyle='#fffab6';
        c.fillRect(63,0,2,256);
    });
    const leaves = [0x577846, 0x789644, 0xa2a851, 0x58854f].map(v => {
        const mat = finish(v, .46).clone();
        mat.map=veins.map;
        mat.side = THREE.DoubleSide;
        return mat;
    });
    const rnd = randomSequence();
    // A strip down each side of the raised midrib lets the leaf roll
    // asymmetrically and fold into a taper without a flat triangular tip.
    const shape = new THREE.PlaneGeometry(1,1,6,9);
    const {position,uv} = shape.attributes;
    for (let i = 0; i < position.count; i++) {
        const side=uv.getX(i)*2-1, t=uv.getY(i);
        const width=.0006+.086*Math.pow(t,.32)*Math.pow(1-t,.88);
        const x=side*width;
        const y=.144*t-.42*Math.abs(x)*(1-t);
        const z=.32*Math.abs(x)-.034*t*t+.12*x*Math.sin(5*t);
        position.setXYZ(i,x,y,z);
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
        mesh(plant, new THREE.TubeGeometry(curve, 15, .0024, 4), finish(0x657139,.6), 0, 0, 0);
        for (let i = 0; i < 9; i++) {
            const t = .16 + .84 * i / 8;
            const pt = curve.getPointAt(t);
            const petal = mesh(plant, shape, leaves[Math.floor(rnd() * 4)], pt.x, pt.y, pt.z);
            const offset = i % 2 ? 1 : -1;
            petal.rotation.set(.25 + rnd()*.97, (rnd() - .5) * 1.9,
                (hanging && pt.y < .18 ? 2.54 : .91) * offset + rnd() * .41);
            petal.scale.setScalar(.57 + rnd() * .65);
        }
    }
}

function shelves(parent: THREE.Group, iron: Surface, brass: Surface) {
    const g = group(parent, 'TeakCabinet', 0, 0, -6.24);
    const grain = wood(0x925734, 'x'), stile = wood(0x774123, 'y'), inset = wood(0x4a2c1c, 'y');
    const glaze = finish(0xc06943, .24), ivory = finish(0xe7d4b3,.27);
    const bisque = plaster(0xdac7a4);
    box(g, inset, 2.03, 1.155, -.184, 2.36, 2.244, .048);
    for (const x of [.867, 2.03, 3.193]) {
        box(g, stile, x, 1.14, 0, .042, 2.266, .416, .003);
    }
    for (const y of [.101, .89, 1.352, 1.814, 2.276]) {
        box(g, grain, 2.03, y - .02, .004, 2.386, .04, .436, .003);
        // A narrow rolled nosing and a recessed shadow line across the teak.
        box(g, grain, 2.03, y - .029, .2225, 2.387, .012, .006, .0028);
        box(g, inset, 2.03, y - .020, .2222, 2.382, .0025, .001);
    }
    for (const x of [1.162, 1.732, 2.328, 2.898]) {
        box(g, stile, x, .473, .197, .557, .727, .044, .004);
        box(g, brass, x + (x < 2 ? .181 : -.18), .686, .24, .109, .012, .049, .004);
    }
    library(g);
    rangefinder(g, iron, brass);
    // Exposed clay foot, thrown shoulder and rolled lip. Keep the inner
    // neck open so the rim casts into the bottle under the side light.
    pottery(g, bisque, 1.741, 1.352, .064, [[0,0],[.074,0],[.076,.002],[.076,.009],[.08,.012]]);
    pottery(g, ivory, 1.741, 1.352, .064, [[.08,.012],[.086,.015],[.096,.028],[.109,.057],
        [.116,.089],[.118,.113],[.114,.148],[.105,.177],[.092,.201],[.074,.222],
        [.054,.239],[.045,.249],[.041,.26],[.04,.309],[.043,.319],[.043,.325],
        [.041,.329],[.035,.329],[.033,.326],[.033,.265],[.039,.241],[.073,.187],[.096,.125],[.07,.024],[0,.022]]);
    pottery(g, glaze, 2.67, 2.276, .024, [[0,0],[.104,0],[.109,.012],[.14,.041],[.169,.083],
        [.181,.128],[.184,.168],[.18,.203],[.168,.239],[.143,.28],[.093,.313],[.075,.327],
        [.071,.338],[.077,.359],[.079,.369],[.076,.372],[.069,.372],[.064,.347],[.132,.274],[0,.04]]);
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
