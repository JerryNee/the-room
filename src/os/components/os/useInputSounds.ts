import { useEffect, useState } from 'react';

const preference = 'jianweios.inputSounds';
const editingKeys = new Set(['Tab', 'Enter', 'Backspace', 'Delete', 'Escape', 'Home', 'End',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

// Decode once, without opening an output device. MP3 padding and the initial
// silence vary by recording and decoder, so locate the attack in decoded PCM.
function loadSounds() {
    const decoder = new OfflineAudioContext(2, 1, 48000);
    async function sample(path: string, level: number) {
        try {
            const response = await fetch('/audio/' + path + '.mp3');
            if (!response.ok) return;
            const buffer = await decoder.decodeAudioData(await response.arrayBuffer());
            let peak = 0;
            const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
            for (const data of channels) {
                for (const value of data) peak = Math.max(peak, Math.abs(value));
            }
            if (!peak) return;
            const attack = channels.reduce((first, data) => {
                const onset = data.findIndex(value => Math.abs(value) > peak * .025);
                return onset < 0 ? first : Math.min(first, onset);
            }, buffer.length);
            const offset = Math.max(0, attack / buffer.sampleRate - .002);
            return { buffer, offset, gain: level / peak };
        } catch { /* Losing one recording must not interrupt the desktop. */ }
    }
    return {
        down: sample('mouse/mouse_down', .17),
        up: sample('mouse/mouse_up', .115),
        keys: Array.from({ length: 6 }, (_, i) => sample('keyboard/key_' + (i + 1), .15)),
    };
}

let sounds: ReturnType<typeof loadSounds>;

function prepare() {
    if (!window.AudioContext || !window.OfflineAudioContext) return;
    try { return sounds ??= loadSounds(); }
    catch { return undefined; }
}

function device() {
    try { return new AudioContext({ latencyHint: 'interactive' }); }
    catch { return undefined; }
}

function listen() {
    const clips = prepare();
    if (!clips) return;
    // Opening the device can take longer than a click. Warm it once the
    // camera settles if the visitor has already interacted with the page.
    let output = navigator.userActivation?.hasBeenActive ? device() : undefined;
    let lastKey = Math.floor(Math.random() * clips.keys.length);
    let mouseDown: number | undefined;
    let touch = false;
    let physicalKey = false;

    async function play(sample: typeof clips.down, level = 1) {
        const context = output ??= device();
        if (!context) return;
        const time = performance.now();
        try {
            // Drop late downloads or interrupted gestures instead of replaying a backlog.
            if (context.state !== 'running') await context.resume();
            const clip = await sample;
            if (!clip || context.state !== 'running' || performance.now() - time > 100) return;
            const voice = context.createBufferSource();
            voice.buffer = clip.buffer;
            const gain = context.createGain();
            gain.gain.value = clip.gain * level;
            voice.connect(gain).connect(context.destination);
            voice.start(0, clip.offset, .18);
        } catch { /* The browser may block or interrupt audio. */ }
    }

    function key() {
        const keys = clips.keys;
        const index = Math.floor(Math.random() * (keys.length - 1));
        lastKey = index >= lastKey ? index + 1 : index;
        play(keys[lastKey], .88 + Math.random() * .18);
    }

    function down(event: PointerEvent) {
        if (!event.isTrusted || !event.isPrimary || event.button !== 0) return;
        touch = event.pointerType !== 'mouse';
        mouseDown = undefined;
        if (touch) return;
        if ((event.target as Element).closest('[data-key-sound]')) return key();
        mouseDown = event.pointerId;
        play(clips.down);
    }
    function up(event: PointerEvent) {
        if (!event.isTrusted || event.pointerId !== mouseDown) return;
        mouseDown = undefined;
        play(clips.up);
    }
    // A scroll or pinch can start just like a tap. Only a completed tap
    // produces a click. Keyboard activation has detail zero.
    function click(event: MouseEvent) {
        if (!touch || !event.isTrusted || !event.detail) return;
        touch = false;
        if ((event.target as Element).closest('[data-key-sound]')) key();
        else play(clips.down, .78);
    }
    function keydown(event: KeyboardEvent) {
        physicalKey = event.key !== 'Unidentified' && event.key !== 'Process';
        if (!event.isTrusted || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key.length === 1 || editingKeys.has(event.key)) key();
    }
    function keyup() { physicalKey = false; }
    function input(event: Event) {
        // Software keyboards can edit text with no identifiable keydown.
        if (physicalKey || !event.isTrusted || !(event instanceof InputEvent) || event.isComposing) return;
        if (['insertText', 'insertLineBreak', 'deleteContentBackward', 'deleteContentForward'].includes(event.inputType)) key();
    }

    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    document.addEventListener('pointerdown', down, options);
    document.addEventListener('pointerup', up, options);
    document.addEventListener('click', click, options);
    document.addEventListener('keydown', keydown, options);
    document.addEventListener('keyup', keyup, options);
    document.addEventListener('input', input, options);
    return () => {
        listeners.abort();
        output?.close().catch(() => {});
    };
}

export function useInputSounds(active: boolean) {
    const [inputSounds, setInputSounds] = useState(() => {
        try { return localStorage.getItem(preference) !== 'off'; }
        catch { return true; }
    });
    useEffect(() => {
        if (!inputSounds) return;
        if (active) return listen();
        if (sounds) return;
        const warm = (event: MessageEvent) => {
            if (event.source === window.parent && event.origin === location.origin &&
                event.data?.type === 'room:approach') prepare();
        };
        window.addEventListener('message', warm);
        return () => window.removeEventListener('message', warm);
    }, [active, inputSounds]);
    function toggleInputSounds() {
        setInputSounds(!inputSounds);
        try { localStorage.setItem(preference, inputSounds ? 'off' : 'on'); }
        catch { /* Private browsing can restrict persistent preferences. */ }
    }
    return { inputSounds, toggleInputSounds };
}
