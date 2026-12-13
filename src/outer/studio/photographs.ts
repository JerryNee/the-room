import uji from '../../os/assets/pictures/uji-torii-2024.jpg';
import fujiQ from '../../os/assets/pictures/fuji-q-swing-mount-fuji-2025.jpg';
import sapporo from '../../os/assets/pictures/sapporo-bankei-yukata-fireworks-2024.jpg';
import park from '../../os/assets/pictures/wwdc26-ring-building-flowers.jpg';

// The hung prints and their hand-held versions share the original photographs.
// Dimensions include the unprinted margin or the outer frame, in metres.
export const photographs = [
    { name: 'Uji', url: uji, w: .316, h: .491, place: 'Uji', caption: 'Uji, Kyoto', region: 'Japan', date: 'August 2, 2024', ink: '#9b422c' },
    { name: 'FujiQ', url: fujiQ, w: .598, h: .385, place: 'Fuji-Q Highland', region: 'Japan', date: 'January 7, 2025', ink: '#494671' },
    { name: 'Sapporo', url: sapporo, w: .372, h: .519, place: 'Sapporo', region: 'Japan', date: 'August 7, 2024', ink: '#83454b' },
    { name: 'DeskFrame', url: park, w: .273, h: .354, place: 'Apple Park', region: 'California', date: 'June 7–9, 2026', ink: '#486150' },
] as const;
