import * as THREE from 'three';
import { monitorFit, monitorWidth } from '../v2/framing';
import { getMonitorProjection } from '../v2/monitorProjection';
import type { RoomApp } from '../v2/RoomChrome';
import { screen } from './display';

export class Monitor {
    readonly frame = document.createElement('iframe');
    readonly root = document.getElementById('css')!;
    readonly compact = matchMedia('(max-width: 768px), (max-width: 1024px) and (pointer: coarse)');
    private readonly size = new THREE.Vector2();
    private readonly cover = document.createElement('div');
    private readonly surface = new THREE.Matrix4();
    private readonly webkit = navigator.vendor === 'Apple Computer, Inc.' ||
        CSS.supports('-webkit-touch-callout', 'none');
    private lastProjection?: string;
    private expanded = false;
    private inDoorway = true;
    private evening = 0;

    constructor() {
        const frame = this.frame;
        frame.src = '/os/';
        frame.title = 'JianweiOS';
        frame.id = 'computer-screen';
        frame.className = 'v2-monitor-screen v2-monitor-iframe is-projection-hidden';
        frame.tabIndex = -1;
        // Keep the coating in the same plane as the live pixels on either
        // side of the switch from a room preview to an interactive display.
        this.cover.id = 'monitor-glass';
        this.cover.setAttribute('aria-hidden','true');
        frame.addEventListener('load', () => {
            this.syncLayout();
            this.syncAppearance();
            frame.contentDocument?.body.appendChild(this.cover);
        });
        this.root.classList.add('is-projected-monitor');
        this.resize();
    }

    resize() {
        const aspect = screen.width / screen.height;
        const width = monitorWidth(innerWidth, innerHeight, aspect, this.compact.matches);
        const height = Math.round(width / aspect);
        this.syncLayout();
        this.size.set(width, height);
        this.frame.style.width = width + 'px';
        this.frame.style.height = height + 'px';
        this.surface.makeScale(screen.width / width, screen.height / height, 1).setPosition(screen.center);
    }

    private syncLayout() {
        this.frame.contentDocument?.documentElement.classList.toggle('in-monitor', this.compact.matches);
    }

    light(focus: number, evening: number) {
        this.cover.style.setProperty('--focus', focus.toFixed(3));
        this.cover.style.setProperty('--dusk', evening.toFixed(3));
        if (this.evening !== evening) {
            this.evening = evening;
            this.syncAppearance();
        }
    }

    // Chromium can lose the iframe's wallpaper layer when a moving polygon
    // clips a perspective transform containing a backdrop filter. Keep the
    // desktop live, but defer blur until the camera has cleared the doorway.
    entered() {
        this.inDoorway = false;
        this.syncAppearance();
    }

    syncAppearance() {
        const root = this.frame.contentDocument?.documentElement;
        if (!root) return;
        root.classList.toggle('through-door', this.inDoorway);
        root.style.setProperty('--os-dusk', this.evening.toFixed(4));
        root.style.colorScheme = this.evening >= .57 ? 'dark' : 'light';
    }

    project(camera: THREE.PerspectiveCamera) {
        if (this.expanded) return;
        const projection = getMonitorProjection(camera, this.surface, this.size,
            { width: innerWidth, height: innerHeight });
        if (this.lastProjection === projection) return;
        this.lastProjection = projection;
        this.frame.classList.toggle('is-projection-hidden', !projection);
        if (!projection) return;
        const css = this.webkit && this.root.inert ? this.clipPreview(projection) : projection;
        this.frame.style.setProperty('--monitor-projection', css);
    }

    // WebKit can flatten an iframe into an affine layer, dropping the
    // homogeneous divide. Anchor the same projective map by the shortcut
    // column and normalize its nearest corner to W=1. With perspective
    // the mapping is unchanged. If flattened, the preview covers every
    // corner and the WebGL cutout clips the excess. No extra iframe needed.
    private clipPreview(projection: string) {
        const m = new DOMMatrix(projection);
        const { x: w, y: h } = this.size;
        const p = m.transformPoint({x: w * .04, y: h * .41});
        const x = p.x / p.w, y = p.y / p.w;
        const nearest = 1 + Math.min(0, m.m14 * w) + Math.min(0, m.m24 * h);
        this.frame.style.left = x + 'px';
        this.frame.style.top = y + 'px';
        m.m11 -= x * m.m14;
        m.m21 -= x * m.m24;
        m.m41 -= x;
        m.m12 -= y * m.m14;
        m.m22 -= y * m.m24;
        m.m42 -= y;
        return 'matrix3d(' + m.toFloat64Array().map(v => v / nearest).join(',') + ')';
    }

    pose(camera: THREE.PerspectiveCamera) {
        const fov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const fit = monitorFit(this.compact.matches);
        const distance = Math.max(
            screen.width / (2 * fov * camera.aspect * fit.width),
            screen.height / (2 * fov * fit.height));
        const position = screen.center.clone();
        position.z += distance;
        return { position, target: screen.center };
    }

    enable(active: boolean, expanded: boolean) {
        this.expanded = active && expanded;
        this.cover.hidden = this.expanded;
        this.root.inert = !active;
        this.root.classList.toggle('is-monitor-interactive', active);
        this.frame.tabIndex = active ? 0 : -1;
        this.lastProjection = undefined;
        this.frame.style.removeProperty('left');
        this.frame.style.removeProperty('top');
        if (active) this.frame.classList.remove('is-projection-hidden');
    }

    post(message: object) { this.frame.contentWindow?.postMessage(message, location.origin); }

    open(app: RoomApp) {
        this.frame.focus({ preventScroll: true });
        if (app !== 'computer') this.post({ type:'room:open', app });
        else if (!this.compact.matches) {
            const doc = this.frame.contentDocument;
            // A pointer entering the screen hasn't selected an app. Focus
            // the desktop itself so the first Tab starts at the first file.
            const target = doc?.querySelector<HTMLElement>('.os-window-layer.is-active') ??
                doc?.querySelector<HTMLElement>('.os-desktop');
            target?.focus({ preventScroll: true });
        }
    }
}
