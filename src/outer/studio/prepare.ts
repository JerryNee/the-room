import * as THREE from 'three';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { contactLayout, projectOcclusion } from './occlusion';
import contact from './contact.generated.json';

const assemblies = new Set(['StudioArchitecture', 'Workbench', 'PrintsAndLibrary', 'StudioObjects']);
const repeatParts = new Set(['TurnedLeg', 'Volume']);
const linearized = new WeakSet<THREE.Material>();
let atlas: THREE.Texture;

// Grain follows the long axis of each piece, including pieces rotated inside
// a moving assembly. Use metres rather than stretching one tile over each face.
function surfaceUVs(geo: THREE.BufferGeometry, type: string, grain: string, origin: THREE.Vector3) {
    const { position, normal, uv } = geo.attributes;
    if (grain === 'glaze') {
        if (type === 'LatheGeometry') {
            for (let i = 0; i < uv.count; ++i) uv.setY(i, position.getY(i) / .134);
        }
        return;
    }
    const plaster = grain === 'wall';
    if (!plaster && type === 'BufferGeometry') return; // parquet already unwrapped per board
    const axis = 'xyz'.indexOf(grain);
    const phase = origin.x * .521 + origin.y * .753 + origin.z * .416;
    const p = new THREE.Vector3();
    if (type === 'LatheGeometry' || type === 'CylinderGeometry') {
        geo.computeBoundingBox();
        const size = geo.boundingBox.getSize(p);
        const circumference = Math.PI * Math.max(size.x, size.z);
        for (let i = 0; i < uv.count; ++i) {
            const around = uv.getX(i) * circumference, height = position.getY(i);
            if (plaster && Math.abs(normal.getY(i)) > .83) uv.setXY(i, position.getX(i), position.getZ(i));
            else if (plaster) uv.setXY(i, around, height);
            else uv.setXY(i, height, around + phase);
        }
        return;
    }
    for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position, i);
        if (axis >= 0 && type === 'BoxGeometry') {
            // Cut each rail from a single block. One continuous grain field
            // wraps the long faces and bevels, including duplicated corners.
            const across = axis === 0 ? p.z : p.x;
            const height = axis === 1 ? p.z : p.y;
            const ring = across - height * .86 + .22 * height * height;
            const along = p.getComponent(axis) + .18 * height;
            uv.setXY(i, along / 2.92 + phase, ring / .96 + phase * 1.49);
            continue;
        }
        const nx = Math.abs(normal.getX(i)), ny = Math.abs(normal.getY(i)), nz = Math.abs(normal.getZ(i));
        // Rounded boxes keep the six original side panels in order. Use
        // their face axis, not the smoothly varying normal of the bevel.
        const face = type === 'BoxGeometry' ? Math.floor(3 * i / position.count) :
            nx > ny && nx > nz ? 0 : ny > nz ? 1 : 2;
        const u = plaster || face === axis ? (face === 0 ? 2 : 0) : axis;
        const v = 3 - u - face;
        if (plaster) p.add(origin);
        const s = p.getComponent(u), t = p.getComponent(v);
        if (plaster) uv.setXY(i, s / 1.84, t / 1.84);
        else uv.setXY(i, s / 2.92 + phase, t / .96 + phase * 1.49);
    }
}

type Part = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;

// Prepare only our procedural interiors. Imported props, the screen compositor
// and the garden have separate colour management and animation requirements.
export function prepareStudio(root: THREE.Group) {
    const receivers = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
    const origin = new THREE.Vector3();
    let visibility: string;
    let offsets: Map<THREE.Mesh, number>;
    function prepare(mesh: Part) {
        const material = mesh.material;
        if (!linearized.has(material)) {
            material.color.convertSRGBToLinear();
            material.emissive.convertSRGBToLinear();
            material.vertexColors = true;
            linearized.add(material);
        }
        // A wall pier can share its original geometry with a different bay.
        const geo = new THREE.BufferGeometry().copy(mesh.geometry);
        if (material.userData.grain) {
            surfaceUVs(geo, mesh.geometry.type, material.userData.grain, origin.setFromMatrixPosition(mesh.matrixWorld));
        }
        // Fold the short-range bake into packed linear vertex colours. The
        // landing faces use only the texel bake, avoiding double darkening.
        const colors = new Uint8Array(geo.attributes.position.count * 3);
        const start = offsets.get(mesh)!;
        for (let n = 0; n < geo.attributes.position.count; ++n) {
            const value = visibility ? Math.round(255 - .83 * (255 - visibility.charCodeAt(start + n))) : 255;
            colors.fill(value, 3 * n, 3 * n + 3);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
        mesh.geometry = projectOcclusion(geo, mesh.matrixWorld);
        if (mesh.geometry.hasAttribute('uv2')) {
            if (!receivers.has(material)) {
                const m = material.clone();
                if (typeof document !== 'undefined') {
                    if (!atlas) {
                        atlas = new THREE.TextureLoader().load('/textures/studio/occlusion.webp');
                        atlas.anisotropy = 4;
                    }
                    m.aoMap = atlas;
                }
                receivers.set(material, m);
            }
            mesh.material = receivers.get(material)!;
        }
    }

    function batch(assembly: THREE.Object3D) {
        const inverse = assembly.matrixWorld.clone().invert();
        const batches = new Map<string, Part[]>();
        function visit(parent: THREE.Object3D) {
            for (const obj of [...parent.children]) {
                if (obj instanceof THREE.Mesh) {
                    const mesh = obj as Part;
                    prepare(mesh);
                    if (mesh.name) continue;
                    mesh.geometry.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld));
                    const key = [mesh.material.id, mesh.castShadow, mesh.receiveShadow].join('/');
                    if (!batches.has(key)) batches.set(key, []);
                    batches.get(key)!.push(mesh);
                    parent.remove(mesh);
                } else if (obj.name && !repeatParts.has(obj.name)) {
                    batch(obj);
                } else {
                    visit(obj);
                    if (!obj.children.length) parent.remove(obj);
                }
            }
        }
        visit(assembly);
        for (const pieces of batches.values()) {
            const first = pieces[0];
            // Keep indexed keycaps, books and foliage indexed. Only add trivial
            // indices where a batch also contains a non-indexed bevel.
            const indexed = pieces.some(p => p.geometry.index);
            const parts = pieces.map(({ geometry }) => {
                if (indexed && !geometry.index) {
                    geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
                }
                return geometry;
            });
            const mesh = new THREE.Mesh(parts.length === 1 ? parts[0] : mergeBufferGeometries(parts), first.material);
            mesh.castShadow = first.castShadow;
            mesh.receiveShadow = first.receiveShadow;
            assembly.add(mesh);
        }
    }
    root.updateMatrixWorld(true);
    for (const obj of assemblies.has(root.name) ? [root] : root.children) {
        if (!assemblies.has(obj.name)) continue;
        const layout = contactLayout(obj);
        const data = contact[obj.name];
        visibility = data?.hash === layout.hash ? atob(data.data) : '';
        if (visibility.length !== layout.count) {
            visibility = '';
            console.warn('Regenerate the contact bake for ' + obj.name + ' with node scripts/bake-studio.mjs');
        }
        offsets = layout.offsets;
        batch(obj);
    }
}
