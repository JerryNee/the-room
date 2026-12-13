import * as THREE from 'three';
import type { Prints } from './prints';
import type { createRadio } from './radio';

export type Target = number | 'computer' | 'lamp' | 'radio' | 'body' | 'volume' | 'tune'
    | 'coffee' | 'window' | 'shelf' | 'poster' | 'journal' | 'pad' | 'paper' | 'putDown' | null;

const roles: Record<string, Target> = {
    Display:'computer', KeyboardModel:'computer', MouseModel:'computer', MacStudioModel:'computer',
    StudioLamp:'lamp', Radio:'radio', Coffee:'coffee', 'The Quad':'window',
    TeakCabinet:'shelf', Rangefinder:'shelf', FujiPrint:'poster', TravelPrints:'poster',
    Sketchbook:'journal', WritingPad:'pad',
};

type Hooks = {
    ready: () => boolean;
    view: () => number;
    hover: (hit: Target, x: number, y: number) => void;
    use: (hit: Target) => void;
    orbit: (dx: number, dy: number, zoom: number) => void;
    redraw: () => void;
};

type Grip = {
    id: number; hit: Target; start: THREE.Vector2; last: THREE.Vector2;
    moved: boolean; pivot?: THREE.Vector2;
};

// Resolve the physical part at pointer-down and keep it throughout a drag.
// The camera and other objects must never move under an active knob or print.
export class Hands {
    private grip?: Grip;
    private readonly ray = new THREE.Raycaster();
    private readonly touches = new Map<number,THREE.Vector2>();
    private readonly box: THREE.Object3D;
    get busy() { return !!this.grip || this.touches.size > 0; }

    constructor(
        canvas: HTMLCanvasElement,
        private camera: THREE.PerspectiveCamera,
        private root: THREE.Object3D,
        private prints: Prints,
        private radio: ReturnType<typeof createRadio>,
        private hooks: Hooks,
    ) {
        this.box = root.getObjectByName('Radio')!;
        canvas.addEventListener('pointerdown', e => {
            if (!hooks.ready() || e.button !== 0 || this.touches.size >= 2) return;
            const pos = new THREE.Vector2(e.clientX, e.clientY);
            canvas.setPointerCapture(e.pointerId);
            this.touches.set(e.pointerId,pos);
            if (this.touches.size > 1) {
                this.cancel();
                return;
            }
            const hit = this.hit(pos);
            this.grip = { id:e.pointerId, hit, start:pos, last:pos, moved:false };
            if (hit === 'tune' || hit === 'volume') {
                const pivot = this.project(.088, hit === 'volume' ? .092 : .047);
                const distance = pos.distanceTo(pivot) / this.width;
                if (distance > .034 && distance < (hit === 'volume' ? .078 : .055)) this.grip.pivot = pivot;
            }
        });
        canvas.addEventListener('pointermove', e => this.move(e));
        canvas.addEventListener('pointerup', e => this.end(e));
        canvas.addEventListener('lostpointercapture', e => {
            if (this.touches.delete(e.pointerId)) this.cancel();
        });
        canvas.addEventListener('pointerleave', () => {
            if (this.busy || !hooks.ready()) return;
            hooks.hover(null,0,0);
            prints.tilt(0,0);
        });
        canvas.addEventListener('wheel', e => {
            if (!hooks.ready() || prints.active) return;
            e.preventDefault();
            const hit = this.hit(new THREE.Vector2(e.clientX,e.clientY));
            if (hit === 'volume' || hit === 'tune' || hit === 'body') {
                this.radio.move(hit === 'tune' ? 'tune' : 'volume', THREE.MathUtils.clamp(-e.deltaY*.001, -.065,.065));
                hooks.redraw();
            } else if (!hooks.view()) hooks.orbit(0,0,THREE.MathUtils.clamp(e.deltaY*.001,-.22,.22));
            else if (e.deltaY > 30) hooks.use(null);
        }, {passive:false});
    }

