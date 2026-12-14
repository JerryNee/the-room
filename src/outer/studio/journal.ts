import * as T from 'three';
import { projects } from '../../config/projects';
import type { createStudio } from './studio';

// A torn fibre at the edges, faint ruling and one pen sketch. Each side
// of the spread is drawn once and travels with its physical surface.
function pageTexture(inside: boolean) {
    const page = document.createElement('canvas');
    page.width = 900;
    page.height = 1060;
    const c = page.getContext('2d')!;
    const sheet = c.createLinearGradient(inside ? 900 : 0, 0, inside ? 0 : 900, 0);
    sheet.addColorStop(0, '#997751');
    sheet.addColorStop(0.025, '#d9c099');
    sheet.addColorStop(0.095, '#fff7e2');
    sheet.addColorStop(0.24, '#f6ecd5');
    sheet.addColorStop(0.62, '#fff9e7');
    sheet.addColorStop(0.98, '#f6eddb');
    sheet.addColorStop(1, '#dfceb0');
    c.fillStyle = sheet;
    c.fillRect(0, 0, 900, 1060);
    // Fibres sit under the ink. The short stitches run parallel to the fold.
    let seed = inside ? 317 : 541;
    const random = () => (seed=Math.imul(seed,16807)>>>0)/4294967296;
    for(let i=0;i<8200;i++){
        const x=random()*900,y=random()*1060;
        c.strokeStyle = i%2 ? '#94754224' : '#ffffffa0';
        c.lineWidth = .4+random()*.6;
        c.beginPath();
        c.moveTo(x,y);
        c.lineTo(x+random()*7-2,y+random()*4-2);
        c.stroke();
    }
    c.lineCap = c.lineJoin = 'round';
    if (inside) {
        for(let y=66; y<990; y+=84) {
            c.fillStyle='#947043';
            c.beginPath();
            c.ellipse(880,y,3,5,0,0,Math.PI*2);
            c.fill();
            penThread(880,y);
        }
    }
    function penThread(x:number,y:number) {
        c.strokeStyle='#e4c292';
        c.lineWidth=4;
        c.beginPath();
        c.moveTo(x,y);
        c.quadraticCurveTo(x-2,y+22,x,y+54);
        c.stroke();
    }
    c.lineWidth = 1.1;
    c.strokeStyle = '#376f792e';
    for (let y = 58; y < 1030; y += 52) {
        c.beginPath();
        c.moveTo(16, y);
        c.lineTo(884, y);
        c.stroke();
    }
    const pen = (path: string, width = 4, color = '#233c42') => {
        c.lineWidth = width;
        c.strokeStyle = color;
        c.stroke(new Path2D(path));
    };
    const hand = '"Bradley Hand","Segoe Print","Comic Sans MS",cursive';
    c.translate(0, 16);
    c.rotate(-0.019);
    if (inside) {
        // An observational drawing of a head-mounted display on the flyleaf.
        c.translate(-34, 8);
        c.fillStyle = '#1f4248';
        c.font = '78px ' + hand;
        c.fillText('Mixed reality', 108, 169, 650);
        pen('M105 196 Q362 177 581 188', 4, '#b54a29');
        pen(
            'M228 480 C218 259 710 214 740 464 L753 520 Q743 589 684 623 M250 479 C249 332 656 255 711 468 L715 522 M277 477 C281 359 662 291 700 481',
            5,
        );
        pen(
            'M257 428 Q257 335 493 297 M369 365 Q621 265 710 435 M689 456 L693 510 M639 501 L706 477 M589 529 L731 508 M609 557 L744 531 M614 620 L686 614',
            3,
            '#475453c0',
        );
        const visor =
            'M126 508 Q160 444 321 450 Q535 451 595 508 Q655 564 607 687 Q587 743 490 740 C399 739 403 670 351 668 C294 665 317 734 221 717 Q116 697 112 583 Q111 544 126 508 Z';
        c.fillStyle = '#31546329';
        c.fill(new Path2D(visor));
        pen(visor, 7);
        pen(
            'M174 466 Q287 391 553 447 Q701 483 663 611 Q661 681 592 718 M134 610 C112 463 251 456 498 498 Q643 523 591 673 M154 665 Q224 731 281 672 Q352 597 417 685 Q483 753 567 708',
            3,
        );
        for (let x = 170; x < 380; x += 16) pen('M' + x + ' 525 l-31 45', 2, '#263b435c');
        for (let x = 495; x < 566; x += 12) pen('M' + x + ' 644 l-30 51', 2, '#263b4394');
        for (let i = 0; i < 5; i++)
            pen('M' + (132 + i * 42) + ' ' + (781 + i * 11) + ' q170 -18 455 9', 3, '#283c3d4a');
        pen(
            'M670 725 Q714 768 734 846 M651 733 Q756 708 795 770 M672 749 L706 725 M681 769 L733 732',
            3,
            '#8b5148',
        );
        c.font = '46px ' + hand;
        c.fillText('VR', 660, 930);
    } else {
        c.fillStyle = '#1f4248';
        c.font = '95px ' + hand;
        c.fillText('Projects', 94, 160);
        pen('M90 192 Q268 171 454 189 M111 199 Q263 185 407 195', 4, '#b54a29');
        projects.slice(0, 3).forEach((project, i) => {
            const y = [323, 628, 866][i];
            c.font = '52px ' + hand;
            c.fillStyle = '#b24b30';
            c.fillText(String(i + 1) + '.', 78, y);
            c.font = '65px ' + hand;
            c.fillStyle = '#1d3339';
            const lines =
                project.name.length > 23
                    ? [project.name.split(' ').slice(0, 2).join(' '), project.name.split(' ').slice(2).join(' ')]
                    : [project.name];
            lines.forEach((line, j) => c.fillText(line, 157, y + 75 * j, 682));
            c.fillStyle = '#495e61';
            c.font = 'italic 42px Georgia,serif';
            c.fillText(project.platform, 160, y + 75 * lines.length, 650);
        });
    }
    const map = new T.CanvasTexture(page);
    map.encoding = T.sRGBEncoding;
    map.anisotropy = 8;
    return map;
}

