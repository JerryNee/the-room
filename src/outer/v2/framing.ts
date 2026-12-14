import * as THREE from 'three';

export type CameraPose = {
    position: THREE.Vector3;
    target: THREE.Vector3;
};

export const pose = (x: number, y: number, z: number, tx: number, ty: number, tz: number): CameraPose =>
    ({ position: new THREE.Vector3(x, y, z), target: new THREE.Vector3(tx, ty, tz) });

export const CAMERA_POSES = {
    entry: pose(.94, 1.38, 4.02, 0, 1.1, 0),
    room: pose(1.295, 1.821, -2.04, -.155, 1.468, -4.97),
};

export function studioViews(aspect: number): CameraPose[] {
    const narrow = aspect < .85;
    const square = aspect < 1.32;
    const radio = Math.max(.462, .3 / (.768 * .874 * aspect));
    const notes = narrow ? Math.max(.635,.3/(.768*.83*aspect)) : Math.max(.60,.66/(.768*aspect));
    return [
        narrow ? pose(1.3, 1.93, -1.323, -.384, 1.39, -5.02)
            : square ? pose(.96, 1.82, -1.8, -.14, 1.34, -5) : CAMERA_POSES.room,
        narrow ? pose(-.877, 1.835, -2.99, -1.066, 1.138, -4.92)
            : pose(-.409, 1.59, -3.828, -.979, 1.14, -4.94),
        narrow ? pose(-.36, 1.86, -1.47, -2.65, 1.90, -5.14)
            : pose(.72, 1.83, -1.36, -2.1, 1.88, -4.53),
        narrow ? pose(-.09, 2.166, -2.128, -.183, 2.15, -6.43)
            : pose(-1.509, 2.10, -3.836, -1.045, 2.201, -6.42),
        narrow ? pose(1.041, 2.01, -4.829, 1.218, 1.915, -6.106)
            : pose(.807, 2.096, -5.031, 1.31, 1.88, -6.16),
        narrow ? pose(-.107, 3.09, -2.467, .023, .95, -4.76)
            : pose(.33, 1.842, -3.999, .07, .99, -4.796),
        pose(-.86 + .355 * radio, 1.008 + .239 * radio, -4.758 + radio, -.86, 1.008, -4.758),
        narrow ? pose(1.05,1.006+.958*notes,-4.711+.28*notes,1.018,1.006,-4.711)
            : pose(.89 + .035*notes,1.01+.946*notes,-4.695+.324*notes,.89,1.01,-4.695),
    ];
}

export const portraitLayout = '(max-aspect-ratio: 4/5), (max-width: 700px) and (orientation: portrait)';

// Off-axis projection keeps the door upright alongside the type, even at
// ultrawide ratios. Return the optical axis to centre before crossing the sill.
export function frameScene(
    camera: THREE.PerspectiveCamera,
    width: number,
    height: number,
    portrait: boolean,
    entry: number,
    desk: number
) {
    const aspect = width / height;
    const doorScale = portrait ? Math.min(.57, aspect * 2.32) : Math.min(1, aspect * .99);
    const roomScale = portrait ? THREE.MathUtils.clamp(aspect / .764, .475, .93)
        : THREE.MathUtils.clamp(aspect / 1.57, .61, 1.21);
    const offsetX = portrait ? 0 : -Math.min(width * .201, 360);
    const offsetY = portrait ? height * .185 : 0;
    camera.zoom = THREE.MathUtils.lerp(THREE.MathUtils.lerp(1, doorScale, entry), roomScale, desk);
    // Leave the two controls at opposite ends of the desk within reach on phones.
    const shift = aspect < .85 ? desk : 0;
    camera.zoom *= 1 - .073 * shift;
    if (aspect > 2.2) camera.zoom *= 1 - .06 * desk;
    camera.setViewOffset(width, height, offsetX * entry + width * .112 * shift, offsetY * entry, width, height);
}

// The iframe and camera share a fit so touch coordinates and text sizes
// match the glass. Keep a visible rim and room for an outside tap.
export function monitorFit(compact: boolean) {
    return compact ? { width: .948, height: .90 } : { width: .90, height: .81 };
}

export function monitorWidth(width: number, height: number, aspect: number, compact: boolean) {
    const fit = monitorFit(compact);
    const projected = Math.min(width * fit.width, height * fit.height * aspect);
    return THREE.MathUtils.clamp(Math.round(projected), compact ? 320 : 800, compact ? 960 : 1536);
}
