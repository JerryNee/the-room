import { useEffect, useState } from 'react';
import './RoomTools.css';

type RoomState = { active: boolean; compact: boolean; expanded: boolean; effects: boolean };

export function roomCommand(action: 'back' | 'expand' | 'sound') {
    window.parent.postMessage({ type: 'os:room', action }, location.origin);
}

// Desktop commands live in its own menu bar. They disappear when the screen
// is being viewed from across the desk or is opened in a standalone tab.
export function useRoom() {
    const [room, setRoom] = useState<RoomState | null>(null);
    useEffect(() => {
        if (window.parent === window) return;
        function receive(event: MessageEvent) {
            if (event.origin !== location.origin || event.source !== window.parent) return;
            if (event.data?.type === 'room:display') {
                setRoom(event.data.active ? event.data : null);
            }
        }
        window.addEventListener('message', receive);
        window.parent.postMessage({ type: 'os:display' }, location.origin);
        return () => window.removeEventListener('message', receive);
    }, []);
    return room;
}

export function RoomTools({ expanded, compact }: RoomState) {
    const title = expanded ? 'Fit to display' : 'Expand desktop';
    return (
        <div className="os-room-tools">
            {!compact && <button type="button" id="expand" aria-pressed={expanded} title={title}
                aria-label={title} onClick={() => roomCommand('expand')}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={expanded ? 'M9 3v6H3m12-6v6h6m-6 12v-6h6M9 21v-6H3'
                        : 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'} />
                </svg>
            </button>}
            <button type="button" className="v2-back-button" aria-label="Back to room"
                title="Back to room (Esc)" onClick={() => roomCommand('back')}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M14 5h6v14h-6M13 12H3m5-5-5 5 5 5"/>
                </svg>
                <span>Room</span>
            </button>
        </div>
    );
}
