import * as T from 'three';
import { type CafePlayer, tracks } from '../../shared/cafe';
import type { createStudio } from './studio';

export type RadioPart = 'volume' | 'tune' | 'body';

// The glass, scale, pilot and knurled controls all travel with the cabinet.
export function createRadio(studio: ReturnType<typeof createStudio>, player: CafePlayer) {
    const root = studio.root.getObjectByName('Radio');
    const clamp = T.MathUtils.clamp;
    const axis = new T.Vector3(0, 0, 1);
    const tilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI * 0.5);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let index = player.index,
        detent = 0,
        needle = index / (tracks.length - 1),
        prev = 0;
    let light = 0,
        travel = 0,
        tap = '',
        lastMove = 0;
    const knob = ['Volume', 'Tune'].map((part, i) => ({
        shell: root.getObjectByName(part + 'Knob'),
        mark: root.getObjectByName(part + 'Mark'),
        radius: i ? 0.013 : 0.021,
        y: i ? 0.047 : 0.092,
        angle: i ? -2.24 : (player.level - 0.5) * 4.48,
    }));
    function enamel(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
        const board = document.createElement('canvas');
        board.width = w;
        board.height = h;
        paint(board.getContext('2d'));
        const map = new T.CanvasTexture(board);
        map.encoding = T.sRGBEncoding;
        map.anisotropy = 4;
        return map;
    }
    function piece(name: string, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
        const mesh = new T.Mesh(geo, mat);
        mesh.name = name;
        mesh.position.set(x, y, z);
        root.add(mesh);
        return mesh;
    }
    const shades = new Map<number, T.CanvasTexture>();
    function print() {
        if (!shades.has(index))
            shades.set(
                index,
                enamel(864, 408, (c) => {
                    const lamp = c.createRadialGradient(432, 206, 120, 432, 195, 485);
                    lamp.addColorStop(0, '#ffdc90');
                    lamp.addColorStop(0.8, '#daad61');
                    lamp.addColorStop(1, '#875226');
                    c.fillStyle = lamp;
                    c.fillRect(0, 0, 864, 408);
                    let seed = 748;
                    for (let i = 0; i < 9500; i++) {
                        seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
                        c.fillStyle = i % 2 ? '#9c450817' : '#fffed51a';
                        c.fillRect(seed % 864, (seed >>> 12) % 408, 2, 2);
                    }
                    c.strokeStyle = '#593314';
                    c.lineWidth = 6;
                    c.strokeRect(6, 6, 852, 396);
                    c.fillStyle = '#281709';
                    c.textAlign = 'center';
                    c.font = 'bold 112px Georgia, serif';
                    c.fillText(tracks[index].title, 432, 148, 786);
                    c.fillRect(40, 179, 784, 4);
                    c.font = 'bold 57px monospace';
                    for (let i = 0; i <= 36; i++) {
                        const major = i % 12 === 0;
                        c.fillRect(
                            72 + i * 20 - (major ? 5 : 3),
                            202,
                            major ? 10 : 6,
                            major ? 75 : i % 3 ? 28 : 50,
                        );
                        if (major) c.fillText('0' + (1 + i / 12), 72 + i * 20, 361);
                    }
                    const sheen = c.createLinearGradient(0, 0, 0, 140);
                    sheen.addColorStop(0, '#31170066');
                    sheen.addColorStop(0.47, '#fff7e117');
                    sheen.addColorStop(1, '#ffffff00');
                    c.fillStyle = sheen;
                    c.fillRect(0, 0, 864, 140);
                }),
            );
        studio.dial.map = studio.dial.emissiveMap = shades.get(index);
    }
    const original = studio.dial.map;
    print();
    original?.dispose();
    studio.dial.roughness = 0.31;
    studio.dial.emissive.setRGB(1, 0.69, 0.23);
    const metal = new T.MeshStandardMaterial({ color: 0xc49754, metalness: 0.61, roughness: 0.32 });
    const pointer = piece(
        'TuningNeedle',
        new T.BoxGeometry(0.001, 0.0098, 0.00045),
        new T.MeshBasicMaterial({ color: 0xb1280d, toneMapped: false }),
        0.058,
        0.135,
        0.082,
    );
    const pilotMat = new T.MeshStandardMaterial({ color: 0x290900, emissive: 0xf52801, roughness: 0.22 });
    piece('PilotMount', new T.CylinderGeometry(0.0042, 0.0044, 0.001, 32), metal, 0.124, 0.092, 0.0815).rotation.x =
        Math.PI / 2;
    piece('Pilot', new T.SphereGeometry(0.00325, 20, 12), pilotMat, 0.124, 0.092, 0.082);
    const engravings = enamel(684, 1080, (c) => {
        c.fillStyle = '#edd390';
        c.strokeStyle = '#e8c478';
        c.font = 'bold 41px sans-serif';
        c.textAlign = 'center';
        const arc = (x: number, y: number, r: number, n: number) => {
            for (let i = 0; i < n; i++) {
                const a = 4.48 * (i / (n - 1) - 0.5);
                const dr = n < 6 || i % 5 === 0 ? 29 : 14;
                c.lineWidth = n < 6 ? 9 : 6;
                c.beginPath();
                c.moveTo(x + Math.sin(a) * r, y - Math.cos(a) * r);
                c.lineTo(x + Math.sin(a) * (r + dr), y - Math.cos(a) * (r + dr));
                c.stroke();
            }
        };
        arc(342, 303, 228, 21);
        arc(342, 708, 151, 4);
        c.fillText('V O L', 342, 575);
        c.fillText('T U N E', 342, 907);
        c.fillText('−', 218, 485);
        c.fillText('+', 466, 485);
    });
    // Vertical bounds .12567 to .00567. Keep lettering on the black face.
    piece(
        'Silkscreen',
        new T.PlaneGeometry(0.076, 0.12),
        new T.MeshBasicMaterial({ map: engravings, transparent: true, depthWrite: false, toneMapped: false }),
        0.088,
        0.06567,
        0.08122,
    );
    // A detent is one station. Ignore fractional turns when the direction
    // changes or the gesture resumes after a pause.
    function move(part: Exclude<RadioPart, 'body'>, delta: number) {
        if (part === 'volume') {
            player.volume(delta * 1.65);
            return;
        }
        const t = performance.now();
        if (t - lastMove > 340 || detent * delta < 0) detent = 0;
        lastMove = t;
        detent += delta * 6;
        const n = Math.trunc(detent);
        if (n) {
            detent -= n;
            player.step(n);
        }
    }
    function press(part: RadioPart) {
        tap = part === 'tune' ? 'tune' : 'volume';
        travel = 1;
        if (part === 'tune') {
            detent = 0;
            player.step(1);
        } else if (player.playing && player.muted) player.setMuted(false);
        else player.toggle();
    }
    function update(time: number, hovered: boolean) {
        if (player.index !== index) {
            index = player.index;
            print();
        }
        const dt = prev ? clamp(time - prev, 0, 90) : 16;
        prev = time;
        const follow = reduced.matches ? 1 : 1 - Math.exp(-dt * 0.023);
        needle += (index / (tracks.length - 1) - needle) * follow;
        pointer.position.x = 0.058 + needle * 0.06;
        light += ((player.playing ? 1 : 0) - light) * (reduced.matches ? 1 : 1 - Math.exp(-dt * 0.017));
        pilotMat.emissiveIntensity = 0.028 + light * (player.muted || !player.level ? 0.16 : 1.82);
        studio.dial.emissiveIntensity = (hovered ? 0.32 : 0.06) + light * 0.56;
        travel = reduced.matches ? 0 : Math.max(0, travel - dt / 184);
        const spring = Math.sin(travel * Math.PI) * 0.0025;
        for (let i = 0; i < 2; i++) {
            const k = knob[i];
            const z = tap === (i ? 'tune' : 'volume') ? spring : 0;
            if (!k.shell || !k.mark) continue;
            k.angle = i ? (needle - 0.5) * 4.48 : k.angle + ((player.level - 0.5) * 4.48 - k.angle) * follow;
            k.shell.quaternion.setFromAxisAngle(axis, -k.angle).multiply(tilt);
            k.shell.position.z = 0.081 - z;
            k.mark.rotation.z = -k.angle;
            k.mark.position.set(
                0.088 + Math.sin(k.angle) * k.radius * 0.48,
                k.y + Math.cos(k.angle) * k.radius * 0.48,
                0.0964 - z,
            );
        }
    }
    update(performance.now(), false);
    return { move, press, update };
}
