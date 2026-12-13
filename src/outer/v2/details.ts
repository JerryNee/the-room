import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import applePark from '../../os/assets/pictures/wwdc26-ring-building-flowers.jpg';

function paintedTexture(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    paint(ctx);
    const texture = new THREE.CanvasTexture(canvas);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    return texture;
}

export function createPlaque() {
    const enamel = paintedTexture(1024, 256, (ctx) => {
        const wash = ctx.createLinearGradient(0, 0, 0, 256);
        wash.addColorStop(0, '#384842');
        wash.addColorStop(1, '#243430');
        ctx.fillStyle = wash;
        ctx.fillRect(0, 0, 1024, 256);
        ctx.fillStyle = '#fdf8e7';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '500 131px "Times New Roman", Times, serif';
        ctx.fillText('Jerry’s Room', 512, 138, 815);
    });
    const brass = new THREE.MeshStandardMaterial({
        color: 0xc8a774, roughness: .32, metalness: .7, envMapIntensity: .48,
    });
    const plate = new THREE.Mesh(new RoundedBoxGeometry(.524, .143, .02, 3, .009), brass);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(.511, .13),
        new THREE.MeshBasicMaterial({ map: enamel, toneMapped: false }));
    face.name = 'PlaqueEnamel';
    face.position.z = .0101;
    plate.add(face);
    for (const x of [-.231, .231]) {
        const pin = new THREE.Mesh(new THREE.SphereGeometry(.0065, 12, 8), brass);
        pin.name = 'PlaquePin';
        pin.position.set(x, 0, .011);
        pin.scale.z = .44;
        plate.add(pin);
    }
    return plate;
}

// Penumbra widens with distance from the sill. The short, detailed shadow
// directly under the frame still comes from the original Blender bake.
export function createCastShadow() {
    const map = paintedTexture(768, 384, (ctx) => {
        for (let y = 0; y < 384; y++) {
            const t = 1 - y / 384;
            const left = 65 + t * 326;
            const right = left + 230;
            const softness = 6 + t * 110;
            const alpha = .28 * Math.pow(1 - t, 1.3);
            const gradient = ctx.createLinearGradient(left - softness, 0, right + softness, 0);
            const edge = softness / (230 + 2 * softness);
            gradient.addColorStop(0, 'transparent');
            gradient.addColorStop(edge, 'rgba(52,48,39,' + alpha * .55 + ')');
            gradient.addColorStop(edge * 2, 'rgba(52,48,39,' + alpha + ')');
            gradient.addColorStop(1 - edge * 2, 'rgba(52,48,39,' + alpha + ')');
            gradient.addColorStop(1 - edge, 'rgba(52,48,39,' + alpha * .55 + ')');
            gradient.addColorStop(1, 'transparent');
            ctx.fillStyle = gradient;
            ctx.fillRect(0, y, 768, 1);
        }
    });
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.25), new THREE.MeshBasicMaterial({
        map, transparent: true, depthWrite: false, toneMapped: false,
    }));
    shadow.name = 'DoorCastShadow';
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(.903, .001, -1.12);
    shadow.renderOrder = -3;
    return shadow;
}

export function createDeskPhoto() {
    const photo = new THREE.Group();
    photo.name = 'AppleParkPrint';
    const wood = new THREE.MeshStandardMaterial({ color: 0x875b38, roughness: .76, envMapIntensity: .24 });
    const foot = new THREE.Mesh(new RoundedBoxGeometry(.26, .035, .085, 3, .005), wood);
    const mat = new THREE.Mesh(new RoundedBoxGeometry(.274, .352, .012, 3, .004),
        new THREE.MeshStandardMaterial({ color: 0xf7f3e8, roughness: .91, envMapIntensity: .16 }));
    mat.position.set(0, .18, -.028);
    mat.rotation.x = -.17;
    const texture = new THREE.TextureLoader().load(applePark);
    texture.encoding = THREE.sRGBEncoding;
    texture.anisotropy = 4;
    const print = new THREE.Mesh(new THREE.PlaneGeometry(.24, .32),
        new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
    print.position.z = .0062;
    mat.add(print);
    photo.add(foot, mat);
    photo.position.set(.85, .946, -4.2);
    photo.rotation.y = -.3;
    return photo;
}
