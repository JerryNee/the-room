import { photographs } from './photographs';

// Local photo print backs. Work in paper-width units to keep lettering optically
// consistent between the landscape print and the vertical ones.
export function paperBack(index: number, w: number, h: number) {
    const { place, region, date, ink } = photographs[index];
    const year = date.slice(-4);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w);
    canvas.height = Math.round(h);
    const g = canvas.getContext('2d');
    let seed = 1921 + index;
    const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const H = (1000 * canvas.height) / canvas.width,
        wide = H < 950;
    const tau = Math.PI * 2;
    const pen = (path: string, weight = 2) => {
        g.lineWidth = weight;
        g.stroke(new Path2D(path));
    };
    const circle = (r: number, weight: number) => {
        g.beginPath();
        g.arc(0, 0, r, 0, tau);
        g.lineWidth = weight;
        g.stroke();
    };
    g.scale(canvas.width / 1000, canvas.width / 1000);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const wash = g.createLinearGradient(0, 0, 480, H);
    wash.addColorStop(0, '#ede6d3');
    wash.addColorStop(0.37, '#fbf6e9');
    wash.addColorStop(0.82, '#f6f0e1');
    wash.addColorStop(1, '#ece3cf');
    g.fillStyle = wash;
    g.fillRect(0, 0, 1000, H);
    const edge = g.createRadialGradient(490, H * 0.49, H * 0.21, 500, H * 0.5, Math.hypot(H, 1000) * 0.52);
    edge.addColorStop(0, '#b2894900');
    edge.addColorStop(0.84, '#b2894906');
    edge.addColorStop(1, '#99653125');
    g.fillStyle = edge;
    g.fillRect(0, 0, 1000, H);
    for (let i = 0; i < H * 5; i++) {
        const x = rnd() * 1000,
            y = rnd() * H;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + rnd() * 4 - 2, y + rnd() * 3 - 1.5, x + rnd() * 11 - 5, y + rnd() * 7 - 3.5);
        g.strokeStyle = rnd() > 0.47 ? '#745a3020' : '#ffffff78';
        g.lineWidth = 0.2 + rnd() * 0.72;
        g.stroke();
    }
    // An imperfectly inked round souvenir stamp, with an illustration for each place.
    g.save();
    const scale = wide ? 0.72 : 1.12;
    g.translate(1000 - 180 * scale, wide ? 127 : 220);
    g.scale(scale, scale);
    g.rotate(0.13 + index * 0.054);
    g.globalAlpha = 0.78;
    g.strokeStyle = ink;
    g.fillStyle = ink;
    circle(119, 4.5);
    circle(111, 1.6);
    circle(80, 2.3);
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    function arcText(str: string, top: boolean) {
        g.font = 'bold 22px "Courier New",monospace';
        const step = Math.min(0.252, 2.6 / str.length);
        for (let k = 0; k < str.length; k++) {
            g.save();
            g.rotate((k - (str.length - 1) / 2) * step * (top ? 1 : -1));
            g.fillText(str[k], 0, top ? -94 : 97);
            g.restore();
        }
    }
    arcText(place.toUpperCase(), true);
    arcText(region.toUpperCase(), false);
    for (const s of [-1, 1]) {
        g.beginPath();
        g.arc(s * 95, 0, 3.6, 0, tau);
        g.fill();
    }
    if (index === 0) {
        pen(
            'M-55 -42 Q0 -31 55 -42 L50 -33 Q0 -23 -50 -33 Z M-43 -14 H43 M-29 -29 L-34 30 M29 -29 L34 30 M0 -28 V-15',
            5,
        );
        pen('M-46 31 H46 M-42 26 H-26 M26 26 H42 M-22 -31 L-26 28 M22 -31 L26 28', 2.5);
    } else if (index === 1) {
        pen(
            'M-64 7 Q-37 -1 -11 -36 L9 -36 Q30 -4 64 7 M-61 7 L-40 -8 L-27 -7 M40 -4 L52 -10 L68 2 M-31 -13 L-15 -22 L-9 -16 L4 -24 L11 -21 L18 -24 L30 -11',
            3.3,
        );
        pen('M-64 28 C-42 28 -44 -4 -24 -4 S-6 27 11 27 S24 10 41 10 Q55 10 64 24', 4);
        pen('M-47 20 V33 M-35 0 V33 M-24 -4 V33 M-13 1 V33 M-2 20 V33 M21 23 V33 M32 12 V33 M45 11 V33 M-52 33 H52', 2.3);
        g.beginPath();
        g.arc(35, -35, 9, 0, tau);
        g.fill();
    } else if (index === 2) {
        for (const [x, y, r, n] of [
            [-12, -19, 44, 19],
            [39, 2, 22, 12],
            [-44, 19, 12, 9],
        ]) {
            g.save();
            g.translate(x, y);
            for (let a = 0; a < n; a++) {
                g.rotate(tau / n);
                g.beginPath();
                g.moveTo(0, r * 0.21);
                g.lineTo(0, r * (0.69 + rnd() * 0.18));
                g.lineWidth = r / 15;
                g.stroke();
                g.beginPath();
                g.arc(0, r, 1.8, 0, tau);
                g.fill();
            }
            g.restore();
        }
        pen('M-12 0 Q-13 18 -2 34 M38 20 L27 32 M-59 37 Q-26 29 0 36 T59 35', 2.5);
    } else {
        for (const [y, rx, ry] of [
            [-7, 68, 24],
            [-7, 47, 13],
            [1, 68, 24],
            [9, 68, 24],
        ]) {
            g.beginPath();
            g.ellipse(0, y, rx, ry, 0, 0, y === -7 ? tau : Math.PI);
            g.lineWidth = 2.9;
            g.stroke();
        }
        for (let i = 0; i <= 16; i++) {
            const a = (i * Math.PI) / 16,
                x = Math.cos(a) * 68,
                y = Math.sin(a) * 24 - 7;
            pen('M' + x + ' ' + y + 'v16', 1.9);
        }
        pen('M-40 -5 Q-10 -21 40 -5 M-25 -7 L-10 -13 L-5 -10 L7 -16 L20 -9', 2);
    }
    g.font = 'bold 17px "Courier New",monospace';
    g.fillText(year, 0, 54);
    g.restore();
    // Graphite inscription, with a small baseline drift.
    g.save();
    g.translate(488, H * (wide ? 0.545 : 0.526));
    g.rotate(-0.049);
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const hand = '"Bradley Hand","Segoe Print","Comic Sans MS",cursive';
    function write(text: string, size: number, max: number, y: number, color: string) {
        g.font = size + 'px ' + hand;
        const fit = Math.min(1, max / g.measureText(text).width);
        g.font = size * fit + 'px ' + hand;
        g.fillStyle = color;
        g.fillText(text, 0, y);
        return g.measureText(text).width;
    }
    const line = write(place, wide ? 120 : 160, 805, 0, '#2c3635');
    g.strokeStyle = '#52493c9e';
    const a = line * 0.48;
    pen('M' + -a + ' 29 Q-36 14 ' + (a + 9) + ' 23 M' + (-a + 14) + ' 31 Q24 19 ' + (a - 7) + ' 25', 2);
    g.rotate(0.018);
    write(date, wide ? 55 : 67, 770, wide ? 109 : 146, '#4d544f');
    g.restore();
    const data = g.getImageData(0, 0, canvas.width, canvas.height),
        pixels = data.data;
    for (let i = 0; i < pixels.length; i += 4) {
        const dust = (rnd() + rnd() - 1) * 13;
        const worn = pixels[i] < 195 && rnd() < 0.088 ? 0.24 + rnd() * 0.63 : 0;
        for (let k = 0; k < 3; k++) pixels[i + k] += dust + (242 - pixels[i + k]) * worn;
    }
    g.putImageData(data, 0, 0);
    return canvas;
}