    private project(x: number,y: number) {
        const p = new THREE.Vector3(x,y,.0965).applyMatrix4(this.box.matrixWorld).project(this.camera);
        return new THREE.Vector2((p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2);
    }

    private get width() {
        return Math.max(1,this.project(.145,.09).distanceTo(this.project(-.145,.09)));
    }

    private hit(point: THREE.Vector2): Target {
        const {x,y} = point;
        this.ray.setFromCamera(new THREE.Vector2(x*2/innerWidth-1,1-y*2/innerHeight),this.camera);
        if (this.prints.active) return this.prints.onCard(this.ray) ? 'paper' : 'putDown';
        const view = this.hooks.view();
        if (view === 6) {
            const v = point.distanceTo(this.project(.088,.092));
            const t = point.distanceTo(this.project(.088,.047));
            if (Math.min(v,t)<Math.max(24,this.width*.087)) return v<t ? 'volume' : 'tune';
            const part = this.ray.intersectObject(this.box,true)[0];
            if (!part) return null;
            const local = this.box.worldToLocal(part.point);
            return local.x>=.043 && local.y>=.116 ? 'tune' : 'body';
        }
        if (view === 7 || view === 4) return null;
        const contact = this.ray.intersectObject(this.root,true)[0];
        let object: THREE.Object3D | undefined = contact?.object;
        let role: Target = null;
        while (object) {
            if (roles[object.name]) { role = roles[object.name]; break; }
            object = object.parent;
        }
        // A print can be behind the monitor when rotating around the desk.
        if (role !== 'computer' && role !== 'shelf' && role !== 'journal') {
            const print = this.prints.hit(this.ray,x,y);
            if (print >= 0) return print;
        }
        // Outside the subject, a tap should back away. Do not open the
        // computer accidentally via a key or mouse at the edge of a close-up.
        if (view && role !== 'lamp' && role !== 'radio' && !(view===5 && role==='computer')) return null;
        if (role) return role;
        if (view===0 && point.distanceTo(this.project(0,.09)) < 23) return 'radio';
        if (contact?.point.x < -2.6 && contact.point.y > .62 && contact.point.y < 3.55) return 'window';
        return null;
    }

    private move(e: PointerEvent) {
        if (!this.hooks.ready()) return;
        const pos = new THREE.Vector2(e.clientX,e.clientY);
        if (!this.touches.size) {
            if (e.pointerType === 'touch') return;
            const x = pos.x*2/innerWidth-1, y = 1-pos.y*2/innerHeight;
            this.hooks.hover(this.hit(pos),x,y);
            if (this.prints.active) this.prints.tilt(x,y);
            return;
        }
        if (!this.touches.has(e.pointerId)) return;
        const old = this.touches.get(e.pointerId)!;
        this.touches.set(e.pointerId,pos);
        if (this.touches.size === 2 && !this.hooks.view() && !this.prints.active) {
            const other = [...this.touches.values()].find(p => p !== pos)!;
            this.hooks.orbit(0,0,Math.log(Math.max(1,old.distanceTo(other))/Math.max(1,pos.distanceTo(other))));
            return;
        }
        const d = this.grip;
        if (!d || e.pointerId !== d.id || (!d.moved && d.start.distanceTo(pos)<6)) return;
        d.moved = true;
        const dx = pos.x-d.last.x, dy = pos.y-d.last.y;
        if (d.hit === 'paper') {
            this.prints.drag(THREE.MathUtils.clamp((pos.x-d.start.x)/Math.min(innerWidth*.51,innerHeight*.44),-1,1));
            this.prints.tilt(0,THREE.MathUtils.clamp((d.start.y-pos.y)/125,-1,1));
        } else if (d.hit === 'volume' || d.hit === 'tune') {
            let delta = (dx-dy)/THREE.MathUtils.clamp(this.width*.96,205,620);
            if (d.pivot && pos.distanceTo(d.pivot)>this.width*.02) {
                const angle = pos.clone().sub(d.pivot).angle()-d.last.clone().sub(d.pivot).angle();
                delta = Math.atan2(Math.sin(angle),Math.cos(angle))/(d.hit==='volume' ? 7.39 : 8.96);
            }
            this.radio.move(d.hit,delta);
            this.hooks.redraw();
        } else if (typeof d.hit === 'number') {
            if (!this.prints.active && d.start.distanceTo(pos)>16) this.hooks.use(d.hit);
        } else if (!this.hooks.view() && !this.prints.active) this.hooks.orbit(dx,dy,0);
        d.last = pos;
    }

    private cancel() {
        if (this.grip?.hit==='paper') this.prints.release(0);
        this.grip = undefined;
    }

    private end(e: PointerEvent) {
        this.touches.delete(e.pointerId);
        const d = this.grip;
        if (!d || e.pointerId !== d.id) return;
        this.grip = undefined;
        if (!this.hooks.ready()) return;
        if (!d.moved) { this.hooks.use(d.hit); return; }
        const dx = e.clientX-d.start.x, dy = e.clientY-d.start.y;
        const down = dy>Math.min(100,innerHeight*.158) && dy>Math.abs(dx)*1.35;
        if (d.hit==='paper') {
            this.prints.tilt(0,0);
            if (down) this.hooks.use('putDown');
            else this.prints.release(Math.abs(dx)>Math.min(58,innerWidth*.11) ? Math.sign(dx) : 0);
        } else if (down && this.hooks.view() && d.hit!=='volume' && d.hit!=='tune' && !this.prints.active) {
            this.hooks.use(null);
        }
    }
}
