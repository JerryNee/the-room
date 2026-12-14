import { useEffect, useState } from 'react';

type RoomState = { active: boolean; compact: boolean; expanded: boolean; effects: boolean };

export function roomCommand(action: 'back' | 'expand' | 'sound') {
    window.parent.postMessage({ type: 'os:room', action }, location.origin);
}

// Only the focused, embedded desktop can send commands to the room.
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

// Keep the clock anchored when the camera settles. Room actions are only
// rendered inside the menu, alongside the other system commands.
export function RoomTools({ compact, expanded, onDismiss }: RoomState & { onDismiss: () => void }) {
    const run = (action: 'back' | 'expand') => {
        onDismiss();
        roomCommand(action);
    };
    return (
        <>
            <button type="button" onClick={() => run('back')}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                    strokeLinecap="round" strokeLinejoin="round" width="20" height="20" aria-hidden="true">
                    <path d="M14 5h6v14h-6M13 12H3m5-5-5 5 5 5"/>
                </svg>
                Back to room
                {!compact && <kbd aria-hidden="true">Esc</kbd>}
            </button>
            {!compact && (
                <button type="button" onClick={() => run('expand')}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                        strokeLinecap="round" strokeLinejoin="round" width="20" height="20" aria-hidden="true">
                        <path d={expanded ? 'M9 3v6H3m12-6v6h6m-6 12v-6h6M9 21v-6H3'
                            : 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'} />
                    </svg>
                    {expanded ? 'Fit to display' : 'Expand desktop'}
                </button>
            )}
            <hr />
        </>
    );
}
