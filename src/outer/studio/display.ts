import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeBufferGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Optical surface and housing are specified together. The same rectangle is
// used for native pointer projection, the GL cutout and the seated camera.
export const screen = {
    center: new THREE.Vector3(0, 1.565, -5.146),
    width: 1.0368, height: .5832,
};

export function createDisplay() {
    const display = new THREE.Group();
    display.name = 'Display';
    const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const finish = (hex: number, roughness: number, metalness = 0) =>
        new THREE.MeshStandardMaterial({color: new THREE.Color(hex).convertSRGBToLinear(),
            roughness, metalness, envMapIntensity: metalness ? .74 : .16 });
    const alloy = finish(0xced1d2, .29, .68);
    const lip = finish(0xe5e3e0, .24, .81);
    const edge = finish(0x222122, .31, .54);
    const black = finish(0x080a0c, .31);
    const lens = finish(0x233034, .09, .32);
    function add(m: THREE.Material, geometry: THREE.BufferGeometry) {
        if (!batches.has(m)) batches.set(m, []);
        batches.get(m)!.push(geometry.index ? geometry.toNonIndexed() : geometry);
    }
    function box(m: THREE.Material, w: number, h: number, d: number, bevel: number, x: number, y: number, z: number) {
        add(m, new RoundedBoxGeometry(w,h,d,2,bevel).translate(x,y,z));
    }

    box(black,.247,.005,.266,.002,0,1.0625,-5.175);
    box(alloy,.26,.011,.285,.004,0,1.07,-5.175);
    box(alloy,.26,.425,.021,.006,0,1.283,-5.307);
    box(edge,.204,.075,.137,.027,0,1.458,-5.245);
    box(alloy,.227,.079,.113,.032,0,1.468,-5.254);
    box(alloy,1.081,.627,.04,.012,0,1.565,-5.171);
    box(lip,1.079,.625,.005,.0024,0,1.565,-5.152);
    box(edge,1.076,.622,.003,.0014,0,1.565,-5.1498);
    box(black,1.073,.619,.002,.0008,0,1.565,-5.1485);
    for (const [rad,z,m] of [[.0067,-5.1472,edge],[.0043,-5.1469,lens],[.0022,-5.1466,black]] as const) {
        add(m,new THREE.CircleGeometry(rad,24).translate(0,1.865,z));
    }
    // Recessed connector wells, speaker vents and a soft cable service loop.
    const holes = new THREE.BoxGeometry(.004,.002,.012).toNonIndexed();
    for (let i = -54; i <= 54; i++) add(edge,holes.clone().translate(i*.008,1.878,-5.171));
    for (let i = 0; i < 4; i++) {
        box(edge,.021,.008,.003,.0015,.31+.033*i,1.32,-5.191);
        box(black,.017,.004,.003,.001,.31+.033*i,1.32,-5.192);
    }
    const cable = (points: number[][], thickness: number) => {
        const line = new THREE.CatmullRomCurve3(points.map(([x,y,z]) => new THREE.Vector3(x,y,z)));
        add(edge,new THREE.TubeGeometry(line,48,thickness,8));
    };
    cable([[-.078,1.39,-5.192],[-.071,1.36,-5.37],[-.103,1.24,-5.402],[-.18,1.113,-5.423],
        [-.266,1.05,-5.47],[-.29,.98,-5.56],[-.244,.035,-5.63],[-.221,.008,-5.89]],.006);
    cable([[.31,1.32,-5.192],[.314,1.3,-5.33],[.255,1.14,-5.383],[.3,1.078,-5.401],
        [.427,1.111,-5.408],[.45,1.115,-5.355]],.004);
    for (const [material,parts] of batches) {
        const body = new THREE.Mesh(mergeBufferGeometries(parts),material);
        body.castShadow = body.receiveShadow = true;
        display.add(body);
    }
    const plane = new THREE.PlaneGeometry(screen.width,screen.height);
    const opening = new THREE.Mesh(plane,new THREE.MeshBasicMaterial({
        transparent:true,color:0x000000,opacity:0,blending:THREE.NoBlending,toneMapped:false,
    }));
    opening.position.copy(screen.center);
    opening.renderOrder = 4;
    display.add(opening);
    // The window reflection travels across the glass with the viewing angle.
    const glass = new THREE.Mesh(plane,new THREE.ShaderMaterial({
        transparent:true, depthWrite:false, toneMapped:false,
        uniforms: { shine:{value:0}, evening:{value:0} },
        vertexShader: `
            varying vec3 eye;
            void main(){
                eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
                gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`,
        fragmentShader: `
            varying vec3 eye;
            uniform float shine, evening;
            void main(){
                vec3 view=normalize(eye);
                float grazing=pow(1.-clamp(view.z,0.,1.),3.);
                float windowLight=smoothstep(.26,.56,view.x)*(1.-smoothstep(.58,.82,view.x));
                float amount=(.06+.54*windowLight+grazing)*(1.-.84*evening);
                gl_FragColor=vec4(vec3(.84,.93,1.),shine*amount);
            }`,
    }));
    glass.position.copy(screen.center);
    glass.position.z += .0006;
    glass.renderOrder=5;
    display.add(glass);
    return {display, glass};
}
