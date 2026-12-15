import * as THREE from 'three';
import TWEEN from '@tweenjs/tween.js';
import { CafePlayer } from '../../shared/cafe';
import { Hands, type Target } from '../studio/hands';
import { Prints } from '../studio/prints';
import { photographs } from '../studio/photographs';
import { createRadio } from '../studio/radio';
import { createJournal } from '../studio/journal';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { appFromHash, desktopLink, RoomChrome, showFallback, type RoomApp } from './RoomChrome';
import { CAMERA_POSES, frameScene, portraitLayout, studioViews, type CameraPose } from './framing';
import { EntryDoor } from '../studio/EntryDoor';
import { Monitor } from '../studio/monitor';
import { RoomSound } from '../studio/sound';
import { createStudio } from '../studio/studio';

const stops = ['Desk','Coffee','Windows','Photo wall','Bookshelf','Workbench','Radio','Notebook'];
const photoDescriptions = {
    Uji: 'A vermilion torii gate amid deep green foliage.',
    WinterPark: 'A snowboarder in black resting in the snow.',
    Sapporo: 'Friends in yukata watching fireworks from a grassy slope.',
    DeskFrame: 'The curved Apple Park facade above a field of white flowers.',
};
const clamp = THREE.MathUtils.clamp;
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
    private readonly player = new CafePlayer();
    private hands: Hands;
    private prints: Prints;
    private radio: ReturnType<typeof createRadio>;
    private journal: ReturnType<typeof createJournal>;
    private orbiting: 'free' | 'drag' | (CameraPose & {elapsed: number}) | null = null;
    private journalMoving = false;
    private radioUntil = 0;
    private hasPlayed = false;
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
    private monitorWeight = 0;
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
    private hovered: Target | 'door' | null = null;
    private keyPress = {value: 0};
    private keyTween?: { stop: () => void };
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
        window.jerryCafe = this.player;
        // The dial has no elapsed-time display. Audio timeupdate events
        // should not wake up the room while the desktop is in use.
        let station = '';
        this.player.subscribe(() => {
            const {index,playing,muted,level} = this.player;
            const next = [index,playing,muted,level].join('/');
            if (next === station) return;
            station = next;
            if (playing) this.hasPlayed = true;
            if (this.state === 'desk') {
                this.refreshRadio();
                if (this.view === 6 && !this.prints.active) this.ui.announce(this.radioStatus());
            }
        });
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
                        this.display.syncAppearance();
                        frame.classList.add('is-loaded');
                        this.syncSound();
                        resolve();
                        break;
                    case 'os:display':
                        this.syncSound();
                        break;
                    case 'os:room':
                        if (this.state !== 'computer') return;
                        if (event.data.action === 'back') this.back();
                        if (event.data.action === 'expand' && !this.display.compact.matches) this.enableDisplay(true,!this.expanded);
                        if (event.data.action === 'sound') this.toggleSound();
                        break;
                }
            });
        });
        frame.addEventListener('load', () => {
            const win = frame.contentWindow;
            if (!win) return;
            // Chrome can delegate a touch on the thin bezel to the closest
            // iframe control, with client coordinates outside the document.
            win.addEventListener('pointerdown', e => {
                if (this.state !== 'computer' || this.expanded || !e.isPrimary || e.button !== 0) return;
                if (e.clientX >= 0 && e.clientX < win.innerWidth && e.clientY >= 0 && e.clientY < win.innerHeight) return;
                e.preventDefault();
                e.stopPropagation();
                this.back();
            }, true);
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
        this.prints = new Prints(this.studio,this.camera,this.renderer);
        this.radio = createRadio(this.studio,this.player);
        this.journal = createJournal(this.studio);
        this.hands = new Hands(this.renderer.domElement,this.camera,this.studio.root,this.prints,this.radio,{
            ready: () => this.state === 'desk' && !this.fallback,
            view: () => this.view,
            hover: (hit,x,y) => { this.pointer.set(x,y); this.hover(hit); },
            use: hit => this.use(hit),
            orbit: (x,y,z,mouseDrag) => this.orbit(x,y,z,mouseDrag),
            redraw: () => this.refreshRadio(),
        });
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

    private refreshRadio() {
        this.dirty = true;
        this.radioUntil = performance.now() + 340;
    }

    private radioStatus() {
        const {playing, title, muted, level} = this.player;
        const volume = muted ? 'Muted' : 'Volume ' + Math.round(level * 100) + '%';
        return 'Radio. ' + title + (playing ? ' playing. ' : ' paused. ') + volume + '.';
    }

    private controls() {
        const leave = () => this.leaveDetail();
        if (this.prints.active) {
            this.ui.controls({'Turn photograph over':() => this.prints.flip(), 'Put photograph back':leave});
        } else if (this.view === 6) {
            this.ui.controls({
                'Play or pause': () => this.use('body'),
                'Previous track': () => this.player.step(-1),
                'Next track': () => this.player.step(1),
                'Lower volume': () => this.player.volume(-.1),
                'Raise volume': () => this.player.volume(.1),
                'Mute or unmute music': () => this.player.setMuted(!this.player.muted),
                'Back to desk':leave,
            });
        } else if (this.view) {
            this.ui.controls({'Back to desk':leave, 'Next view': () => this.inspect((this.view+1)%stops.length)});
        } else {
            const actions: Record<string,()=>void> = {
                'Open computer': () => this.focus('computer'),
                'Switch lamp': () => this.toggleTime(),
                'Listen to Café Hours': () => this.use('radio'),
            };
            photographs.forEach((photo,i) => { actions['Pick up '+photo.place] = () => this.use(i); });
            stops.forEach((label,i) => { if (i && i!==6) actions['Look closer · '+label] = () => this.inspect(i); });
            actions['Toggle room ambience'] = () => this.toggleSound();
            if (this.orbiting) actions['Return to desk'] = leave;
            this.ui.controls(actions, true);
        }
    }

    private use(hit: Target, remember = true) {
        if (this.state !== 'desk') return;
        if (this.prints.active) {
            if (hit === 'paper') this.prints.flip();
            else this.leaveDetail();
            return;
        }
        if (typeof hit === 'number') {
            this.hover(null);
            this.prints.lift(hit);
            if (remember) history.pushState({roomView:this.view, roomPrint:hit},'');
            this.controls();
            const photo = photographs[hit];
            this.ui.announce(photo.place + ', ' + photo.date + '. ' + photoDescriptions[photo.name] +
                ' Enter to turn over. Escape to return.');
            this.dirty = true;
            return;
        }
        if (hit === 'lamp') return this.toggleTime();
        if (hit === 'radio') {
            // A first deliberate tap starts the radio. Returning to the dial
            // must respect a pause the visitor chose in Music Disk.
            if (!this.hasPlayed && !this.player.playing) this.player.play();
            this.inspect(6);
            return;
        }
        if (hit === 'tune' || hit === 'volume' || hit === 'body') {
            this.radio.press(hit);
            this.refreshRadio();
            return;
        }
        if (hit === 'computer') return this.focus('computer');
        const details = { coffee:1, window:2, poster:3, shelf:4, pad:5, journal:7 };
        const next = details[hit] || 0;
        if (next && next !== this.view) this.inspect(next);
        else this.leaveDetail();
    }

    private leaveDetail() {
        this.ui.stage.focus({preventScroll:true});
        if (this.prints.active) {
            this.prints.drop();
            if (Number.isInteger(history.state?.roomPrint)) history.back();
            return;
        }
        if (this.view) this.inspect(0);
        else if (this.orbiting) {
            if (this.hands.busy) this.hands.reset();
            if (this.orbiting === 'free') this.orbiting = 'drag';
        }
    }

    private orbit(dx: number,dy: number,zoom: number,mouseDrag: boolean) {
        if (this.state !== 'desk' || this.view || this.prints.active) return;
        const starting = !this.orbiting;
        const mode = mouseDrag ? 'drag' : 'free';
        if (this.orbiting !== mode) {
            this.hover(null);
            this.orbiting = mode;
            if (starting) this.controls();
        }
        this.renderer.domElement.style.cursor = this.hands.busy ? 'grabbing' : 'grab';
        const offset = this.camera.position.clone().sub(this.target);
        const a = new THREE.Spherical().setFromVector3(offset);
        const rate = 2.6 / Math.max(500,innerWidth);
        a.theta = clamp(a.theta - dx * rate, -.55,.94);
        a.phi = clamp(a.phi - dy * rate, .98,1.62);
        a.radius = clamp(a.radius * Math.exp(zoom),1.75,4.08);
        this.camera.position.copy(this.target).add(offset.setFromSpherical(a));
        this.dirty = true;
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
        canvas.addEventListener('webglcontextlost', () => this.fail());
        canvas.addEventListener('pointerleave', () => {
            if (this.state === 'entry') {
                this.pointer.set(0,0);
                this.hover(null);
            }
        });
        canvas.addEventListener('pointermove', event => {
            if (this.state !== 'entry' || event.pointerType === 'touch') return;
            this.hover(this.atDoor(event) ? 'door' : null);
        });
        canvas.addEventListener('click', event => {
            if (this.state === 'entry' && this.atDoor(event)) this.enter();
        });
        // Iframe events stay inside JianweiOS. The clear area around the
        // glass catches a tap on the bezel or anywhere else in the studio.
        this.display.root.addEventListener('click', event => {
            if (this.state === 'computer' && !this.expanded && event.target === this.display.root) this.back();
        });
        window.addEventListener('resize', () => this.resize());
        this.display.compact.addEventListener('change', () => {
            if (this.state === 'computer') this.enableDisplay(true);
            this.resize();
        });
        window.addEventListener('keydown', event => {
            if (event.defaultPrevented || event.repeat || this.fallback ||
                event.metaKey || event.altKey || event.ctrlKey) return;
            if (event.key === 'Escape') {
                if (this.state === 'desk') this.leaveDetail();
                else if (this.state === 'moving' && !this.openingApp && this.view) this.inspect(0);
                else this.back();
                return;
            }
            // Native activation belongs to the focused control. Room shortcuts
            // remain available after tabbing between objects.
            if ((event.key === 'Enter' || event.key === ' ') &&
                (event.target instanceof HTMLButtonElement || event.target instanceof HTMLAnchorElement)) return;
            if (this.state === 'entry' && (event.key === 'Enter' || event.key === ' ')) this.enter();
            if (this.state !== 'desk') return;
            const key = event.key.toLowerCase();
            if (key === 'm') this.toggleSound();
            else if (key === 'l') this.toggleTime();
            else if (key === ' ') { event.preventDefault(); this.player.toggle(); }
            else if (this.prints.active) {
                if (['enter','arrowleft','arrowright'].includes(key)) this.prints.flip();
            } else if (/^[1-4]$/.test(key) && !this.view) this.use(Number(key)-1);
            else if (key === 'r') this.inspect(this.view===6 ? 0 : 6);
            else if (key === 'enter') this.view===6 ? this.use('body') : this.focus('computer');
            else if (key === 'arrowleft' || key === 'arrowright') {
                const delta = key==='arrowright' ? 1 : -1;
                if (this.view===6) this.player.step(delta);
                else this.inspect((this.view+delta+stops.length)%stops.length);
            } else if (this.view===6 && (key==='arrowup' || key==='arrowdown')) {
                this.player.volume(key==='arrowup' ? .06 : -.06);
            }
        });
        window.addEventListener('popstate', () => {
            const app = appFromHash();
            if (!this.ready || this.state === 'entering') return;
            if (app) return this.focus(app,false);
            if (this.state === 'computer' || this.openingApp) return this.back(false);
            // A browser swipe dismisses the held print before leaving its
            // parent view. Restoring a radio angle never starts playback.
            const print = history.state?.roomPrint;
            if (Number.isInteger(print) && photographs[print]) this.use(print,false);
            else if (this.prints.active) this.prints.drop();
            else {
                const view = history.state?.roomView || 0;
                if (this.view !== view) this.inspect(view,false);
            }
        });
    }

    private atDoor(e: MouseEvent) {
        this.pointer.set(e.clientX / innerWidth*2-1,1-e.clientY / innerHeight*2);
        this.ray.setFromCamera(this.pointer,this.camera);
        return this.ray.intersectObjects(this.door.objects,false).length > 0;
    }

    private hover(hit: Target | 'door') {
        const canvas = this.renderer.domElement;
        canvas.style.cursor = typeof hit === 'number' || hit === 'paper' ? 'grab' :
            hit === 'volume' || hit === 'tune' ? 'ew-resize' :
            hit === 'putDown' || (!hit && this.view) ? 'zoom-out' :
            hit === 'poster' || hit === 'shelf' || hit === 'window' || hit === 'coffee' ? 'zoom-in' :
            hit ? 'pointer' : this.orbiting ? 'grab' : '';
        if (this.hovered === hit) return;
        if (this.state === 'entry') this.door.setHover(hit === 'door',reduced.matches);
        if (this.state === 'desk') this.prints.hover(typeof hit === 'number' ? hit : -1);
        if (!reduced.matches && (hit === 'computer' || this.hovered === 'computer')) {
            this.keyTween?.stop();
            this.keyTween = new TWEEN.Tween(this.keyPress).to({ value: hit === 'computer' ? .54 : 0 },160)
                .easing(TWEEN.Easing.Cubic.Out).start();
        }
        this.hovered = hit;
        document.body.classList.toggle('door-hover', hit === 'door');
        this.dirty = true;
    }

    private syncSound() {
        this.display.post({type:'room:display', active:this.state==='computer',
            expanded:this.expanded, compact:this.display.compact.matches, effects:!this.audio.muted});
        this.ui.setSound(!this.audio.muted);
    }

    private toggleSound() {
        this.audio.toggle(this.state !== 'entry');
        this.ui.announce(this.audio.muted ? 'Room ambience off' : 'Room ambience on');
        this.syncSound();
    }

    private syncWindowLight() {
        const sunlight = THREE.MathUtils.lerp(.94, .08, this.lightMix.value);
        this.ui.setWindowLight(sunlight * (1 - this.monitorWeight));
        this.display.light(this.monitorWeight, this.lightMix.value);
    }

    private toggleTime() {
        this.evening = !this.evening;
        this.ui.setEvening(this.evening);
        this.ui.announce(this.evening ? 'Evening' : 'Daylight');
        this.timeTween?.stop();
        this.timeTween = new TWEEN.Tween(this.lightMix)
            .to({value:this.evening ? 1 : 0},reduced.matches ? 1 : 1240)
            .easing(TWEEN.Easing.Sinusoidal.InOut)
            .onUpdate(({value}) => {
                if (this.doorWeight || this.state === 'entering') this.door.setEvening(value);
                this.studio?.setTime(value);
                this.syncWindowLight();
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
        if (!location.hash && history.state?.roomView !== undefined) history.replaceState({},'');
        this.display.frame.style.opacity = '1';
        this.door.dispose();
        this.display.entered();
        this.ui.setEntering(false);
        this.ui.setView('desk');
        this.controls();
        this.ui.announce('Desk. Tab to explore the room.');
    }

    private transition(destination: () => CameraPose, weight: number, ms: number,
        finish: () => void, arc = 0) {
        const position = this.camera.position.clone(), aim = this.target.clone(), zoom = this.deskWeight;
        // Fade the reflected window before the iframe rises above the canvas.
        // Starting from the current weight also keeps mid-move Back continuous.
        const focus = this.monitorWeight, destinationFocus = this.openingApp ? 1 : 0;
        this.state = 'moving';

        this.move(ms,t => {
            const p = destination(), f = smooth(t);
            this.camera.position.lerpVectors(position,p.position,f);
            this.camera.position.y += arc * Math.sin(Math.PI*f);
            this.target.lerpVectors(aim,p.target,f);
            this.deskWeight = THREE.MathUtils.lerp(zoom,weight,f);
            if (focus !== destinationFocus) {
                this.monitorWeight = THREE.MathUtils.lerp(focus,destinationFocus,f);
                this.syncWindowLight();
            }
        },finish);
    }

    private inspect(index: number, remember = true) {
        if (this.state !== 'desk' && !(this.state==='moving' && index===0)) return;
        if (index<0 || index>=this.views.length || this.prints.active) return;
        if (remember) {
            if (index && !this.view) history.pushState({roomView:index},'');
            else if (index) history.replaceState({roomView:index},'');
            else if (history.state?.roomView) history.back();
        }
        this.orbiting = null;
        const arc = this.view === 4 || index === 4 ? .37 : .075;
        this.view = index;
        this.journal.setOpen(index===7);
        this.ui.keys.inert = true;
        this.transition(() => this.views[index], index ? 0 : 1, index === 6 ? 785 : 935, () => {
            this.state = 'desk';
            this.ui.keys.inert = false;
            this.controls();
            this.ui.announce(index === 6 ? this.radioStatus() + ' Escape to return.' :
                stops[index]+(index ? '. Escape to return.' : ''));
        },arc);
    }

    private enableDisplay(active: boolean, expand = false) {
        this.expanded = active && expand;
        this.display.enable(active,this.expanded);
        document.body.classList.toggle('expanded',this.expanded);
        this.syncSound();
        this.dirty = true;
    }

    private focus(app: RoomApp, push = true, instant = false) {
        if (this.prints.active) this.prints.drop();
        this.journal.setOpen(false);
        this.orbiting = null;
        this.ui.setView('transition');
        this.openingApp = true;
        this.display.post({type:'room:approach'});
        if (push) history.pushState({roomFocus:app},'','#'+app);
        this.transition(() => this.display.pose(this.camera), 0, instant ? 1 : this.display.compact.matches ? 880 : 1070, () => {
            this.openingApp = false;
            this.state = 'computer';
            this.ui.setView('computer');
            this.enableDisplay(true);
            this.display.open(app);
        });
    }

    private back(updateHistory = true) {
        if (this.state !== 'computer' && !this.openingApp) return;
        this.openingApp = false;
        this.state = 'moving';
        this.enableDisplay(false);
        this.ui.setView('transition');
        if (updateHistory && location.hash) {
            if (history.state?.roomFocus) history.back();
            else history.replaceState({},'',location.pathname + location.search);
        }
        this.journal.setOpen(this.view===7);
        this.transition(() => this.views[this.view],this.view ? 0 : 1,945,() => {
            this.state = 'desk';
            this.ui.setView('desk');
            this.controls();
        });
    }

    private resize() {
        this.camera.aspect = innerWidth / innerHeight;
        this.views = studioViews(this.camera.aspect);
        if (this.state === 'computer') this.snap(this.display.pose(this.camera));
        if (this.state === 'desk' && !this.orbiting) this.snap(this.views[this.view]);
        this.prints?.resize();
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
        if (this.travel || this.state === 'computer' || this.orbiting === 'free' ||
            this.hands?.busy || this.prints?.active || this.view===6 || this.view===7) return false;
        // Keep the desk interactive while returning. A press pauses this blend,
        // and the next drag starts from the actual camera position.
        if (this.orbiting === 'drag') {
            this.orbiting = {position:this.camera.position.clone(), target:this.target.clone(), elapsed:0};
        }
        if (!this.orbiting && (reduced.matches || this.drift.distanceToSquared(this.pointer) < .000001)) return false;
        if (reduced.matches) this.drift.set(0,0);
        else this.drift.lerp(this.pointer,1 - Math.exp(-dt*.005));
        const entry = this.state === 'entry';
        const pose = entry ? CAMERA_POSES.entry : this.views[this.view];
        this.snap(pose);
        const amount = entry ? .126 : this.view ? .036 : .104;
        this.camera.position.x += amount * this.drift.x;
        this.camera.position.y += amount * this.drift.y * .53;
        this.target.x += amount * this.drift.x * .14;
        if (this.orbiting) {
            const from = this.orbiting;
            from.elapsed += dt;
            const remaining = reduced.matches ? 0 : 1 - smooth(from.elapsed,0,820);
            this.camera.position.lerp(from.position,remaining);
            this.target.lerp(from.target,remaining);
            if (!remaining) {
                this.orbiting = null;
                this.hover(this.hovered);
                this.controls();
            }
        }
        return true;
    }

    private animate = (time: number) => {
        if (this.fallback) return;
        requestAnimationFrame(this.animate);
        if (document.hidden) return;
        const dt = Math.min(100,time-this.previousTime);
        this.previousTime = time;
        const tweening = TWEEN.update(time);
        const hadOrbit = this.orbiting;
        const moving = this.updateCamera(dt);
        if (this.ready && this.state !== 'computer') {
            const holding = this.prints.active;
            if (this.prints.update(time,dt,this.lightMix.value)) this.dirty = true;
            if (holding && !this.prints.active) {
                this.controls();
                this.ui.announce(stops[this.view] + '. Photograph returned.');
            }
            const journal = this.journal.update(time);
            if (journal || this.journalMoving) {
                this.dirty = true;
                if (this.journalMoving !== journal || reduced.matches) this.renderer.shadowMap.needsUpdate = true;
                this.journalMoving = journal;
            }
            if (time < this.radioUntil) this.dirty = true;
        }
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
        if (hadOrbit && !this.orbiting) this.hands.refreshHover();
        if (this.state !== 'entry') {
            this.display.project(c);
            this.studio.animate(reduced.matches ? 0 : time,this.quality,this.keyPress.value);
            const {glass} = this.studio;
            const dist = c.position.distanceTo(glass.position);
            // Portrait framing can stay several metres away even at full focus.
            const shine = smooth(dist,1.38,3.22) * (1-smooth(this.monitorWeight,0,.88));
            glass.visible = shine > 0;
            glass.material.uniforms.shine.value = shine;
            this.radio.update(time,this.hovered==='radio');
        }
        if (this.state === 'entry') this.door.render(r,c);
        else if (this.state === 'entering') this.door.render(r,c,this.scene);
        else {
            r.clear();
            r.render(this.scene,c);
        }
    };
}
