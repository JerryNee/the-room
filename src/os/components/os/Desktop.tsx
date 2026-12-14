import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import Toolbar from './Toolbar';
import DesktopShortcut from './DesktopShortcut';
import { AppId, appNames } from './AppIcon';
import { cafe } from './DesktopAudio';
import '../../theme.css';
import '../../mobile-content.css';
import '../../mobile-shell.css';
import '../../monitor-shell.css';

// The monitor is live even before visitors approach the desk. Only fetch each
// application's code (including the game library and word list) on first use.
function file(name: keyof typeof import('../applications/DesktopFiles')) {
    return lazy(async () => ({ default: (await import('../applications/DesktopFiles'))[name] }));
}

const applications = {
    projects: file('ProjectsFolder'),
    resume: file('ResumePdf'),
    contact: file('ContactCard'),
    showcase: lazy(() => import('../applications/ShowcaseExplorer')),
    about: file('AboutTxt'),
    research: file('ResearchNotes'),
    photos: file('PhotosFolder'),
    music: file('MusicDisk'),
    games: lazy(() => import('../applications/GameTracker')),
    computer: file('ThisComputer'),
    jerryordle: lazy(() => import('../applications/Jianwordle')),
    credits: lazy(() => import('../applications/Credits')),
} satisfies Record<AppId, React.ComponentType<WindowAppProps>>;

const ShutdownSequence = lazy(() => import('./ShutdownSequence'));
const dock: AppId[] = ['projects', 'photos', 'music', 'contact'];
const files = (Object.keys(applications) as AppId[]).filter(id => !dock.includes(id));
const appIds = [...dock, ...files];
function isApp(id: unknown): id is AppId {
    return typeof id === 'string' && Object.prototype.hasOwnProperty.call(applications, id);
}

// Keep the rest of the desktop usable if a lazy chunk fails to load.
class AppBoundary extends Component<{
    id: AppId;
    close: () => void;
    children: React.ReactNode;
}> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        if (!this.state.failed) return this.props.children;
        return (
            <div className="os-load-error" role="alert">
                <p>Couldn’t open {appNames[this.props.id]}.</p>
                <div>
                    <button type="button" onClick={this.props.close}>Close</button>
                    <button type="button" onClick={() => location.reload()}>Reload desktop</button>
                </div>
            </div>
        );
    }
}

interface OpenApp {
    id: AppId;
    minimized: boolean;
}

// The array is the stacking order, back to front. Preserve keyed windows (and
// their scroll, media and app state) while raising or restoring them.
function raise(stack: OpenApp[], id: AppId) {
    const top = stack[stack.length - 1];
    if (top?.id === id && !top.minimized) return stack;
    return [...stack.filter(app => app.id !== id), { id, minimized: false }];
}

// The shortcut grid changes column count with the available height. Follow
// the rendered rows so arrow navigation also works in the framed desktop.
function moveShortcut(event: React.KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('.os-shortcut'));
    const index = buttons.findIndex(button => button === event.target);
    if (index < 0) return;
    const columns = getComputedStyle(event.currentTarget).gridTemplateColumns.split(' ').length;
    const last = buttons.length - 1;
    const destinations: Record<string, number> = {
        ArrowUp: index - columns, ArrowDown: index + columns,
        ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last,
    };
    const next = destinations[event.key];
    if (typeof next === 'number') {
        event.preventDefault();
        buttons[next]?.focus();
    }
}

