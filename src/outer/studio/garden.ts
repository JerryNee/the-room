import * as THREE from 'three';
import quad from '../../os/assets/pictures/uiuc-quad-stage-2023.jpg';

// The cupola, brickwork and mature elms come from Jianwei's Quad Day photo.
// Coordinates here use a 1100-wide contact print, origin at the top left.
// Project just the skyline on a cylinder so the roofline stays level when
// viewed obliquely down the whole row of arches. The crowd is below the crop.
const skyline = /* glsl */ `
    uniform sampler2D photo;
    uniform float ready;
    uniform float evening;
    varying vec3 world;
    vec3 samplePrint(vec2 p) {
        return texture2D(photo, vec2(p.x / 1100., 1. - p.y / 618.45)).rgb;
    }
    vec4 treeRow(float angle, float y, float offset) {
        float spacing = .53;
        float tree = floor((angle + offset) / spacing + .5);
        float local = (angle + offset) / spacing - tree;
        float low = abs(tree * spacing - offset + .76);
        float top = mix(325., 172. + 43. * sin(14.7 * tree + offset * 8.),
                        smoothstep(.12, .34, low));
        float scale = offset > .2 ? .99 : .74;
        vec2 uv = vec2(148. + (offset > .2 ? -248. : 222.) * local, 24. + (y - top) * scale);
        float edge = (1. - smoothstep(.39, .5, abs(local))) * smoothstep(8., 39., uv.y);
        vec3 elm = samplePrint(uv);
        float mask = edge * (1. - smoothstep(.003, .087, elm.b - elm.g));
        mask *= 1. - smoothstep(145., 217., uv.y);
        return vec4(elm, mask);
    }
    void main() {
        vec2 dir = world.xz - vec2(1., -2.08);
        float angle = atan(dir.y, -dir.x);
        float height = (world.y - 1.72) / length(dir);
        float h = smoothstep(-.16, .65, height);
        vec3 sky = mix(vec3(1., .966, .817), vec3(.58, .795, .935), h);
        vec3 twilight = mix(vec3(.32, .435, .626), vec3(.046, .091, .216), h);
        float x = 343. + (angle + .76) * 495.;
        float y = 262. - height * 495.;
        vec2 p = vec2(x, y);
        // Continue the two rows of sash windows down behind the tree line.
        if (y > 278.) {
            p = vec2(349. + mod(x - 349., 99.), 278. + mod(y - 278., 18.));
        }
        vec3 campus = samplePrint(p);
        float building = smoothstep(218., 253., x) * (1. - smoothstep(456., 480., x));
        float leftSky = 1. - smoothstep(145., 179., y);
        float skyKey = smoothstep(.095, .236, campus.b - campus.r);
        float landmark = building * (1. - max(leftSky, skyKey * (1. - smoothstep(238., 259., y))));
        float clouds = samplePrint(vec2(403. + 156. * sin(angle * 2.9), 103. + 63. * sin(height * 6.))).r;
        sky = mix(sky, vec3(1., .99, .92), .57 * clouds);
        twilight += vec3(.035, .029, .03) * clouds;

        // Reuse the densely foliated upper crown well above the flags.
        vec4 back = treeRow(angle, y, .146);
        vec4 front = treeRow(angle, y, .411);
        vec2 patchUV = abs(fract(vec2(x / 214., y / 133.)) - .5) * 2.;
        vec3 understory = samplePrint(vec2(19., 146.) + patchUV * vec2(110., 78.));
        float floorMask = smoothstep(230., 306., y - 26. * cos(12. * angle + 3.) - 58. * (1. - smoothstep(.11, .21, abs(angle + .76))));
        vec3 elm = mix(mix(understory, back.rgb, back.a), front.rgb, front.a);
        float trees = max(max(back.a, front.a), floorMask);
        vec3 facade = campus * vec3(.79, .78, .714) + vec3(.36, .314, .217);
        vec3 leaves = elm * vec3(1.13, 1.06, .69) + vec3(.38, .403, .213);
        vec3 day = mix(mix(sky, facade, landmark), leaves, trees);
        vec3 night = mix(twilight, vec3(.071, .113, .187) + .21 * campus, landmark);
        vec2 pane = vec2((x - 353.) / 16.5, (y - 285.) / 18.);
        vec2 center = abs(fract(pane + .5) - .5);
        float lit = step(.52, fract(sin(dot(floor(pane + .5), vec2(43., 97.))) * 612.7));
        float light = (1. - smoothstep(.11, .25, center.x)) * (1. - smoothstep(.19, .38, center.y));
        night += vec3(.89, .585, .264) * light * lit * landmark * step(278., y);
        night = mix(night, vec3(.037, .083, .128) + .20 * elm, trees);
        // The lower panes pick up a faint, view-dependent reflection of
        // the opal lamp. The world-space position is mirrored across the glass.
        vec3 sight = normalize(world-cameraPosition);
        vec3 reflection = normalize(vec3(-4.39,1.362,-5.23)-cameraPosition);
        float falloff = length(sight-reflection)*length(vec3(-4.39,1.362,-5.23)-cameraPosition);
        float opal = 1.-smoothstep(.135,.225,falloff);
        night += vec3(1.,.58,.22)*(.185*opal + .09*exp(-4.*falloff));
        float veil = .06 + .13*pow(1.-abs(sight.x),2.);
        day = mix(day, vec3(1.,.951,.803), veil);
        gl_FragColor = vec4(mix(mix(sky, twilight, evening), mix(day, night, evening), ready), 1.);
    }
`;

