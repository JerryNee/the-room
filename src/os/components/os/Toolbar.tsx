import { RoomTools, roomCommand, useRoom } from './RoomTools';
import { useInputSounds } from './useInputSounds';
import { useEffect, useRef, useState } from 'react';
import AppIcon, { AppId, appNames } from './AppIcon';

interface ToolbarProps {
    windows: AppId[];
    active?: AppId;
    song: string;
    open: (id: AppId) => void;
    toggle: (id: AppId) => void;
    shutdown: () => void;
}

function Clock() {
    const [time, setTime] = useState(() => new Date());

    useEffect(() => {
        const timer = window.setInterval(() => setTime(new Date()), 5000);
        return () => window.clearInterval(timer);
    }, []);

    return (
        <time className="os-toolbar-time" dateTime={time.toISOString()}>
            <span>{time.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
            {time.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
        </time>
    );
}

const shortcuts: AppId[] = ['about', 'projects', 'resume', 'contact'];

export default function Toolbar({ windows, active, song, open, toggle, shutdown }: ToolbarProps) {
    const room = useRoom();
    const { inputSounds, toggleInputSounds } = useInputSounds(!!room || window.parent === window);
    const [expanded, setExpanded] = useState(false);
    const menu = useRef<HTMLDivElement>(null);
    const start = useRef<HTMLButtonElement>(null);
    const tabs = useRef<HTMLDivElement>(null);
    const initialItem = useRef<'first' | 'last' | null>(null);

    // Clicking the bezel lands outside this document, so the menu's
    // pointer listener alone cannot dismiss it on the way back to the desk.
    useEffect(() => {
        if (!room) setExpanded(false);
    }, [room]);

    const dismissMenu = () => {
        setExpanded(false);
        start.current?.focus({ preventScroll: true });
    };

    const menuKeys = (event: React.KeyboardEvent) => {
        if (event.altKey || event.metaKey || event.ctrlKey) return;
        const { key } = event;
        if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) return;
        if (!expanded && (key === 'Home' || key === 'End')) return;
        event.preventDefault();
        if (!expanded) {
            initialItem.current = key === 'ArrowUp' ? 'last' : 'first';
            setExpanded(true);
            return;
        }
        const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('.os-start-menu button'));
        const index = items.findIndex(item => item === event.target);
        const next = key === 'Home' ? 0 : key === 'End' ? items.length - 1 :
            key === 'ArrowDown' ? (index + 1) % items.length : (index <= 0 ? items.length : index) - 1;
        items[next]?.focus();
    };

    useEffect(() => {
        if (!expanded) return;
        if (initialItem.current) {
            menu.current?.querySelector<HTMLButtonElement>(
                `.os-start-menu button:${initialItem.current}-child`
            )?.focus();
            initialItem.current = null;
        }
        const closeOutside = (event: Event) => {
            if (!menu.current?.contains(event.target as Node)) setExpanded(false);
        };
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                dismissMenu();
            }
        };
        document.addEventListener('pointerdown', closeOutside);
        document.addEventListener('focusin', closeOutside);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOutside);
            document.removeEventListener('focusin', closeOutside);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [expanded]);

    useEffect(() => {
        tabs.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({
            block: 'nearest', inline: 'nearest',
        });
    }, [active]);

    return (
        <div className="os-toolbar">
            <div className="os-system-menu" ref={menu} onKeyDown={menuKeys}>
                <button
                    type="button"
                    ref={start}
                    className="os-start-button"
                    aria-label="JianweiOS menu"
                    aria-controls={expanded ? 'os-quick-access' : undefined}
                    aria-expanded={expanded}
                    onClick={event => {
                        if (!expanded && event.detail === 0) initialItem.current = 'first';
                        setExpanded(current => !current);
                    }}
                >
                    <img src="/images/monogram.svg" alt="" width={22} height={22} />
                    <span>JianweiOS</span>
                </button>
                {expanded && (
                    <div id="os-quick-access" className="os-start-menu" role="group" aria-label="Quick access">
                        {room && <RoomTools {...room} onDismiss={dismissMenu} />}
                        {shortcuts.map(id => (
                            <button key={id} type="button" onClick={() => {
                                setExpanded(false);
                                open(id);
                            }}>
                                <AppIcon id={id} />
                                {appNames[id]}
                            </button>
                        ))}
                        <hr />
                        <button type="button" onClick={() => {
                            dismissMenu();
                            toggleInputSounds();
                        }}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                                strokeLinecap="round" width="20" height="20" aria-hidden="true">
                                <rect x="2" y="5" width="20" height="14" rx="3" />
                                <path d="M6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8" />
                            </svg>
                            {inputSounds ? 'Mute input sounds' : 'Enable input sounds'}
                        </button>
                        {room && <button type="button" aria-pressed={room.effects} onClick={() => {
                            dismissMenu();
                            roomCommand('sound');
                        }}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                                strokeLinecap="round" width="20" height="20" aria-hidden="true">
                                <path d="M3 10v4M7 7v10m5-14v18m5-14v10m4-7v4" />
                            </svg>
                            {room.effects ? 'Mute ambience' : 'Enable ambience'}
                        </button>}
                        <button type="button" onClick={shutdown}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                                strokeLinecap="round" width="20" height="20" aria-hidden="true">
                                <path d="M12 3v9m6-6a9 9 0 1 1-12 0" />
                            </svg>
                            Shut Down
                        </button>
                    </div>
                )}
            </div>
            <div className="os-toolbar-tabs" role="group" aria-label="Open applications" ref={tabs}>
                {windows.map(id => (
                    <button
                        type="button"
                        key={id}
                        className="os-toolbar-tab"
                        data-app={id}
                        title={appNames[id]}
                        aria-label={`${active === id ? 'Minimize' : 'Switch to'} ${appNames[id]}`}
                        aria-pressed={active === id}
                        onClick={() => toggle(id)}
                    >
                        <AppIcon id={id} />
                        <span>{appNames[id]}</span>
                    </button>
                ))}
            </div>
            {song && (
                <button type="button" className="os-now-playing" onClick={() => open('music')}
                    title={`Now playing · ${song}`} aria-label={`Show Music Disk, now playing ${song}`}>
                    <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor"
                        strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                        <path d="M2 6v4"/><path d="M6 3v10"/><path d="M10 5v6"/><path d="M14 7v2"/>
                    </svg>
                    <span>{song}</span>
                </button>
            )}
            {window.parent === window && (
                <a className="os-return" href="/" target="_self">
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="none"
                        stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"
                        strokeLinejoin="round" aria-hidden="true">
                        <path d="M7 3 2 8l5 5M2 8h12" />
                    </svg>
                    Jerry’s Room
                </a>
            )}
            <Clock />
        </div>
    );
}
