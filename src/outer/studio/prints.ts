import * as T from 'three';
import { keepsake } from './keepsake';
import { photographs } from './photographs';
import type { createStudio } from './studio';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const { clamp, lerp, smootherstep } = T.MathUtils;
const handoff = .36;

interface Mount {
    part: T.Object3D;
    clip: T.Object3D;
    toMount: T.Matrix4;
    center: T.Vector3;
    angle: number;
    model?: ReturnType<typeof keepsake>;
}
interface Held {
    index: number;
    card: ReturnType<typeof keepsake>;
    origin: T.Vector3;
    direction: T.Quaternion;
    restWorld: T.Matrix4;
    parentInverse: T.Matrix4;
    fromCenter: T.Matrix4;
    start: number;
    from: number;
    goal: number;
    lift: number;
    turn: number;
    target: number;
    dragBase?: number;
    tilt: T.Vector2;
}

// Keep the window pattern attached to the paper as it fades. Sampling at the
// moving position would sweep several window bars over it in a few frames.
// Project the real pose first, then use the mount for shadow and bounce light.
function mountLighting(part: T.Object3D) {
    const toMount = new T.Matrix4();
    part.traverse(mesh => {
        if (!(mesh instanceof T.Mesh && mesh.material instanceof T.MeshStandardMaterial)) return;
        const surface = mesh.material;
        // Brass and walnut also occur on fixed furniture. Isolate the uniform.
        mesh.material = surface.clone();
        mesh.material.onBeforeCompile = (shader: T.Shader, renderer: T.WebGLRenderer) => {
            surface.onBeforeCompile(shader, renderer);
            shader.uniforms.toMount = { value: toMount };
            shader.vertexShader = 'uniform mat4 toMount;\n' + shader.vertexShader.replace(
                '#include <worldpos_vertex>', `
                #include <worldpos_vertex>
                #ifdef USE_SHADOWMAP
                    worldPosition = toMount * worldPosition;
                    vViewPosition = -(viewMatrix * worldPosition).xyz;
                #endif`,
            );
        };
    });
    return toMount;
}

// A transparent foreground lets the print stay sharp while the room and
// same-origin monitor behind it soften together. Only allocate it on pickup.
export class Prints {
    private readonly mounts: Mount[];
    private readonly hand = new T.Scene();
    private readonly key = new T.DirectionalLight(0xfff8ed, 0.29);
    private readonly soft = new T.DirectionalLight(0xfff8ef, 0.064);
    private readonly sky = new T.HemisphereLight(0xfffaf4, 0xfff9f2, 0.696);
    private readonly layers: HTMLElement[];
    private readonly lean = new T.Vector2();
    private front?: T.WebGLRenderer;
    private held?: Held;
    private hoverIndex = -1;
    private blur = -1;
    private needsRender = false;

    constructor(
        studio: ReturnType<typeof createStudio>,
        private camera: T.PerspectiveCamera,
        private renderer: T.WebGLRenderer,
    ) {
        this.layers = [renderer.domElement, document.getElementById('css')!];
        this.mounts = photographs.map(({ name, h }) => {
            const clip = studio.root.getObjectByName(name)!;
            const part = clip.getObjectByName('Souvenir') ?? clip;
            const center = new T.Vector3(0, clip === part ? h / 2 : 0, 0);
            return { part, clip, angle: clip.rotation.x, center, toMount: mountLighting(part) };
        });
        this.hand.add(this.key, this.soft, this.sky);
    }

    get active() {
        return !!this.held;
    }

    hit(ray: T.Raycaster, x: number, y: number) {
        let pick = -1,
            best = Infinity;
        this.mounts.forEach(({ part, center, clip }, i) => {
            const screen = part.localToWorld(center.clone()).project(this.camera);
            if (Math.abs(screen.z) > 1) return;
            const distance = Math.hypot(
                x - ((screen.x + 1) * innerWidth) / 2,
                y - ((1 - screen.y) * innerHeight) / 2,
            );
            if (distance < best && (distance < 23 || ray.intersectObject(clip, true).length)) {
                best = distance;
                pick = i;
            }
        });
        return pick;
    }

    onCard(ray: T.Raycaster) {
        return !!this.held && ray.intersectObject(this.held.card.g, true).length > 0;
    }
    hover(index: number) {
        this.hoverIndex = index;
    }

    private prepare() {
        if (this.front) return;
        const front = (this.front = new T.WebGLRenderer({ alpha: true, antialias: true }));
        front.outputEncoding = T.sRGBEncoding;
        front.setClearColor(0, 0);
        const el = front.domElement;
        el.className = 'held-print';
        el.setAttribute('aria-hidden', 'true');
        el.style.cssText = 'position:absolute; inset:0; width:100%; height:100%; pointer-events:none';
        this.renderer.domElement.after(el);
        el.addEventListener('webglcontextlost', () => this.restore());
    }