function Desktop() {
    const [stack, setStack] = useState<OpenApp[]>([]);
    const [shutdown, setShutdown] = useState(false);
    const [numShutdowns, setNumShutdowns] = useState(0);
    const song = useSyncExternalStore(cafe.subscribe, () => cafe.playing ? cafe.title : '');
    const desktop = useRef<HTMLDivElement>(null);
    const exits = useRef(new Map<AppId, Animation>());
    const restoreFocus = useRef<AppId | null>(null);
    const active = stack.filter(app => !app.minimized).pop()?.id;
    const open = useCallback((id: AppId) => {
        exits.current.get(id)?.cancel();
        exits.current.delete(id);
        setShutdown(false);
        setStack(current => raise(current, id));
    }, []);

    useEffect(() => {
        const fromHash = () => {
            const id = window.location.hash.slice(1);
            if (isApp(id)) open(id);
        };
        const fromRoom = (event: MessageEvent) => {
            if (event.origin !== location.origin || event.source !== window.parent) return;
            if (event.data?.type === 'room:open' && isApp(event.data.app)) {
                open(event.data.app);
            }
        };
        const fromApp = (event: CustomEvent) => {
            if (isApp(event.detail)) open(event.detail);
        };

        fromHash();
        window.addEventListener('hashchange', fromHash);
        window.addEventListener('message', fromRoom);
        window.addEventListener('os:open', fromApp);
        if (window.parent !== window) {
            window.parent.postMessage({ type: 'os:ready' }, location.origin);
        }
        return () => {
            window.removeEventListener('hashchange', fromHash);
            window.removeEventListener('message', fromRoom);
            window.removeEventListener('os:open', fromApp);
        };
    }, [open]);

    useLayoutEffect(() => {
        // Avoid stealing focus from a field clicked inside a background window.
        const current = desktop.current?.querySelector<HTMLElement>('.os-window-layer.is-active');
        if (current && !current.contains(document.activeElement)) {
            current.focus({ preventScroll: true });
        } else if (!current && restoreFocus.current) {
            desktop.current?.querySelector<HTMLElement>(
                `.os-shortcut[data-app="${restoreFocus.current}"]`
            )?.focus({ preventScroll: true });
        }
        restoreFocus.current = null;
    }, [stack]);

    const finishDismiss = (id: AppId, minimize: boolean) => {
        if (id === 'music' && !minimize) cafe.pause();
        exits.current.delete(id);
        restoreFocus.current = id;
        setStack(current => minimize
            ? current.map(app => app.id === id ? { id, minimized: true } : app)
            : current.filter(app => app.id !== id));
        if (location.hash === '#' + id) {
            history.replaceState(history.state, '', location.pathname + location.search);
        }
    };

    const dismiss = (id: AppId, minimize = false) => {
        const frame = desktop.current?.querySelector<HTMLElement>(
            `.os-window-layer[data-app="${id}"] .os-window`
        );
        if (!frame?.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) {
            finishDismiss(id, minimize);
            return;
        }
        if (exits.current.has(id)) return;
        const tab = desktop.current?.querySelector<HTMLElement>(`.os-toolbar-tab[data-app="${id}"]`);
        const bounds = frame.getBoundingClientRect();
        const target = tab?.getBoundingClientRect();
        const transform = minimize && target
            ? `translate(${target.x + target.width / 2 - bounds.x - bounds.width / 2}px,
                ${target.y + target.height / 2 - bounds.y - bounds.height / 2}px) scale(.12)`
            : 'translateY(6px) scale(.97)';
        const exit = frame.animate([{ opacity: 1 }, { transform, opacity: 0 }], {
            duration: minimize ? 230 : 130, easing: 'cubic-bezier(.4, 0, .25, 1)', fill: 'forwards',
        });
        exits.current.set(id, exit);
        exit.onfinish = () => {
            exit.cancel();
            finishDismiss(id, minimize);
        };
    };

    if (shutdown) {
        return (
            <Suspense fallback={null}>
                <ShutdownSequence setShutdown={setShutdown} numShutdowns={numShutdowns} />
            </Suspense>
        );
    }

    return (
        <div className="os-desktop" ref={desktop} tabIndex={-1} role="group" aria-label="JianweiOS desktop">
            <div className="os-shortcuts" role="group" aria-label="Applications" onKeyDown={moveShortcut}>
                {files.map(id => (
                    <DesktopShortcut key={id} id={id} onOpen={() => open(id)} />
                ))}
            </div>
            <nav className="os-dock" aria-label="Dock" onKeyDown={moveShortcut}>
                {dock.map(id => (
                    <DesktopShortcut key={id} id={id} onOpen={() => open(id)}
                        running={stack.some(app => app.id === id)} />
                ))}
            </nav>
            <button
                className="os-photo-credit"
                type="button"
                onClick={() => open('photos')}
                aria-label="Open photos from Lake Yamanaka and other places"
            >
                <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor"
                    strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3.5 6H6l1.5-2.5h5L14 6h2.5a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z" />
                    <circle cx="10" cy="10.8" r="3.3" />
                </svg>
                Lake Yamanaka, Japan
            </button>
            {stack.map(({ id, minimized }, index) => {
                const Application = applications[id];
                return (
                    <div
                        className={`os-window-layer${id === active ? ' is-active' : ''}`}
                        key={id}
                        data-app={id}
                        tabIndex={-1}
                        hidden={minimized}
                        style={{ zIndex: index + 1 }}
                    >
                        <AppBoundary id={id} close={() => dismiss(id)}>
                            <Suspense fallback={
                                <div className="os-opening" role="status">Opening {appNames[id]}…</div>
                            }>
                                <Application
                                    onInteract={() => open(id)}
                                    onMinimize={() => dismiss(id, true)}
                                    onClose={() => dismiss(id)}
                                />
                            </Suspense>
                        </AppBoundary>
                    </div>
                );
            })}
            <Toolbar
                windows={appIds.filter(id => stack.some(app => app.id === id))}
                active={active}
                song={song}
                open={open}
                toggle={id => active === id ? dismiss(id, true) : open(id)}
                shutdown={() => {
                    exits.current.forEach(exit => exit.cancel());
                    exits.current.clear();
                    cafe.pause();
                    setStack([]);
                    setNumShutdowns(count => Math.min(10, count + 1));
                    setShutdown(true);
                }}
            />
        </div>
    );
}

export default Desktop;
