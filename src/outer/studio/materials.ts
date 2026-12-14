import * as THREE from 'three';

const surfaces = new Map<string, THREE.MeshStandardMaterial>();
const textures = new Map<string, THREE.Texture>();

function surface(key: string, make: () => THREE.MeshStandardMaterial) {
    if (!surfaces.has(key)) surfaces.set(key, make());
    return surfaces.get(key)!;
}

// Single-channel relief and roughness share the same inexpensive tiles.
// Only the glaze has pigment. Metal grain and paint move with the light.
export function microfinish(kind: 'alloy' | 'glaze' | 'paint') {
    if (textures.has(kind)) return textures.get(kind)!;
    const glaze = kind === 'glaze';
    const w = glaze ? 512 : 128, h = 128;
    const bytes = new Uint8ClampedArray(w * h * 4);
    let seed = 3369;
    const rnd = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    for (let y = 0; y < h; ++y) {
        const line = rnd() - .5;
        for (let x = 0; x < w; ++x) {
            const i = (x + w*y) * 4;
            if (glaze) {
                const angle = x * 2 * Math.PI / w;
                const run = y + Math.sin(3*angle) * .65 + Math.cos(7*angle) * .27;
                const oxide = rnd() < .012 ? 65 + rnd()*76 : 0;
                const pigment = 213 + 11*Math.cos(run*.84) + 6*line + 21*(rnd()-.5) - oxide;
                const rim = Math.max(0, run - 120);
                bytes[i] = pigment + rim*7;
                bytes[i+1] = pigment + 16 - rim*3;
                bytes[i+2] = pigment + 12 - rim*8;
            } else if (kind === 'paint') {
                const tooth = rnd() - .5;
                bytes[i] = 128 + 63*tooth;
                bytes[i+1] = 226 - 40*tooth;
            } else {
                bytes[i] = 128 + 77*line + 18*(rnd()-.5);
                bytes[i+1] = 187 + 52*line + 49*(rnd()-.5);
            }
            bytes[i+3] = 255;
        }
    }
    const tile = new THREE.DataTexture(new Uint8Array(bytes.buffer), w, h, THREE.RGBAFormat);
    tile.magFilter = THREE.LinearFilter;
    tile.minFilter = THREE.LinearMipmapLinearFilter;
    tile.generateMipmaps = true;
    tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
    tile.needsUpdate = true;
    textures.set(kind, tile);
    return tile;
}

export function finish(hex: number, roughness = .66, metalness = 0) {
    return surface([hex, roughness, metalness].join('/'), () => {
        const mat = new THREE.MeshStandardMaterial({
            color: hex, roughness, metalness, envMapIntensity: metalness > .35 ? .62 : .13,
        });
        if (metalness > .55 && roughness > .2) {
            mat.roughnessMap = microfinish('alloy');
            mat.roughness *= 1.23;
        } else if (!metalness && roughness < .3) {
            mat.userData.grain = 'glaze';
            mat.map = mat.roughnessMap = mat.bumpMap = microfinish('glaze');
            mat.bumpScale = .00014;
            mat.envMapIntensity = .38;
        }
        return mat;
    });
}

export function enamel(hex: number, roughness: number, metalness = 0) {
    return surface(['paint',hex,roughness,metalness].join('/'), () => {
        const coat = microfinish('paint');
        return new THREE.MeshStandardMaterial({
            color: hex, roughness: roughness * 1.1, metalness, envMapIntensity: .29,
            roughnessMap: coat, bumpMap: coat, bumpScale: .00018,
        });
    });
}

function relief(kind: string, hex: number, grain: string, roughness: number) {
    return surface([kind, hex, grain].join('/'), () => {
        const material = new THREE.MeshStandardMaterial({
            color: hex, roughness, envMapIntensity: .13,
        });
        material.userData.grain = grain;
        if (typeof document !== 'undefined') {
            if (!textures.has(kind)) {
                const texture = new THREE.TextureLoader().load('/textures/studio/' + kind + '.webp');
                texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
                texture.anisotropy = 8;
                textures.set(kind, texture);
            }
            // The source maps are linear reflectance multipliers. Their green
            // channels modulate the varnish and the red channels carry relief.
            material.map = material.bumpMap = material.roughnessMap = textures.get(kind)!;
            material.bumpScale = kind === 'walnut' ? .00125 : .0028;
        }
        return material;
    });
}

export function wood(hex: number, grain: 'x' | 'y' | 'z' = 'x') {
    return relief('walnut', hex, grain, .55);
}

export function plaster(hex: number) {
    return relief('limewash', hex, 'wall', 1);
}
