import * as THREE from 'three';
import { windows } from './shell';

// A soft canopy mask evaluated in the window plane. Leaves are clustered
// on twigs rather than distributed as independent spots on each surface.
function canopyMask() {
    const c = document.createElement('canvas');
    c.width = 768; c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = 'white';
    g.fillRect(0,0,c.width,c.height);
    let seed = 132;
    const rand = () => (seed = Math.imul(16807,seed) >>> 0)/4294967296;
    g.fillStyle = '#131313ab';
    for (let branch=0; branch<45; branch++) {
        const x = rand()*768, y = rand()*512;
        const a = rand()*5.2;
        for(let i=0;i<94;i++) {
            const t = rand()*139;
            const dx = Math.cos(a)*t + (rand()-.5)*68;
            const dy = Math.sin(a)*t + (rand()-.5)*78;
            g.beginPath();
            g.ellipse(x+dx,y+dy,4+rand()*9,2+rand()*4,a+rand()*2.8,0,Math.PI*2);
            g.fill();
        }
    }
    // Deterministic separable penumbra, including browsers without ctx.filter.
    const data = g.getImageData(0,0,c.width,c.height).data;
    const count = c.width*c.height;
    const mask = new Uint8Array(count);
    for (let i=0; i<count; ++i) mask[i] = data[4*i];
    for (let pass=0; pass<3; ++pass) {
        for (const stride of [1,c.width]) {
            const source = mask.slice();
            for (let i=4*stride;i<count-4*stride;++i) {
                let sum = 0;
                for(let j=-4;j<=4;j++) sum += source[i+j*stride];
                mask[i] = sum / 9;
            }
        }
    }
    for (let i=0; i<count; i++) data[4*i] = mask[i];
    const texture = new THREE.DataTexture(data,c.width,c.height,THREE.RGBAFormat);
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
}

