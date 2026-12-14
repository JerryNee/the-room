export type RoomView = 'entry' | 'transition' | 'desk' | 'computer';
export type RoomApp = 'computer' | 'projects' | 'photos' | 'contact' | 'music' | 'resume' | 'about' | 'games';

export function appFromHash() {
    const key = window.location.hash.slice(1);
    return ['computer', 'projects', 'photos', 'contact', 'music', 'resume', 'about', 'games'].includes(key)
        ? key as RoomApp
        : null;
}

export function desktopLink(app: RoomApp) {
    return app === 'computer' ? '/os/' : '/os/#' + app;
}

function el<T extends Element = HTMLElement>(selector: string) {
    return document.querySelector<T>(selector)!;
}

const localTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Chicago',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
});

export function startClock() {
    const clock = el<HTMLTimeElement>('#room-time');
    const tick = () => {
        const now = new Date();
        clock.dateTime = now.toISOString();
        clock.textContent = localTime.format(now);
    };
    tick();
    window.setInterval(tick, 10000);
}

// Ordinary links and a still door also work while the 3D bundle is loading.
export function showFallback() {
    document.body.classList.remove('spatial', 'expanded', 'evening', 'door-hover');
    document.body.style.removeProperty('--window-light');
    document.body.dataset.view = 'entry';
    el<HTMLMetaElement>('meta[name="theme-color"]').content = '#f6f3eb';
    el('#css').inert = true;
    el('#css').hidden = true;
    el('#webgl').hidden = true;
    el('#welcome').inert = false;
    el('.room-header').inert = false;
    el('.room-footer').inert = false;
    el('#enter span').textContent = 'Open desktop';
    el('#enter').removeAttribute('aria-busy');
    el('#room-keys').inert = true;
}

export class RoomChrome {
    readonly enter = el<HTMLAnchorElement>('#enter');
    readonly stage = el('#webgl');
    readonly sound = el<HTMLButtonElement>('#sound');
    readonly light = el<HTMLButtonElement>('#light');
    readonly keys = el('#room-keys');
    private returnLabel?: string;

    constructor() {
        document.body.classList.add('spatial');
        this.setView('entry');
        this.setEntering(false);
    }

    setView(view: RoomView) {
        document.body.dataset.view = view;
        for (const selector of ['.room-header','.room-footer','#welcome']) el(selector).inert = view !== 'entry';
        this.keys.inert = view !== 'desk';
        this.stage.inert = view === 'computer';
        if (view === 'desk') this.stage.focus({ preventScroll: true });
    }

    announce(text: string) {
        el('#room-status').textContent = text;
    }

    // Keyboard-only equivalents. The focused action is the only visible one.
    controls(actions: Record<string, () => void>, desk = false) {
        const buttons = Object.entries(actions).map(([label, action]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = label;
            button.onclick = event => {
                action();
                // Keep repeatable controls (volume, light, flip) focused.
                // Remember the caller only when it opens another view.
                if (desk && event.detail === 0 && (this.keys.inert || !button.isConnected)) {
                    this.returnLabel = label;
                }
            };
            return button;
        });
        this.keys.replaceChildren(...buttons);
        if (desk && this.returnLabel) {
            buttons.find(button => button.textContent === this.returnLabel)?.focus({preventScroll:true});
            this.returnLabel = undefined;
        }
    }

    setEntering(waiting: boolean) {
        if (waiting && this.enter.getAttribute('aria-busy') !== 'true') this.announce('Preparing the room…');
        this.enter.setAttribute('aria-busy', String(waiting));
        el('#enter span').textContent = waiting ? 'Preparing…' : 'Enter room';
    }

    setSound(enabled: boolean) {
        this.sound.setAttribute('aria-pressed', String(enabled));
        el('.sound-label').textContent = enabled ? 'Room sounds on' : 'Room sounds off';
    }

    setWindowLight(strength: number) {
        document.body.style.setProperty('--window-light', strength.toFixed(4));
    }

    setEvening(evening: boolean) {
        document.body.classList.toggle('evening', evening);
        el<HTMLMetaElement>('meta[name="theme-color"]').content = evening ? '#17212b' : '#f6f3eb';
        this.light.setAttribute('aria-pressed', String(evening));
        this.light.title = evening ? 'Switch to daylight' : 'Switch to evening';
    }
}
