import TWEEN from '@tweenjs/tween.js';

function sample(src: string, volume: number) {
    const sound = new Audio(src);
    sound.preload = 'none';
    sound.volume = volume;
    return sound;
}

export class RoomSound {
    muted = true;
    private ambient = sample('/audio/room/jerry-room-house-tone.mp3', 0);
    private door = sample('/audio/room/door-open-b-hard-cut-105.mp3', .45);
    private startup = sample('/audio/startup/jerry-room-entry.mp3', .22);
    private down = sample('/audio/mouse/mouse_down.mp3', .17);
    private up = sample('/audio/mouse/mouse_up.mp3', .14);
    private keys = Array.from({length: 6}, (_,i) => sample('/audio/keyboard/key_' + (i+1) + '.mp3', .14));
    private cursor = 0;
    private fade?: {stop: () => void};

    toggle(inside: boolean) {
        this.muted = !this.muted;
        if (this.muted) {
            this.fade?.stop();
            for (const clip of [this.ambient,this.door,this.startup,this.down,this.up,...this.keys]) clip.pause();
        } else if (inside) this.arrive(false);
    }

    private play(clip: HTMLAudioElement) {
        if (this.muted) return;
        clip.currentTime = 0;
        clip.play().catch(() => { /* Optional audio may require a further user gesture. */ });
    }

    open() { this.play(this.door); }
    arrive(chime = true) {
        if (this.muted) return;
        this.ambient.loop = true;
        this.ambient.volume = 0;
        this.play(this.ambient);
        if (chime) this.play(this.startup);
        this.fade?.stop();
        this.fade = new TWEEN.Tween({volume: 0}).to({volume: .18},2300)
            .onUpdate(({volume}) => { this.ambient.volume = volume; }).start();
    }

    monitor(win: Window) {
        win.addEventListener('mousedown', () => this.play(this.down));
        win.addEventListener('mouseup', () => this.play(this.up));
        win.addEventListener('keydown', (event) => {
            if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || this.muted) return;
            if (event.key.length === 1 || ['Backspace','Delete','Enter','Tab'].includes(event.key)) {
                this.play(this.keys[this.cursor++ % this.keys.length]);
            }
        });
    }
}
