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
    private fade?: {stop: () => void};

    toggle(inside: boolean) {
        this.muted = !this.muted;
        if (this.muted) {
            this.fade?.stop();
            for (const clip of [this.ambient,this.door,this.startup]) clip.pause();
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
}
