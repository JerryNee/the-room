import uji from '../../os/assets/pictures/uji-torii-2024.jpg';
import winterPark from '../../os/assets/pictures/winter-park-snowboard-2025.jpg';
import sapporo from '../../os/assets/pictures/sapporo-bankei-yukata-fireworks-2024.jpg';
import park from '../../os/assets/pictures/wwdc26-ring-building-flowers.jpg';

// The hung prints and their hand-held versions share the original photographs.
// Dimensions include the unprinted margin or the outer frame, in metres.
export const photographs = [
    { name: 'Uji', url: uji, w: .316, h: .491, place: 'Uji', caption: 'Uji, Kyoto', region: 'Japan', date: 'August 2, 2024', ink: '#9b422c' },
    { name: 'WinterPark', url: winterPark, w: .598, h: .385, cropHeight: 9 / 16, place: 'Winter Park', region: 'Colorado', date: 'March 15, 2025', ink: '#295773' },
    { name: 'Sapporo', url: sapporo, w: .372, h: .519, place: 'Sapporo', region: 'Japan', date: 'August 7, 2024', ink: '#83454b' },
    { name: 'DeskFrame', url: park, w: .273, h: .354, place: 'Apple Park', region: 'California', date: 'June 7–9, 2026', ink: '#486150' },
] as const;

// Center the same strip of the square original on the wall and in hand.
export function printCrop(index: number) {
    const photo = photographs[index];
    const height = 'cropHeight' in photo ? photo.cropHeight : 1;
    return { height, inset: (1 - height) / 2 };
}

// Both renderers draw these edges during pickup. Keep the aperture, mat
// and brass measured from the centre of the walnut surround in metres.
export const aperture = { w: .217, h: .29, y: .006, z: .012 };
export function frameTrim(add: (material: 'brass' | 'paper', size: [number,number,number], x: number, y: number, z: number) => void) {
    for (const s of [-1, 1]) {
        add('brass', [.258,.0035,.005], 0, s*.16825, .013);
        add('brass', [.0035,.333,.005], s*.12725, 0, .013);
        add('paper', [.018,.333,.003], s*.1165, 0, .0126);
    }
    add('paper', [.215,.0285,.003], 0, -.15225, .0126);
    add('paper', [.215,.0165,.003], 0, .15825, .0126);
}
