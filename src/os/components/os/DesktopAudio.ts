import { CafePlayer } from '../../../shared/cafe';

// The parent installs the player before creating the monitor. The desktop can
// also run independently at /os/ or inside a third-party preview.
function getPlayer() {
    try {
        if (window.parent.jerryCafe) return window.parent.jerryCafe;
    } catch {
        // A cross-origin embed has no access to its parent.
    }
    return new CafePlayer();
}

export const cafe = window.jerryCafe = getPlayer();
