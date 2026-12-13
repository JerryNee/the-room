import * as THREE from 'three';
import TWEEN from '@tweenjs/tween.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { appFromHash, desktopLink, RoomChrome, showFallback, type RoomApp } from './RoomChrome';
import { CAMERA_POSES, frameScene, portraitLayout, studioViews, type CameraPose } from './framing';
import { EntryDoor } from '../studio/EntryDoor';
import { Monitor } from '../studio/monitor';
import { RoomSound } from '../studio/sound';
import { createStudio } from '../studio/studio';

const labels = {
    door: 'Enter room', computer: 'Open computer', photos: 'Photos', music: 'Music Disk',
    light: 'Change lighting', projects: 'Projects', about: 'About me', detail: 'Look closer',
};
type Hit = keyof typeof labels;
type View = 'entry' | 'entering' | 'desk' | 'moving' | 'computer';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const smooth = (t: number, a = 0, b = 1) => THREE.MathUtils.smootherstep(t, a, b);

export default class SpatialPortfolio {
    private readonly renderer = new THREE.WebGLRenderer({
        antialias: true, alpha: true, stencil: true, powerPreference: 'high-performance',
    });
    private readonly scene = new THREE.Scene();
    private readonly camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, .026, 90);
    private readonly target = new THREE.Vector3();
    private readonly orbit = new OrbitControls(this.camera, this.renderer.domElement);
    private readonly portrait = matchMedia(portraitLayout);
    private readonly ui = new RoomChrome();
    private readonly display = new Monitor();
    private readonly audio = new RoomSound();
    private readonly ray = new THREE.Raycaster();
    private readonly drift = new THREE.Vector2();
    private readonly pointer = new THREE.Vector2();
    private readonly door: EntryDoor;
    private studio: ReturnType<typeof createStudio>;
    private state: View = 'entry';
    private views = studioViews(innerWidth / innerHeight);
    private view = 0;
    private doorWeight = 1;
    private deskWeight = 0;
    private ready = false;
    private requested = false;
    private fallback = false;
    private dirty = true;
    private evening = false;
    private readonly lightMix = {value: 0};
    private timeTween?: {stop: () => void};
    private travel?: {stop: () => void};
    private expanded = false;
    private openingApp = false;
    private hovered: Hit | null = null;
    private music = false;
    private keyPress = {value: 0};
    private keyTween?: { stop: () => void };
    private hintTimer = 0;
    private lastFrame = 0;
    private quality = 1;
    private slowFrames = 0;
    private previousTime = 0;

    constructor() {
        const r = this.renderer;
        r.domElement.className = 'v2-canvas';
        r.autoClear = false;
        r.setClearColor(0,0);
        r.outputEncoding = THREE.sRGBEncoding;
        r.toneMapping = THREE.ACESFilmicToneMapping;
        r.shadowMap.enabled = true;
        r.shadowMap.type = THREE.PCFShadowMap;
        r.shadowMap.autoUpdate = false;
        document.getElementById('webgl')!.appendChild(r.domElement);
        Object.assign(this.orbit, {
            enabled: false, enableDamping: true, dampingFactor: .084, enablePan: false,
            minPolarAngle: .98, maxPolarAngle: 1.64, minDistance: 1.46,
            maxDistance: 3.85, minAzimuthAngle: -.595, maxAzimuthAngle: .96,
        });
        this.orbit.target.copy(this.views[0].target);
        const generator = new THREE.PMREMGenerator(r);
        const environment = new RoomEnvironment();
        this.scene.environment = generator.fromScene(environment, .04).texture;
        generator.dispose();
        environment.traverse(o => {
            if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); }
        });
        this.door = new EntryDoor(this.scene.environment);
        this.door.ready.then(() => { this.dirty = true; }, () => this.fail());
        this.snap(CAMERA_POSES.entry);
        this.bind();
        this.resize();
        this.animate(performance.now());
        if (appFromHash()) this.ui.setEntering(true);
        requestAnimationFrame(() => this.prepare().catch((error) => {
            console.warn('Could not prepare studio',error);
            this.fail();
        }));
    }

    private async prepare() {
        const {frame,root} = this.display;
        const osReady = new Promise<void>(resolve => {
            window.addEventListener('message', event => {
                if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
                switch (event.data?.type) {
                    case 'os:ready':
                        frame.classList.add('is-loaded');
                        this.syncSound();
                        resolve();
                        break;
                    case 'os:music':
                        this.music = Boolean(event.data.playing);
                        this.dirty = true;
                        break;
                    case 'os:unmute':
                        if (this.audio.muted) this.toggleSound();
                        break;
                }
            });
        });
        frame.addEventListener('load', () => {
            const win = frame.contentWindow;
            if (!win) return;
            this.audio.monitor(win);
            win.addEventListener('keydown', e => {
                if (e.key === 'Escape' && !e.repeat) setTimeout(() => {
                    if (!e.defaultPrevented) this.back();
                });
            });
        });
        root.appendChild(frame);
        const timeout = window.setTimeout(() => this.fail(), 35000);
        const textures = new Promise<void>(resolve => {
            const manager = THREE.DefaultLoadingManager;
            const prev = manager.onLoad;
            manager.onLoad = () => { manager.onLoad = prev; prev?.(); resolve(); };
            this.studio = createStudio(this.scene,this.display.compact.matches);
        });
        await Promise.all([this.door.ready, textures]);
        this.targets();
        // Warm shaders, static sun and lamp shadows before the first slit
        // opens. The door pass replaces this frame before it is presented.
        const r = this.renderer;
        r.shadowMap.needsUpdate = true;
        r.clear();
        r.render(this.scene,this.camera);
        this.door.render(r,this.camera);
        await osReady;
        window.clearTimeout(timeout);
        if (this.fallback) return;
        this.studio.setTime(this.lightMix.value);
        this.ready = true;
        const app = appFromHash();
        if (app) {
            this.finishArrival();
            this.focus(app,false,true);
        } else if (this.requested) this.enter();
    }

    private fail() {
        if (this.fallback) return;
        this.fallback = true;
        if (!this.audio.muted) this.audio.toggle(false);
        showFallback();
        const app = appFromHash();
        if (app) location.replace(desktopLink(app));
        else if (this.requested || this.state !== 'entry') location.assign('/os/');
    }

    private targets() {
        const map: Record<string,Hit> = {
            Display:'computer', MacStudioModel:'computer', KeyboardModel:'computer', MouseModel:'computer',
            StudioLamp:'light', Radio:'music', Rangefinder:'photos', JapanPrints:'photos',
            FujiPrint:'photos', Photograph:'photos', Sketchbook:'projects', Coffee:'detail',
            TeakCabinet:'about', WritingPad:'detail',
        };
        this.studio.root.traverse(obj => {
            if (map[obj.name]) obj.userData.action = map[obj.name];
        });
    }

    private bind() {
        const {ui,renderer:{domElement:canvas}} = this;
        ui.enter.onclick = e => {
            if (this.fallback || e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            this.enter();
        };
        ui.sound.onclick = () => this.toggleSound();
        ui.light.onclick = () => this.toggleTime();
        ui.back.onclick = () => this.back();
        ui.orbit.onclick = () => this.toggleOrbit();
        ui.inspect.onclick = () => this.inspect((this.view + 1) % this.views.length);
        this.ui.previous.onclick = () => this.inspect(this.view - 1);
        this.ui.home.onclick = () => this.inspect(0);
        ui.expand.onclick = () => this.enableDisplay(true,!this.expanded);
        document.querySelectorAll<HTMLElement>('#ui [data-app]').forEach(el => {
            el.onclick = e => {
                if (this.fallback || this.state === 'entry' || e.metaKey || e.ctrlKey || e.shiftKey) return;
                e.preventDefault();
                this.focus(el.dataset.app as RoomApp);
            };
        });
        canvas.addEventListener('webglcontextlost', () => this.fail());
        canvas.addEventListener('pointerleave', () => {
            this.pointer.set(0,0);
            this.hover(null);
        });
        canvas.addEventListener('pointermove', event => {
            if (event.pointerType === 'touch' || this.orbit.enabled) return;
            this.pointer.copy(this.ndc(event));
            this.hover(this.hit(event));
            ui.label.style.left = Math.min(innerWidth-160,event.clientX) + 'px';
            ui.label.style.top = Math.min(innerHeight-70,event.clientY) + 'px';
        });
        canvas.addEventListener('click', event => {
            const hit = this.hit(event);
            if (hit === 'door') this.enter();
            else if (hit === 'light') this.toggleTime();
            else if (hit === 'detail') this.inspect(this.view ? 0 : this.ndc(event).x > -.3 ? 5 : 1);
            else if (hit) this.focus(hit);
        });
        window.addEventListener('resize', () => this.resize());
        this.display.compact.addEventListener('change', () => {
            if (this.state === 'computer') this.enableDisplay(true,this.display.compact.matches);
            this.resize();
        });
        window.addEventListener('keydown', event => {
            if (event.defaultPrevented || event.repeat || this.fallback) return;
            if (event.key === 'Escape') {
                if (this.orbit.enabled) this.toggleOrbit();
                else if (this.state === 'desk' && this.view) this.inspect(0);
                else this.back();
            }
            if (this.state === 'desk' && this.view && !event.altKey && !event.metaKey) {
                if (event.key === 'ArrowLeft') this.inspect(this.view-1);
                if (event.key === 'ArrowRight') this.inspect((this.view+1) % this.views.length);
            }
            if (event.target !== document.body) return;
            if (event.key === 'Enter' || event.key === ' ') {
                if (this.state === 'entry') this.enter();
                else if (this.state === 'desk') this.focus('computer');
            }
        });
        window.addEventListener('popstate', () => {
            const app = appFromHash();
            if (!this.ready || this.state === 'entering') return;
            if (app) this.focus(app,false);
            else if (this.state === 'computer' || this.openingApp) this.back(false);
        });
    }

    private ndc(e: MouseEvent) {
        return new THREE.Vector2(e.clientX / innerWidth*2-1,1-e.clientY / innerHeight*2);
    }

    private hit(e: MouseEvent): Hit | null {
        if (this.orbit.enabled || (this.state !== 'entry' && this.state !== 'desk')) return null;
        this.ray.setFromCamera(this.ndc(e),this.camera);
        if (this.state === 'entry') return this.ray.intersectObjects(this.door.objects,false).length ? 'door' : null;
        let obj = this.ray.intersectObject(this.studio.root,true)[0]?.object;
        while (obj) {
            if (obj.userData.action) return obj.userData.action;
            obj = obj.parent;
        }
        return null;
    }

    private hover(hit: Hit | null) {
        if (this.hovered === hit) return;
        if (this.state === 'entry') this.door.setHover(hit === 'door',reduced.matches);
        if (!reduced.matches && (hit === 'computer' || this.hovered === 'computer')) {
            this.keyTween?.stop();
            this.keyTween = new TWEEN.Tween(this.keyPress).to({ value: hit === 'computer' ? .54 : 0 },160)
                .easing(TWEEN.Easing.Cubic.Out).start();
        }
        this.hovered = hit;
        document.body.classList.toggle('door-hover', hit === 'door');
        this.renderer.domElement.style.cursor = hit ? 'pointer' : this.orbit.enabled ? 'grab' : '';
        this.ui.label.classList.toggle('is-visible', !!hit && hit !== 'door');
        if (hit) this.ui.label.textContent = labels[hit];
        this.dirty = true;
    }

    private hint(text: string) {
        clearTimeout(this.hintTimer);
        this.ui.hint.textContent = text;
        this.ui.hint.classList.toggle('is-visible', Boolean(text));
        this.hintTimer = window.setTimeout(() => this.ui.hint.classList.remove('is-visible'),2300);
    }

    private syncSound() {
        this.display.post({type:'room:mute',muted:this.audio.muted});
        this.ui.setSound(!this.audio.muted);
    }

    private toggleSound() {
        this.audio.toggle(this.state !== 'entry');
        this.syncSound();
    }

    private toggleTime() {
        this.evening = !this.evening;
        this.ui.setEvening(this.evening);
        this.timeTween?.stop();
        this.timeTween = new TWEEN.Tween(this.lightMix)
            .to({value:this.evening ? 1 : 0},reduced.matches ? 1 : 1240)
            .easing(TWEEN.Easing.Sinusoidal.InOut)
            .onUpdate(({value}) => {
                if (this.doorWeight || this.state === 'entering') this.door.setEvening(value);
                this.studio?.setTime(value);
                this.dirty = true;
            }).start();
    }

    private snap(pose: CameraPose) {
        this.camera.position.copy(pose.position);
        this.target.copy(pose.target);
        this.dirty = true;
    }

    private move(duration: number, step: (t: number) => void, finish: () => void) {
        this.travel?.stop();
        this.hover(null);
        this.pointer.set(0,0);
        this.drift.set(0,0);
        this.travel = new TWEEN.Tween({t:0}).to({t:1},reduced.matches ? 1 : duration)
            .onUpdate(({t}) => { step(t); this.dirty = true; })
            .onComplete(() => {
                this.travel = undefined;
                finish();
                this.dirty = true;
            }).start();
    }

    private enter() {
        if (this.state !== 'entry' || this.fallback) return;
        this.requested = true;
        this.ui.setEntering(true);
        if (!this.ready) return;
        this.audio.open();
        this.ui.setView('transition');
        const origin = this.camera.position.clone(), aim = this.target.clone();
        this.display.frame.style.opacity = '1';
        this.move(2940, t => {
            // Centre on the aperture first. Don't truck right until the
            // camera is past the hinge, including on wide landscape displays.
            const destination = this.views[0];
            this.door.setOpen(Math.min(1, t / .506));
            this.doorWeight = 1 - smooth(t,.05,.48);
            const forward = smooth(t,.106,1);
            const lateral = smooth(t,.618,1);
            this.camera.position.set(
                origin.x * (1 - smooth(t,0,.57)) + destination.position.x * lateral,
                THREE.MathUtils.lerp(origin.y,destination.position.y,forward),
                THREE.MathUtils.lerp(origin.z,destination.position.z,forward));
            this.target.lerpVectors(aim,destination.target,smooth(t,0,.785));
            this.target.x = THREE.MathUtils.lerp(aim.x,destination.target.x,lateral);
            this.deskWeight = smooth(t,.58,1);
        },() => {
            this.finishArrival();
            this.audio.arrive();
            const app = appFromHash();
            if (app) this.focus(app,false);
        });
        this.state = 'entering';
    }

    private finishArrival() {
        this.state = 'desk';
        this.doorWeight = 0;
        this.deskWeight = 1;
        this.snap(this.views[0]);
        this.display.frame.style.opacity = '1';
        this.door.dispose();
        this.ui.setEntering(false);
        this.ui.setView('desk');
    }

    private transition(destination: () => CameraPose, weight: number, ms: number,
        finish: () => void, arc = 0) {
        const position = this.camera.position.clone(), aim = this.target.clone(), zoom = this.deskWeight;
        this.state = 'moving';
        this.hint('');
        this.move(ms,t => {
            const p = destination(), f = smooth(t);
            this.camera.position.lerpVectors(position,p.position,f);
            this.camera.position.y += arc * Math.sin(Math.PI*f);
            this.target.lerpVectors(aim,p.target,f);
            this.deskWeight = THREE.MathUtils.lerp(zoom,weight,f);
        },finish);
    }

    private inspect(index: number) {
        if (this.state !== 'desk') return;
        this.stopOrbit();
        if (index<0 || index>=this.views.length) return;
        const arc = this.view === 4 || index === 4 ? .36 : .085;
        this.view = index;
        this.ui.detail(index);
        this.transition(() => this.views[index], index ? 0 : 1, index ? 1350 : 1060,() => {
            this.state = 'desk';
            this.hint(['','Café Hours','The Quad','Japan','On the shelf','Workbench'][index]);
        },arc);
    }

    private stopOrbit() {
        this.orbit.enabled = false;
        this.ui.orbit.setAttribute('aria-pressed','false');
        this.renderer.domElement.style.cursor = '';
    }

    private toggleOrbit() {
        if (this.state !== 'desk') return;
        if (this.orbit.enabled) return this.inspect(0);
        this.view = 0;
        this.ui.detail(0);
        this.ui.orbit.setAttribute('aria-pressed','true');
        this.transition(() => this.views[0], 1, 700, () => {
            this.state = 'desk';
            this.orbit.target.copy(this.target);
            this.orbit.enabled = true;
            this.renderer.domElement.style.cursor = 'grab';
            this.hint('Drag to look around · Pinch or scroll to zoom');
        },.12);
    }

    private enableDisplay(active: boolean, expand = false) {
        this.expanded = active && expand;
        this.display.enable(active,this.expanded);
        this.ui.setExpanded(this.expanded);
        this.dirty = true;
    }

    private focus(app: RoomApp, push = true, instant = false) {
        this.stopOrbit();
        this.view = 0;
        this.ui.detail(0);
        this.ui.setView('transition');
        this.openingApp = true;
        if (push) history.pushState({roomFocus:app},'','#'+app);
        this.transition(() => this.display.pose(this.camera), 0, instant ? 1 : 1070, () => {
            this.openingApp = false;
            this.state = 'computer';
            this.ui.setView('computer');
            this.enableDisplay(true,this.display.compact.matches);
            this.display.open(app);
        });
    }

    private back(updateHistory = true) {
        if (this.state !== 'computer' && !this.openingApp) return;
        this.openingApp = false;
        this.enableDisplay(false);
        this.ui.setView('transition');
        if (updateHistory && location.hash) {
            if (history.state?.roomFocus) history.back();
            else history.replaceState({},'',location.pathname + location.search);
        }
        this.transition(() => this.views[0],1,945,() => {
            this.state = 'desk';
            this.ui.setView('desk');
            this.ui.launch.focus({preventScroll:true});
        });
    }

    private resize() {
        this.camera.aspect = innerWidth / innerHeight;
        this.views = studioViews(this.camera.aspect);
        if (this.state === 'computer') this.snap(this.display.pose(this.camera));
        if (this.state === 'desk' && !this.orbit.enabled) this.snap(this.views[this.view]);
        this.display.resize();
        this.resolution();
    }

    private resolution() {
        const r = this.renderer;
        const budget = this.display.compact.matches ? 1.32e6 : 3.35e6;
        const dpr = Math.min(2, devicePixelRatio, Math.sqrt(budget / (innerWidth * innerHeight)));
        r.setDrawingBufferSize(innerWidth, innerHeight, dpr * this.quality);
        r.domElement.style.width = innerWidth + 'px';
        r.domElement.style.height = innerHeight + 'px';
        this.dirty = true;
    }

    private updateCamera(dt: number) {
        if (this.orbit.enabled) {
            const changed = this.orbit.update();
            this.target.copy(this.orbit.target);
            return changed;
        }
        if (this.travel || this.state === 'computer' || reduced.matches) return false;
        if (this.drift.distanceToSquared(this.pointer) < .000001) return false;
        this.drift.lerp(this.pointer,1 - Math.exp(-dt*.005));
        const entry = this.state === 'entry';
        const pose = entry ? CAMERA_POSES.entry : this.views[this.view];
        this.snap(pose);
        const amount = entry ? .126 : this.view ? .036 : .104;
        this.camera.position.x += amount * this.drift.x;
        this.camera.position.y += amount * this.drift.y * .53;
        this.target.x += amount * this.drift.x * .14;
        return true;
    }

    private animate = (time: number) => {
        if (this.fallback) return;
        requestAnimationFrame(this.animate);
        if (document.hidden) return;
        const dt = Math.min(100,time-this.previousTime);
        this.previousTime = time;
        const tweening = TWEEN.update(time);
        const moving = this.updateCamera(dt);
        if (!moving && !this.dirty && !tweening &&
            (this.state !== 'desk' || reduced.matches || time-this.lastFrame < 32.5)) return;
        // Only sample continuous motion. The lower idle cadence, hidden
        // tabs and a single texture upload must not drive the quality tier.
        if ((moving || this.travel) && this.state !== 'entry') {
            this.slowFrames = dt > 38 ? this.slowFrames + 1 : Math.max(0,this.slowFrames-1);
            if (this.slowFrames > 24 && this.quality > .73) {
                this.quality *= .86;
                this.slowFrames = 0;
                this.resolution();
            }
        }
        this.lastFrame = time;
        this.dirty = false;
        const c = this.camera, r = this.renderer;
        frameScene(c,innerWidth,innerHeight,this.portrait.matches,this.doorWeight,this.deskWeight);
        c.lookAt(this.target);
        c.updateMatrixWorld();
        if (this.state !== 'entry') {
            this.display.project(c);
            this.studio.animate(reduced.matches ? 0 : time,this.quality,this.keyPress.value);
            const {glass,dial} = this.studio;
            const dist = c.position.distanceTo(glass.position);
            glass.material.uniforms.shine.value = this.hovered === 'computer' ? 0 : .065*smooth(dist,1.38,3.5);
            if (dial) dial.emissiveIntensity = this.hovered === 'music' ? 1.8 :
                this.music ? 1.24 + (reduced.matches ? 0 : .29*Math.sin(time*.004)) : .19;
        }
        if (this.state === 'entry') this.door.render(r,c);
        else if (this.state === 'entering') this.door.render(r,c,this.scene);
        else {
            r.clear();
            r.render(this.scene,c);
        }
    };
}