export function atmosphere(root: THREE.Group, evening: {value:number}, compact: boolean) {
    const clock = {value:0};
    const canopy = {value:canopyMask()};
    const scatter = {value:compact ? 0 : 1};
    const uniforms = {uDusk:evening, studioTime:clock, treeMask:canopy, scatter,
        windowBays:{value:new THREE.Vector3().fromArray(windows.bays)}};
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

    // Project a common light field from the west wall through the whole room.
    // Keep the lamp, screen and bounced light independent of the sun mask.
    // The sun is cached. Filter its depth comparisons on texel centres with
    // weights continuous across texel boundaries, even in a desk close-up.
    const taps = compact ? 1 : 2;
    const sunlight = `
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
        float windowShadow(sampler2D depths,vec2 size,float bias,float radius,vec4 coord) {
            vec3 hit=coord.xyz/coord.w;
            if (any(lessThan(hit.xy,vec2(0.))) || any(greaterThan(hit,vec3(1.)))) return 1.;
            vec2 centre=hit.xy*size;
            vec2 nearest=floor(centre)+.5;
            float sum=0., total=0.;
            for (int y=-${taps}; y<=${taps}; y++) {
                for (int x=-${taps}; x<=${taps}; x++) {
                    vec2 tap=nearest+vec2(float(x),float(y));
                    vec2 d=(tap-centre)/radius;
                    vec2 weights=max(vec2(0.),1.-d*d);
                    float w=weights.x*weights.y;
                    total+=w;
                    sum+=w*texture2DCompare(depths,tap/size,hit.z+bias);
                }
            }
            return sum/total;
        }
        #endif`;
    const light = THREE.ShaderChunk.lights_fragment_begin
        .replace('getShadow( directionalShadowMap','windowShadow( directionalShadowMap').replace(
        'getDirectionalLightInfo( directionalLight, geometry, directLight );',`
        getDirectionalLightInfo( directionalLight, geometry, directLight );
        vec3 wp = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
        vec2 win = wp.zy + (wp.x + 2.775) * vec2(.68125,.5325);
        vec2 breeze = vec2(sin(studioTime*.54+win.x*2.4),cos(studioTime*.67+win.y*2.1));
        float mottling = texture2D(treeMask,(win + vec2(6.72,.18)) / vec2(7.6,4.85) + .002*breeze).r;
        directLight.color *= (.32+.68*mottling) * (1.-.43*smoothstep(1.1,3.4,wp.x));`);
    function shade(mat: THREE.MeshStandardMaterial) {
        if (mat.name === 'PothosLeaf') mat.defines = {...mat.defines, POTHOS_LEAF: 1};
        mat.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, uniforms);
            shader.fragmentShader = `
                uniform float uDusk, studioTime, scatter;
                uniform sampler2D treeMask;
                uniform vec3 windowBays;
                #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
                    uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
                #endif
            ` + shader.fragmentShader
                .replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>\n'+sunlight)
                .replace('#include <lights_fragment_begin>',light)
                .replace('#include <aomap_fragment>', `
                    #include <aomap_fragment>
                    #ifdef USE_AOMAP
                        reflectedLight.directDiffuse *= mix(.21,1.,ambientOcclusion);
                        reflectedLight.directSpecular *= mix(.4,1.,ambientOcclusion);
                    #endif
                    vec3 p = cameraPosition - (vec4(vViewPosition,0.) * viewMatrix).xyz;
                    float west = exp(-.61*max(0.,p.x+2.42));
                    float underDesk = (1.-smoothstep(.59,.92,p.y))*
                        (1.-smoothstep(1.19,1.59,abs(p.x)))*
                        (1.-smoothstep(.4,.9,abs(p.z+4.94)));
                    float wall = smoothstep(0.,.85,p.y) * (1.-smoothstep(2.38,4.,p.y));
                    float reach = (.35+1.28*west+.19*wall)*(1.-.69*underDesk);
                    vec3 bounce = p - vec3(-1.12,1.12,-5.1);
                    float bouncePower = .48 / (.36+dot(bounce,bounce));
                    vec3 indirect = mix(vec3(1.),vec3(.34,.49,.79),uDusk)
                        + vec3(1.48,.83,.24)*bouncePower*uDusk;
                    reflectedLight.indirectDiffuse *= reach * indirect;
                    float shelf = smoothstep(.69,1.31,p.x) * smoothstep(5.43,6.12,-p.z);
                    // Soft return off the pale wall reaches the front of the
                    // bookcase. Keep recesses dark and paper edges distinct.
                    vec3 n = inverseTransformDirection(normal,viewMatrix);
                    #ifdef POTHOS_LEAF
                        // Broad transmitted light from the west bays. Keep the
                        // underside a little warmer and let the vein relief show.
                        float backlit = smoothstep(-.12,.94,dot(-n,vec3(-.82,.39,.41)));
                        vec3 through = diffuseColor.rgb * vec3(.26,.32,.095);
                        reflectedLight.indirectDiffuse += through*(.13+.87*backlit)*(1.-.92*uDusk);
                        if (!gl_FrontFacing) reflectedLight.directSpecular *= .34;
                    #endif
                    float front = .32 + .68*max(0.,dot(n,vec3(-.56,.27,.78)));
                    vec3 fill = mix(vec3(.15,.118,.084),vec3(.121,.089,.075),uDusk);
                    reflectedLight.indirectDiffuse += shelf * diffuseColor.rgb * fill * front;
                    float bounceLight = 1./(1.+dot(bounce,bounce)*3.6);
                    reflectedLight.indirectDiffuse += uDusk*bounceLight*vec3(.23,.097,.04)*diffuseColor.rgb;
                    // The prefiltered environment lights from above. Catch
                    // the tall west openings on vertical metal and glaze too.
                    if (material.roughness < .56) {
                        vec3 ray = reflect(normalize(p-cameraPosition),n);
                        float t = (p.x - (${windows.frameX}))/max(.025,-ray.x);
                        vec2 hit = p.zy + t*ray.zy;
                        vec3 span = abs(hit.x-windowBays);
                        float edge = min(span.x,min(span.y,span.z));
                        float blur = .055 + material.roughness * material.roughness * max(1.,t);
                        float pane = 1.-smoothstep(.75-blur,.75+blur,edge);
                        pane *= 1.-smoothstep(1.15-blur,1.15+blur,abs(hit.y-1.93));
                        float gloss = 1.-smoothstep(.12,.56,material.roughness);
                        reflectedLight.indirectSpecular += material.specularColor * vec3(.77,.87,1.)
                            * (.82*pane*gloss*smoothstep(.24,.56,-ray.x));
                    }
                    reflectedLight.indirectSpecular *= mix(vec3(.9),vec3(.22,.28,.43),uDusk);
                `)
                .replace('#include <output_fragment>', `
                    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
                        // Integrate the cached sun shadow along the actual view
                        // ray, ending at the material. No screen-space halos.
                        float air = (1.-uDusk) * scatter;
                        if (air > .05 && p.x < .35) {
                            vec3 eye = (directionalShadowMatrix[0]*vec4(cameraPosition,1.)).xyz;
                            vec3 ray = vDirectionalShadowCoord[0].xyz - eye;
                            float seed = fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
                            float amount = 0.;
                            for (int i=0; i<16; ++i) {
                                vec3 q = eye + ray*((float(i)+seed)*.0625);
                                amount += texture2DCompare(directionalShadowMap[0], q.xy, q.z);
                            }
                            float strength = air * amount * .00114 * min(5.,length(vViewPosition));
                            outgoingLight += vec3(1.,.704,.381) * strength * pow(west,.87) * (1.-smoothstep(-1.,.34,p.x)) * smoothstep(-.18,1.31,p.y);
                        }
                    #endif
                    #include <output_fragment>
                `);
        };
    }

    const particles = new Float32Array((compact ? 76 : 220)*3);
    for (let i=0; i<particles.length; i+=3) {
        particles[i] = -2.49 + 2.35 * Math.abs(Math.sin(i*23.43));
        particles[i+1] = .5 + Math.abs(2.6*Math.cos(i*93.52));
        particles[i+2] = -6.23 + Math.abs(3.1*Math.sin(i*61.31));
    }
    const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position',
        new THREE.BufferAttribute(particles,3)),new THREE.ShaderMaterial({
        uniforms:{studioTime:clock,uDusk:evening}, transparent:true, depthWrite:false,
        vertexShader:`
            uniform float studioTime,uDusk;
            varying float sparkle;
            void main(){
                vec3 p = position;
                float phase = p.y*10. + p.z;
                p.xy += .08 * vec2(sin(studioTime*.29 + phase),cos(studioTime*.39+phase));
                vec4 mv = modelViewMatrix*vec4(p,1.);
                sparkle = (.18+.13*sin(phase+studioTime*.8))*(1.-.89*uDusk)*smoothstep(.7,2.,-mv.z);
                gl_PointSize = clamp(4.2/max(.15,-mv.z),1.,2.5);
                gl_Position=projectionMatrix*mv;
            }`,
        fragmentShader:`
            varying float sparkle;
            void main(){gl_FragColor=vec4(1.,.902,.73,sparkle*(1.-smoothstep(.1,.51,length(gl_PointCoord-.5))));}`,
    }));
    dust.raycast = () => {};
    dust.visible = !motion.matches;
    root.add(dust);

    // The paper-thin bloom is local to the diffuser and depth tested,
    // so the lamp can disappear behind a foreground object or the door.
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.17,1.02),new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { evening },
        vertexShader: `
            varying vec2 coords;
            void main() {
                coords = uv - .5;
                vec4 centre = modelViewMatrix * vec4(0.,0.,0.,1.);
                centre.xy += position.xy;
                gl_Position = projectionMatrix * centre;
            }`,
        fragmentShader: `
            varying vec2 coords;
            uniform float evening;
            void main(){
                float light = max(0.,exp(-dot(coords,coords) * 17.)-.018);
                gl_FragColor = vec4(1.,.54,.19,light*.26*evening);
            }`,
    }));
    glow.position.set(-1.16,1.361,-5.23);
    glow.raycast = () => {};
    glow.renderOrder = 3;
    root.add(glow);
    const steam = new THREE.Mesh(new THREE.PlaneGeometry(.16,.26),new THREE.ShaderMaterial({
        uniforms:{studioTime:clock}, transparent:true,depthWrite:false,side:THREE.DoubleSide,
        vertexShader:`varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`
          varying vec2 v;
          uniform float studioTime;
          void main(){
            float t = studioTime*1.27;
            float wave = sin(10.*v.y-t)*.08 + sin(17.*v.y-t*.63)*.033;
            float wisp = exp(-pow(abs(v.x-.6+wave)*8.,2.)) + .73*exp(-pow(abs(v.x-.36-wave)*9.,2.));
            float opacity = (.058+.026*sin(18.*v.y-t))*wisp*(1.-v.y)*smoothstep(.0,.11,v.y);
            gl_FragColor=vec4(1.,.983,.94,opacity);
          }`,
    }));
    steam.raycast = () => {};
    steam.position.set(-1.214,1.17,-4.643);
    steam.visible = !motion.matches;
    root.add(steam);
    return {
        shade, canopy,
        update(time: number, quality: number) {
            if (!motion.matches) clock.value = time*.001;
            scatter.value = compact || quality < .83 ? 0 : 1;
        },
    };
}