export function createJournal(studio: ReturnType<typeof createStudio>) {
    const notes = studio.root.getObjectByName('PocketJournal')!;
    const pencil = notes.getObjectByName('Graphite')!;
    const band = notes.getObjectByName('JournalBand')!;
    const end = notes.getObjectByName('JournalReturn')!;
    const hinge = new T.Group();
    hinge.position.set(-0.1355, 0.033, 0);
    notes.add(hinge);
    const lid = notes.getObjectByName('JournalCover') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
    hinge.attach(lid);
    hinge.attach(notes.getObjectByName('JournalBadge')!);
    // The pencil and elastic already cast contact shadows in the baked
    // receiver on the closed lid. Fade these as they move, then let the
    // refreshed light map cast from their new positions on the desk.
    pencil.traverse(o => { o.castShadow = false; });
    band.castShadow = end.castShadow = false;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const { lerp, smootherstep } = T.MathUtils;
    const pages: T.MeshBasicMaterial[] = [];
    const sheets: T.Mesh[] = [];
    function page(inside: boolean) {
        const material = new T.MeshBasicMaterial({ map: pageTexture(inside), toneMapped: false });
        pages.push(material);
        // The bound edge rises as the cover opens. A planar rest shape
        // fits under the cover without poking through during the hinge turn.
        const geo = new T.PlaneGeometry(.266,.309,36,6);
        const curled = geo.attributes.position.clone();
        for(let i=0;i<curled.count;i++){
            const t = inside ? 1-geo.attributes.uv.getX(i) : geo.attributes.uv.getX(i);
            const arch = t*11*Math.exp(1-t*11);
            curled.setZ(i, .005*arch + .0007*Math.sin(t*Math.PI));
        }
        geo.morphAttributes.position = [curled];
        const mesh = new T.Mesh(geo,material);
        sheets.push(mesh);
        mesh.rotation.x = -Math.PI / 2;
        if (inside) {
            mesh.rotateOnWorldAxis(new T.Vector3(0, 0, 1), Math.PI);
            mesh.position.set(0.137, -0.00232, 0);
            hinge.add(mesh);
        } else {
            mesh.position.set(0.003, 0.03168, 0);
            notes.add(mesh);
        }
    }
    const start = pencil.position.clone(),
        rest = new T.Vector3(0.265, -0.045, 0.005);
    let open = false,
        amount = 0,
        last = 0;
    function setOpen(next: boolean) {
        if (next === open) return;
        if (next && !pages.length) {
            page(false);
            page(true);
        }
        open = next;
        last = performance.now();
    }
    function update(time: number) {
        if (!open && amount === 0) return false;
        const dusk = studio.glass.material.uniforms.evening.value;
        for (const p of pages) p.color.setRGB(1 - 0.25 * dusk, 1 - 0.39 * dusk, 1 - 0.49 * dusk);
        if (open && amount === 1) return false;
        const dt = T.MathUtils.clamp(time - last, 0, 80);
        last = time;
        amount = motion.matches
            ? Number(open)
            : T.MathUtils.clamp(amount + dt * (open ? 1 / 1040 : -1 / 785), 0, 1);
        for (const sheet of sheets) {
            sheet.visible = amount > .397;
            sheet.morphTargetInfluences![0] = smootherstep(amount,.48,1);
        }
        const shift = smootherstep(amount, 0, 0.4);
        lid.material.aoMapIntensity = 1 - smootherstep(amount, 0, .14);
        pencil.traverse(o => { o.castShadow = shift === 1; });
        pencil.position.lerpVectors(start, rest, shift);
        pencil.position.y += 0.072 * Math.sin(shift * Math.PI);
        pencil.rotation.y = lerp(0.88, Math.PI / 2, shift);
        const slide = smootherstep(amount, 0.16, 0.395),
            relax = smootherstep(amount, 0.38, 0.56);
        band.position.x = end.position.x = 0.104 + 0.049 * slide - 0.011 * relax;
        band.position.y = 0.036 + 0.009 * Math.sin(slide * Math.PI) - 0.032 * relax;
        end.scale.y = band.position.y / 0.036;
        end.position.y = 0.0175 * end.scale.y;
        hinge.rotation.z = (Math.PI - 0.085) * smootherstep(amount, 0.397, 1);
        return true;
    }
    return { setOpen, update };
}
