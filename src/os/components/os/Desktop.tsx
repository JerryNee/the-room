import { Component, lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Toolbar from './Toolbar';
import DesktopShortcut from './DesktopShortcut';
import { AppId, appNames } from './AppIcon';
import '../../mobile-content.css';
import '../../mobile-shell.css';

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
const appIds = Object.keys(applications) as AppId[];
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

function Desktop() {
    const [stack, setStack] = useState<OpenApp[]>([]);
    const [shutdown, setShutdown] = useState(false);
    const [numShutdowns, setNumShutdowns] = useState(0);
    const desktop = useRef<HTMLDivElement>(null);
    const restoreFocus = useRef<AppId | null>(null);
    const active = stack.filter(app => !app.minimized).pop()?.id;
    const open = useCallback((id: AppId) => {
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

    const dismiss = (id: AppId, minimize = false) => {
        restoreFocus.current = id;
        setStack(current => minimize
            ? current.map(app => app.id === id ? { id, minimized: true } : app)
            : current.filter(app => app.id !== id));
        if (location.hash === '#' + id) {
            history.replaceState(history.state, '', location.pathname + location.search);
        }
    };

    if (shutdown) {
        return (
            <Suspense fallback={null}>
                <ShutdownSequence setShutdown={setShutdown} numShutdowns={numShutdowns} />
            </Suspense>
        );
    }

    return (
        <div className="os-desktop" ref={desktop}>
            <div className="os-shortcuts" role="group" aria-label="Applications">
                {appIds.map(id => (
                    <DesktopShortcut key={id} id={id} onOpen={() => open(id)} />
                ))}
            </div>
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
                open={open}
                toggle={id => active === id ? dismiss(id, true) : open(id)}
                shutdown={() => {
                    setStack([]);
                    setNumShutdowns(count => Math.min(10, count + 1));
                    setShutdown(true);
                }}
            />
        </div>
    );
}

export default Desktop;
