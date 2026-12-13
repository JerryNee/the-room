import { createContext } from 'react';

export interface Playback {
    title: string;
    playing: boolean;
}

// The room can send the initial sound setting before Music Disk is mounted.
export const DesktopAudio = createContext({
    roomMuted: false,
    report: (_state: Playback) => {},
});
