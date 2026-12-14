import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { paperBack } from './paper';
import { aperture, frameTrim, photographs, printCrop } from './photographs';
import { wood } from './materials';

function add(parent: T.Group, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
}
const canvasTex = (c: HTMLCanvasElement | HTMLImageElement) => {
    const t = new T.Texture(c);
    t.needsUpdate = true;
    t.anisotropy = 8;
    t.encoding = T.sRGBEncoding;
    return t;
};
const finePaper = () => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d'),
        im = ctx.createImageData(256, 256);
    let seed = 729;
    for (let i = 0; i < im.data.length; i += 4) {
        seed = Math.imul(seed,16807) >>> 0;
        const n = 244 + 11*seed/4294967296;
        im.data.set([n, n - 3, n - 12, 255], i);
    }
    ctx.putImageData(im, 0, 0);
    return canvasTex(c);
};
let stock: T.Texture;
export function keepsake(i: number, part: T.Object3D) {
    stock ??= finePaper();
    const item = photographs[i];

    const g = new T.Group(),
        framed = i === 3;
    const w = item.w,
        h = item.h,
        d = framed ? 0.023 : 0.004;
    // The room already decoded the original. Reuse its pixels even if the
    // pinned version uses a small canvas for the distant shot.
    const image = part.userData.original ? canvasTex(part.userData.original) : new T.TextureLoader().load(item.url);
    const crop = printCrop(i);
    image.repeat.y = crop.height;
    image.offset.y = crop.inset;
    image.encoding = T.sRGBEncoding;
    image.anisotropy = 8;
    const rim = framed ? 0.019 : 0.0;
    const bw = w - 2 * rim,
        bh = h - 2 * rim;
    const px = (innerWidth <= 768 ? 1024 : 1440) / Math.max(bw, bh);
    const back = canvasTex(paperBack(i, Math.round(px * bw), Math.round(px * bh)));
    const lit = (map: T.Texture, shine = false) =>
        new T.MeshPhongMaterial({ map, specular: shine ? 0x1d1a15 : 0x070606, shininess: shine ? 62 : 17 });
    const paper = lit(stock),
        rear = lit(back),
        face = lit(image, true);
    paper.bumpMap = rear.bumpMap = stock;
    paper.bumpScale = rear.bumpScale = .00017;
    const edge = new T.MeshPhongMaterial({ color: 0xe5d7b7, specular: 0x060606, shininess: 12 });
    const gold = new T.MeshPhongMaterial({ color: 0xc89f5a, shininess: 42, specular: 0xc8964e });
    function plane(a: number, b: number, y: number, z: number, m: T.Material, invert = false) {
        let geo = new T.PlaneGeometry(a, b, framed ? 1 : 28, framed ? 1 : 14);
        if (invert) geo.rotateY(Math.PI);
        return add(g, geo, m, 0, y, z);
    }
    const pieces: T.Mesh<T.BufferGeometry, T.Material>[] = [];
    if (framed) {
        const walnut = new T.MeshPhongMaterial({
            color: 0x612e17,
            map: wood(0x73432a).map,
            bumpMap: wood(0x73432a).map,
            bumpScale: .0003,
            specular: 0x191008,
            shininess: 35,
        });
        add(g, new RoundedBoxGeometry(w, h, d, 2, .005), walnut, 0, 0, 0);
        frameTrim((material, size, x, y, z) => {
            add(g, new RoundedBoxGeometry(...size, 1, .001), material === 'brass' ? gold : paper, x, y, z);
        });
        plane(aperture.w, aperture.h, aperture.y, aperture.z, face);
        plane(bw, bh, 0, -d / 2 - 0.0005, rear, true);
        for (let sign of [-1, 1])
            for (let yy of [-0.106, 0.106]) {
                const clip = add(
                    g,
                    new RoundedBoxGeometry(0.023, 0.007, 0.0021, 2, 0.001),
                    gold,
                    sign * (w / 2 - 0.017),
                    yy,
                    -0.0135,
                );
                clip.rotation.z = sign * 0.073;
                add(
                    g,
                    new T.CylinderGeometry(0.002, 0.002, 0.001, 16),
                    edge,
                    sign * (w / 2 - 0.011),
                    yy,
                    -0.0149,
                ).rotation.x = Math.PI / 2;
            }
    } else {
        pieces.push(add(g, new T.BoxGeometry(w, h, d, 28, 14, 1), edge, 0, 0, 0));
        pieces.push(plane(w, h, 0, d / 2 + 0.00008, paper));
        pieces.push(plane(w - 0.034, h - 0.068, 0.017, d / 2 + 0.0006, face));
        pieces.push(plane(w, h, 0, -d / 2 - 0.00008, rear, true));
        const c = document.createElement('canvas');
        c.width = 1200;
        c.height = 146;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#3c3934';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'italic 66px "Snell Roundhand","Apple Chancery",Georgia,serif';
        ctx.fillText('caption' in item ? item.caption : item.place, 600, 78);
        const ink = lit(canvasTex(c));
        ink.transparent = true;
        ink.depthWrite = false;
        const sw = Math.min(0.26, w * 0.76);
        pieces.push(plane(sw, sw * 0.122, -h / 2 + 0.025, d / 2 + 0.00025, ink));
    }
    const planes = pieces.map((m) => ({ m, pos: new Float32Array(m.geometry.attributes.position.array) }));
    let prev = -1;
    function bow(k: number) {
        if (!planes.length || Math.abs(k - prev) < 0.003) return;
        prev = k;
        for (const { m, pos } of planes) {
            const attr = m.geometry.attributes.position;
            for (let n = 0; n < attr.count; n++) {
                const x = (pos[3 * n] * 2) / w,
                    y = ((pos[3 * n + 1] + m.position.y) * 2) / h;
                const lift = 0.0047 * x * x + 0.0035 * x * y + 0.0028 * y * y;
                attr.setZ(n, pos[3 * n + 2] + k * lift);
            }
            attr.needsUpdate = true;
            m.geometry.computeVertexNormals();
        }
    }
    return { g, bow, w, h };
}
