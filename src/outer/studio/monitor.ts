import * as THREE from 'three';
import { monitorWidth } from '../v2/framing';
import { getMonitorProjection } from '../v2/monitorProjection';
import type { RoomApp } from '../v2/RoomChrome';
import { screen } from './display';

export class Monitor {
    readonly frame = document.createElement('iframe');
    readonly root = document.getElementById('css')!;
    readonly compact = matchMedia('(max-width: 768px), (max-width: 1024px) and (pointer: coarse)');
    private readonly size = new THREE.Vector2();
    private readonly surface = new THREE.Matrix4();
    private readonly webkit = navigator.vendor === 'Apple Computer, Inc.' ||
        CSS.supports('-webkit-touch-callout', 'none');
    private lastProjection?: string;
    private expanded = false;

    constructor() {
        const frame = this.frame;
        frame.src = '/os/';
        frame.title = 'JianweiOS';
        frame.id = 'computer-screen';
        frame.className = 'v2-monitor-screen v2-monitor-iframe is-projection-hidden';
        frame.tabIndex = -1;
        frame.addEventListener('load', () => this.syncInsets());
        this.root.classList.add('is-projected-monitor');
        this.resize();
    }

    resize() {
        const aspect = screen.width / screen.height;
        const width = monitorWidth(innerWidth, innerHeight, aspect, this.compact.matches);
        const height = Math.round(width / aspect);
        this.size.set(width, height);
        this.root.style.setProperty('--monitor-width', width + 'px');
        this.root.style.setProperty('--monitor-height', height + 'px');
        this.surface.makeScale(screen.width / width, screen.height / height, 1).setPosition(screen.center);
        this.syncInsets();
    }

    private syncInsets() {
        const style = this.frame.contentDocument?.documentElement.style;
        if (!style) return;
        const css = getComputedStyle(this.root);
        const top = parseFloat(css.getPropertyValue('--monitor-safe-top')) || 0;
        const bottom = parseFloat(css.getPropertyValue('--monitor-safe-bottom')) || 0;
        style.setProperty('--room-wallpaper-insets', `${-top}px 0 ${-bottom}px`);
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
        this.root.style.setProperty('--monitor-projection', css);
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
        this.root.style.setProperty('--monitor-left', x + 'px');
        this.root.style.setProperty('--monitor-top', y + 'px');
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
        const fitWidth = screen.width / (2 * fov * camera.aspect);
        const fitHeight = screen.height / (2 * fov);
        const target = screen.center.clone();
        const distance = this.compact.matches
            ? Math.min(fitWidth, fitHeight)
            : Math.max(fitWidth / .90, fitHeight / .81);
        // On phones, continue through the bezel to the exact crop used by
        // the desktop wallpaper (background-position: 44% 50%, size: cover).
        if (this.compact.matches) target.x += (.44 - .5) * (screen.width - 2 * distance * fov * camera.aspect);
        const position = target.clone();
        position.z += distance;
        return { position, target };
    }

    // Keep a continuous view of the wallpaper over the single live iframe
    // while it crosses responsive layout breakpoints, in either direction.
    wallpaper(opacity: number) {
        this.root.classList.toggle('is-reframing', opacity > 0);
        if (opacity > 0) this.root.style.setProperty('--wallpaper-opacity', String(opacity));
        else this.root.style.removeProperty('--wallpaper-opacity');
    }

    enable(active: boolean, expanded: boolean) {
        this.expanded = expanded;
        this.root.inert = !active;
        this.root.classList.toggle('is-monitor-interactive', active);
        this.frame.tabIndex = active ? 0 : -1;
        this.lastProjection = undefined;
        this.root.style.removeProperty('--monitor-left');
        this.root.style.removeProperty('--monitor-top');
        if (active) this.frame.classList.remove('is-projection-hidden');
    }

    post(message: object) { this.frame.contentWindow?.postMessage(message, location.origin); }

    open(app: RoomApp) {
        this.frame.focus({ preventScroll: true });
        if (app !== 'computer') this.post({ type:'room:open', app });
        else {
            const doc = this.frame.contentDocument;
            const target = doc?.querySelector<HTMLElement>('.os-window-layer.is-active') ??
                doc?.querySelector<HTMLElement>('.os-shortcut[data-app="projects"]');
            target?.focus({ preventScroll: true });
        }
    }
}
