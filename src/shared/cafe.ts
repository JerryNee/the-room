import windowSeat from '../os/assets/audio/window-seat.mp3';
import almondLatte from '../os/assets/audio/almond-latte.mp3';
import afterTheRain from '../os/assets/audio/after-the-rain.mp3';
import lastCup from '../os/assets/audio/last-cup.mp3';

export const tracks = [
    { src: windowSeat, title: 'Window Seat', seconds: 181, kind: 'Lo-fi jazz' },
    { src: almondLatte, title: 'Almond Latte', seconds: 177, kind: 'Bossa nova' },
    { src: afterTheRain, title: 'After the Rain', seconds: 169, kind: 'Mellow beats' },
    { src: lastCup, title: 'Last Cup', seconds: 142, kind: 'Lounge jazz' },
];

declare global {
    interface Window {
        jerryCafe?: CafePlayer;
    }
}

const defaultLevel = .36;
const repeatModes = ['album', 'one', 'off'] as const;

// The whole visit uses one media element. Both the physical tuner and the
// same-origin desktop invoke it directly, within the original user gesture.
export class CafePlayer {
    readonly audio = new Audio();
    private readonly listeners = new Set<() => void>();
    private revision = 0;
    private current = 0;
    private mode = 0;
    private readonly fixedVolume: boolean;
    private gain?: GainNode;
    private output = defaultLevel;
    private failed = false;
    private attempt = 0;

    constructor() {
        const audio = this.audio;
        audio.preload = 'metadata';
        try {
            audio.volume = this.output;
        } catch {
            // Some devices treat the media volume property as read-only.
        }
        this.fixedVolume = Math.abs(audio.volume - this.output) > .001;
        for (const event of ['loadedmetadata', 'timeupdate', 'play', 'pause', 'volumechange', 'error']) {
            audio.addEventListener(event, this.notify);
        }
        audio.addEventListener('ended', () => {
            if (!audio.ended) return;
            if (this.repeat === 'off' && this.index === tracks.length - 1) {
                this.seek(0);
            } else {
                this.select((this.index + 1) % tracks.length, true);
            }
        });
    }

    get index() { return this.current; }
    get title() { return tracks[this.index].title; }
    get playing() { return !this.audio.paused && !this.audio.ended; }
    get time() { return this.audio.currentTime; }
    get duration() { return Number.isFinite(this.audio.duration) ? this.audio.duration : 0; }
    get error() { return this.failed || !!this.audio.error; }
    get level() { return this.output; }
    get muted() { return this.audio.muted; }
    get repeat() { return repeatModes[this.mode]; }
    get nextRepeat() { return repeatModes[(this.mode + 1) % repeatModes.length]; }

    subscribe = (listener: () => void) => {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    };

    snapshot = () => this.revision;

    private notify = () => {
        this.revision++;
        this.listeners.forEach(listener => listener());
    };

    // Loading the room alone should never download an audio track.
    prepare() {
        if (!this.audio.src || this.audio.error) this.audio.src = tracks[this.index].src;
    }

    cycleRepeat() {
        this.mode = (this.mode + 1) % repeatModes.length;
        this.audio.loop = this.repeat === 'one';
        this.notify();
    }

    setMuted(value: boolean) {
        if (!value && this.level === 0) this.volume(defaultLevel);
        this.audio.muted = value;
        this.notify();
    }

    volume(delta: number) {
        // A deliberate level change on either control also lifts a mute.
        if (!Number.isFinite(delta) || !delta) return;
        this.output = Math.max(0, Math.min(1, this.level + delta));
        if (this.gain) this.gain.gain.value = this.level;
        else if (!this.fixedVolume) this.audio.volume = this.level;
        if (this.level > 0) this.audio.muted = false;
        this.notify();
    }

    seek(seconds: number) {
        if (!this.duration) return;
        this.audio.currentTime = Math.max(0, Math.min(seconds, this.duration));
        this.notify();
    }

    step(delta: number) {
        const target = (this.index + delta % tracks.length + tracks.length) % tracks.length;
        this.select(target, this.playing);
    }

    select(index: number, play = true) {
        if (!tracks[index]) return;
        if (index !== this.index) {
            this.attempt++;
            this.current = index;
            this.failed = false;
            this.audio.src = tracks[index].src;
        }
        if (play) this.play();
        else this.pause();
    }

    toggle() {
        if (this.playing) this.pause();
        else this.play();
    }

    pause() {
        this.attempt++;
        this.audio.pause();
        this.notify();
    }

    play() {
        const attempt = ++this.attempt;
        this.failed = false;
        this.prepare();
        // Some mobile browsers lock HTMLMediaElement.volume to hardware volume.
        // Only those devices need a Web Audio gain stage, created on demand.
        if (this.fixedVolume && !this.gain && window.AudioContext) {
            try {
                const context = new AudioContext();
                const gain = context.createGain();
                gain.gain.value = this.level;
                context.createMediaElementSource(this.audio).connect(gain).connect(context.destination);
                this.gain = gain;
            } catch {
                // Native playback remains available when Web Audio is disabled.
            }
        }
        if (this.gain?.context.state === 'suspended') {
            (this.gain.context as AudioContext).resume().catch(() => {});
        }
        this.audio.play().catch(reason => {
            if (attempt !== this.attempt || reason.name === 'AbortError') return;
            this.failed = true;
            this.notify();
        });
        this.notify();
    }
}