    resize() {
        if (!this.front || !this.held) return;
        const budget = matchMedia('(pointer: coarse)').matches ? 1.65e6 : 3.8e6;
        this.front.setDrawingBufferSize(
            innerWidth,
            innerHeight,
            Math.min(devicePixelRatio, 2, Math.sqrt(budget / (innerWidth * innerHeight))),
        );
        this.needsRender = true;
    }

    lift(index: number) {
        if (this.held || !this.mounts[index]) return;
        this.prepare();
        const c = this.mounts[index];
        const card = (c.model ??= keepsake(index, c.part));
        this.hover(-1);
        this.hand.add(card.g);
        this.held = {
            index,
            card,
            origin: c.part.localToWorld(c.center.clone()),
            direction: c.part.getWorldQuaternion(new T.Quaternion()),
            restWorld: c.part.matrixWorld.clone(),
            parentInverse: c.part.parent!.matrixWorld.clone().invert(),
            fromCenter: new T.Matrix4().makeTranslation(-c.center.x, -c.center.y, -c.center.z),
            start: performance.now(),
            from: 0,
            goal: 1,
            lift: 0,
            turn: 0,
            target: 0,
            tilt: new T.Vector2(),
        };
        c.part.matrixAutoUpdate = false;
        this.front!.domElement.style.opacity = '0';
        this.front!.domElement.hidden = false;
        this.lean.set(0, 0);
        this.resize();
    }
    drop() {
        const a = this.held;
        if (!a?.goal) return;
        a.start = performance.now();
        a.from = a.lift;
        a.goal = 0;
        a.dragBase = undefined;
        a.turn -= Math.round(a.turn / (2 * Math.PI)) * 2 * Math.PI;
        a.target = 0;
        this.lean.set(0, 0);
        this.needsRender = true;
    }
    private restore() {
        if (!this.held) return;
        this.hand.remove(this.held.card.g);
        const { part, toMount } = this.mounts[this.held.index];
        toMount.identity();
        part.matrixAutoUpdate = true;
        part.updateMatrix();
        part.visible = true;
        this.held = undefined;
        this.front!.domElement.hidden = true;
        this.front!.setDrawingBufferSize(1, 1, 1);
        this.blur = -1;
        for (const el of this.layers) {
            el.style.removeProperty('filter');
            el.style.removeProperty('transform');
        }
        this.renderer.shadowMap.needsUpdate = true;
        this.needsRender = true;
    }
    flip() {
        const a = this.held;
        if (!a?.goal) return;
        a.dragBase = undefined;
        const n = Math.round(a.target / Math.PI);
        a.target = (n % 2 ? n - 1 : n + 1) * Math.PI;
        this.needsRender = true;
    }
    tilt(x: number, y: number) {
        if (this.held?.goal && !reduced.matches) this.lean.set(x, y);
    }
    drag(fraction: number) {
        const a = this.held;
        if (!a?.goal) return;
        a.dragBase ??= a.target;
        if (!reduced.matches) a.target = a.dragBase + clamp(fraction, -1, 1) * Math.PI;
        this.needsRender = true;
    }
    release(direction: number) {
        const a = this.held;
        if (!a?.goal) return;
        a.target = (a.dragBase ?? a.target) + Math.sign(direction) * Math.PI;
        a.dragBase = undefined;
        this.needsRender = true;
    }

    private evening = -1;
    private shade(value: number) {
        if (this.evening === value) return;
        this.evening = value;
        this.sky.color.setHex(0xfffaf4).lerp(new T.Color(0xbac8fc), value);
        this.sky.groundColor.setHex(0xfff9f2).lerp(new T.Color(0xef9470), value);
        this.sky.intensity = 0.696 - value * 0.144;
        this.key.color.setHex(0xfff8ed).lerp(new T.Color(0xff983d), value);
        this.key.intensity = 0.29 + value * 0.165;
        this.needsRender = true;
    }

