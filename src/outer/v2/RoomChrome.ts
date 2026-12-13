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
    el('.v2-hotspot-label').hidden = true;
    el('.v2-hint').hidden = true;
}

export class RoomChrome {
    readonly enter = el<HTMLAnchorElement>('#enter');
    readonly orbit = el<HTMLButtonElement>('#orbit');
    readonly previous = el<HTMLButtonElement>('#previous-detail');
    readonly home = el<HTMLButtonElement>('#desk-home');
    readonly inspect = el<HTMLButtonElement>('#inspect');
    readonly sound = el<HTMLButtonElement>('#sound');
    readonly light = el<HTMLButtonElement>('#light');
    readonly expand = el<HTMLButtonElement>('#expand');
    readonly back = el<HTMLButtonElement>('.v2-back-button');
    readonly launch = el<HTMLButtonElement>('.v2-open-computer');
    readonly label = el<HTMLDivElement>('.v2-hotspot-label');
    readonly hint = el<HTMLDivElement>('.v2-hint');
    private view?: RoomView;

    constructor() {
        document.body.classList.add('spatial');
        this.setView('entry');
        this.setEntering(false);
    }

    setView(view: RoomView) {
        if (this.view === view) return;
        this.view = view;
        if (view === 'computer') el('#screen-actions').insertBefore(this.sound, this.expand);
        else if (view === 'desk') el('.utilities').prepend(this.sound);
        document.body.dataset.view = view;
        const chrome = view === 'entry' || view === 'desk';
        el('.room-header').inert = !chrome;
        el('.room-footer').inert = !chrome;
        el('#welcome').inert = view !== 'entry';
        el('#desk-actions').inert = view !== 'desk';
        el('#screen-actions').inert = view !== 'computer';
    }

    detail(index: number) {
        const active = index > 0;
        this.home.hidden = this.previous.hidden = !active;
        this.orbit.hidden = el('[data-app="photos"]').hidden = active;
        this.inspect.title = active ? 'Next view' : 'Explore details';
        this.inspect.setAttribute('aria-label',this.inspect.title);
        this.inspect.firstElementChild!.toggleAttribute('hidden',active);
        this.inspect.lastElementChild!.toggleAttribute('hidden',!active);
        if (!active && (document.activeElement === this.home || document.activeElement === this.previous))
            this.inspect.focus({preventScroll:true});
    }

    setEntering(waiting: boolean) {
        this.enter.setAttribute('aria-busy', String(waiting));
        el('#enter span').textContent = waiting ? 'Preparing…' : 'Enter room';
    }

    setSound(enabled: boolean) {
        this.sound.setAttribute('aria-pressed', String(enabled));
        el('.sound-label').textContent = enabled ? 'Sound on' : 'Sound off';
    }

    setEvening(evening: boolean) {
        document.body.classList.toggle('evening', evening);
        el<HTMLMetaElement>('meta[name="theme-color"]').content = evening ? '#17212b' : '#f6f3eb';
        this.light.setAttribute('aria-pressed', String(evening));
        this.light.title = evening ? 'Switch to daylight' : 'Switch to evening';
    }

    setExpanded(expanded: boolean) {
        document.body.classList.toggle('expanded', expanded);
        this.expand.setAttribute('aria-pressed', String(expanded));
        el('#expand span').textContent = expanded ? 'Fit to display' : 'Expand';
        el<SVGPathElement>('#expand path').setAttribute('d', expanded
            ? 'M9 3v6H3m12-6v6h6m-6 12v-6h6M9 21v-6H3'
            : 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6');
    }
}
