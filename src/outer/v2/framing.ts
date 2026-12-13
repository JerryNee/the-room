import * as THREE from 'three';

export type CameraPose = {
    position: THREE.Vector3;
    target: THREE.Vector3;
};

export const ROOM_DEPTH_OFFSET = -0.85;
export const roomPoint = (x: number, y: number, z: number) =>
    new THREE.Vector3(x, y, z + ROOM_DEPTH_OFFSET);
export const DESK_SCENE_Z_OFFSET = -0.52;
export const deskZ = (z: number) => z + DESK_SCENE_Z_OFFSET;
export const DESK_SURFACE_Y = 0.91;

export const CAMERA_POSES: Record<string, CameraPose> = {
    loading: {
        position: new THREE.Vector3(2.1, 2.15, 8.3),
        target: new THREE.Vector3(0, 1.1, 0),
    },
    entry: {
        position: new THREE.Vector3(0.94, 1.38, 4.02),
        target: new THREE.Vector3(0, 1.1, 0),
    },
    threshold: {
        position: new THREE.Vector3(0, 1.62, -0.18),
        target: new THREE.Vector3(0, 1.22, -2.6),
    },
    room: {
        position: roomPoint(0, 1.94, 0.05),
        target: roomPoint(0, 0.75, deskZ(-3.35)),
    },
};

export const FREE_ORBIT_OVERVIEW_POSE: CameraPose = {
    position: roomPoint(0.22, 2.5, 0.38),
    target: roomPoint(0.02, 0.88, deskZ(-3.58)),
};
// Aim below the monitor center so the desk group sits vertically centered
// in the free-orbit overview instead of hugging the bottom of the frame.
export const FREE_ORBIT_TARGET_Y_OFFSET = -0.4;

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
    const roomScale = Math.min(.78, aspect * .63);
    const offsetX = portrait ? 0 : -Math.min(width * .201, 360);
    const offsetY = portrait ? height * .185 : 0;
    camera.zoom = THREE.MathUtils.lerp(THREE.MathUtils.lerp(1, doorScale, entry), roomScale, desk);
    camera.setViewOffset(width, height, offsetX * entry, offsetY * entry, width, height);
}

export function monitorWidth(width: number, height: number, aspect: number, compact: boolean) {
    // Match the virtual desktop to its eventual on-screen size. A fixed
    // 1280-pixel desktop shrinks labels too far on smaller laptop displays.
    return compact
        ? Math.max(280, Math.min(768, Math.round(width * .94)))
        : Math.max(800, Math.min(1536, Math.round(Math.min(width * .9, height * .81 * aspect))));
}