    private draw(time: number, dt: number) {
        const a = this.held!,
            card = a.card,
            cam = this.camera;
        const f = reduced.matches ? 1 : clamp((time - a.start) / (a.goal ? 715 : 605), 0, 1);
        const previous = a.lift;
        const k = (a.lift = lerp(a.from, a.goal, f * f * f * (f * (f * 6 - 15) + 10)));
        if (!a.goal && f === 1) {
            this.restore();
            return;
        }
        if (
            previous === a.goal && f === 1 &&
            !this.needsRender &&
            a.tilt.distanceToSquared(this.lean) < 0.000001 &&
            Math.abs(a.turn - a.target) < 0.0002
        )
            return;

        // Interpolate inverse distance so apparent size follows the easing
        // curve, including the off-axis view on narrow touch displays.
        const start = a.origin.clone().project(cam);
        const z = -a.origin.clone().applyMatrix4(cam.matrixWorldInverse).z;
        const end = Math.max(
            (card.w * cam.projectionMatrix.elements[0]) / 1.648,
            (card.h * cam.projectionMatrix.elements[5]) / 1.602,
        );
        const arc = Math.sin(k * Math.PI),
            depth = 1 / lerp(1 / z, 1 / end, k);
        const p = new T.Vector3(
            (1 - k) * start.x + arc * 0.037,
            (1 - k) * start.y + arc * (a.index === 3 ? 0.14 : -0.085),
            0.4,
        ).applyMatrix4(cam.projectionMatrixInverse);
        card.g.position.copy(p.multiplyScalar(-depth / p.z).applyMatrix4(cam.matrixWorld));

        a.tilt.lerp(this.lean, reduced.matches ? 1 : 1 - Math.exp(-dt * 0.016));
        a.turn +=
            (a.target - a.turn) *
            (reduced.matches ? 1 : 1 - Math.exp(-dt * (a.dragBase === undefined ? 0.0125 : 0.039)));
        const spring = 0.12 * arc * Math.cos(k * Math.PI);
        const rot = new T.Quaternion().setFromEuler(
            new T.Euler(
                -0.018 + a.tilt.y * 0.105 + spring,
                a.tilt.x * 0.137 - 0.035,
                -0.02 + arc * 0.061 - 0.012 * a.tilt.x,
                'ZXY',
            ),
        );
        card.g.quaternion.copy(a.direction).slerp(cam.quaternion.clone().multiply(rot), k);
        card.g.rotateY(a.turn * k);
        // The mounted geometry stays in the lit room through the first part
        // of the trip. Both renderers use the same pose until the sharp
        // foreground has taken over. Reverse the blend on an interrupted lift.
        const { part, toMount } = this.mounts[a.index];
        // Spread the light change across the slow start of the eased motion.
        const mix = smootherstep(Math.sqrt(k / handoff), .12, 1);
        if (mix < 1 || part.visible) {
            part.visible = mix < 1;
            if (part.visible) {
                card.g.updateMatrix();
                part.matrix.copy(a.parentInverse).multiply(card.g.matrix).multiply(a.fromCenter);
                part.updateMatrixWorld(true);
                toMount.copy(part.matrixWorld).invert().premultiply(a.restWorld);
            }
            this.renderer.shadowMap.needsUpdate = true;
            this.needsRender = true;
        }
        this.front!.domElement.style.opacity = String(mix);
        const focus = clamp((k - handoff) / (1 - handoff), 0, 1);
        card.bow(focus * (0.54 + 0.49 * Math.sin(Math.abs(a.turn)) + 0.24 * a.tilt.x));
        this.key.position.set(-0.82, 0.84, 1.34).applyQuaternion(cam.quaternion);
        this.soft.position.set(0.94, -0.22, 0.89).applyQuaternion(cam.quaternion);
        this.front!.render(this.hand, cam);
        // A cold foreground can spend several frames uploading the original.
        if (a.goal && previous === 0 && !reduced.matches) a.start += Math.max(0, performance.now() - Math.max(time, a.start) - 16);
        // Scaling the background during the blend would double the edges.
        const blur = Math.round(focus * focus * (3 - 2 * focus) * Math.min(10, innerWidth * 0.011) * 10) / 10;
        if (this.blur !== blur) {
            this.blur = blur;
            for (const el of this.layers) {
                el.style.filter = 'blur(' + blur + 'px) brightness(' + (1 - 0.249 * focus) + ')';
                el.style.transform = 'scale(' + (1 + focus * 0.048) + ')';
            }
        }
    }

    update(time: number, dt: number, evening: number) {
        dt = clamp(dt, 1, 64);
        this.mounts.forEach(({ angle, clip }, i) => {
            if (this.held?.index === i) return;
            const wave =
                i < 3 && !reduced.matches && !this.held
                    ? Math.pow(0.5 + 0.5 * Math.cos(time * 0.00076 - 1.17 * i - 1.05), 16) *
                      (0.044 + 0.025 * Math.sin(time * 0.0044 - 1.17 * i))
                    : 0;
            const target =
                angle - ((this.hoverIndex === i && !reduced.matches ? 0.148 : 0) + wave) * (i === 3 ? 0.33 : 1);
            if (Math.abs(clip.rotation.x - target) > 0.00005)
                clip.rotation.x += (target - clip.rotation.x) * (1 - Math.exp(-dt * 0.018));
        });
        if (this.held) {
            this.shade(evening);
            this.draw(time, dt);
        }
        const dirty = this.needsRender;
        this.needsRender = false;
        return dirty;
    }
}