// Thin twigs and folded blades are real geometry. The two faces of each leaf
// pick up different levels of transmitted light; no cutout textures or sorting.
function canopy(evening: { value: number }) {
    const positions: number[] = [], colors: number[] = [], indices: number[] = [];
    let seed = 3581;
    const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296;
    const vertex = (point: THREE.Vector3, r: number, g: number, b: number) => {
        positions.push(point.x, point.y, point.z);
        colors.push(r, g, b);
    };
    function leaf(base: THREE.Vector3, direction: number, exposure: number) {
        const angle = direction + (random() - .5) * 2.35;
        const size = .056 + random() * .105;
        const step = new THREE.Vector3(random() - .5, Math.sin(angle) - .25, Math.cos(angle)).multiplyScalar(size);
        const side = new THREE.Vector3(random() - .5, Math.cos(angle), -Math.sin(angle)).multiplyScalar(size * (.11 + random() * .17));
        const ridge = base.clone().addScaledVector(step, .39);
        ridge.x += .012;
        const n = positions.length / 3;
        const l = Math.min(1, exposure + .34 * random());
        const r = .19 + .78 * l, g = .227 + .66 * Math.sqrt(l), b = .094 + .29 * l;
        // Two folds on each side of the midrib give the backlit leaves
        // curved shoulders in silhouette while keeping a single draw call.
        vertex(base, r * .67, g * .72, b);
        vertex(ridge.clone().add(side), r, g, b);
        vertex(ridge, r * .81, g * .87, b);
        vertex(ridge.clone().sub(side), r * .65, g * .73, b * .78);
        const tip = base.clone().add(step);
        const shoulder = ridge.clone().lerp(tip,.49);
        shoulder.x += .009;
        vertex(shoulder.clone().addScaledVector(side,.76), r*1.11, g*1.1, b);
        vertex(shoulder, r*.92, g*.99, b*1.18);
        vertex(shoulder.clone().addScaledVector(side,-.72), r*.87, g*.85, b*.93);
        vertex(tip, r * 1.21, g * 1.18, b * 1.3);
        indices.push(n,n+1,n+2, n,n+2,n+3, n+1,n+4,n+2, n+2,n+4,n+5,
            n+2,n+5,n+3, n+3,n+5,n+6, n+4,n+7,n+5, n+5,n+7,n+6);
    }
    function branch(start: THREE.Vector3, angle: number, length: number, width: number, depth: number) {
        let a = start;
        const exposure = .04 + random() * .54;
        const sway = (random() - .5) * .5;
        for (let i = 0; i < 5; i++) {
            angle += (random() - .5) * .28;
            const c = Math.cos(angle), s = Math.sin(angle);
            const b = a.clone().addScaledVector(new THREE.Vector3(sway, s, c), length / 5);
            const side = new THREE.Vector3(0, c, -s).multiplyScalar(width);
            const n = positions.length / 3;
            vertex(a.clone().addScaledVector(side, 1 - i * .14), .29, .226, .145);
            vertex(a.clone().addScaledVector(side, i * .14 - 1), .152, .143, .099);
            vertex(b.clone().addScaledVector(side, .86 - i * .14), .395, .313, .167);
            vertex(b.clone().addScaledVector(side, i * .14 - .86), .189, .174, .134);
            indices.push(n, n+1, n+2, n+1, n+2, n+3);
            if (depth > 0 && i > 0) {
                const fork = angle + (i === 4 ? 0 : (i % 2 ? 1 : -1) * (.4 + random() * .92));
                branch(b, fork, length * (.36 + random() * .26), width * .43, depth - 1);
            } else if (!depth || (depth === 1 && i > 0)) {
                for (const sign of [-1, 1]) leaf(b, angle + sign, exposure);
            }
            a = b;
        }
    }
    const sprig = (x: number, y: number, z: number, angle: number, length: number) =>
        branch(new THREE.Vector3(x, y, z), angle, length, .019 * length, 3);
    sprig(-4.75, 4.95, -8.95, -.97, 1.52);
    sprig(-4.5, 4.91, -5.32, -2.44, 1.35);
    sprig(-5.24, -.89, -9.44, .92, 1.57);
    sprig(-4.9, -.75, -4.92, 2.17, 1.34);
    sprig(-4.66, 4.68, -1.38, -2.20, 1.72);
    sprig(-4.42, -.68, .35, 1.8, 1.34);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('tint', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    const material = new THREE.ShaderMaterial({
        uniforms: { evening, seconds:{value:0} }, side: THREE.DoubleSide, toneMapped: false, fog: false,
        vertexShader: `
            attribute vec3 tint;
            varying vec3 shade;
            uniform float evening, seconds;
            void main() {
                vec3 night = vec3(.021, .044, .086) + tint * vec3(.056, .105, .23);
                shade = mix(tint, night, evening);
                vec3 leaf = position;
                leaf.y += .017*sin(position.z*3.5+seconds*.82);
                leaf.z += .021*sin(position.y*4.2+seconds*.53);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(leaf, 1.);
            }
        `,
        fragmentShader: `
            varying vec3 shade;
            void main() { gl_FragColor = vec4(shade, 1.); }
        `
    });
    return new THREE.Mesh(geometry, material);
}

export function createGarden() {
    const group = new THREE.Group();
    group.name = 'The Quad';
    const evening = { value: 0 };
    const ready = { value: 0 };
    const photo = typeof document === 'undefined' ? null :
        new THREE.TextureLoader().load(quad, () => { ready.value = 1; });
    const material = new THREE.ShaderMaterial({
        uniforms: { evening, ready, photo: { value: photo } },
        toneMapped: false, fog: false,
        vertexShader: `
            varying vec3 world;
            void main() {
                world = (modelMatrix * vec4(position, 1.)).xyz;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
            }
        `,
        fragmentShader: skyline,
    });
    const distance = new THREE.Mesh(new THREE.PlaneGeometry(126, 72), material);
    distance.renderOrder = 3;
    distance.position.set(-13, 2, -5);
    distance.rotation.y = Math.PI / 2;
    const leaves = canopy(evening);
    group.add(leaves, distance);
    return {
        group,
        animate(ms: number) { leaves.material.uniforms.seconds.value = ms * .001; },
        setEvening(mix: number) { evening.value = THREE.MathUtils.clamp(mix, 0, 1); },
    };
}
