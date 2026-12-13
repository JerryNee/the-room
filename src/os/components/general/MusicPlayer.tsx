import { useContext, useEffect, useRef, useState } from 'react';
import { DesktopAudio } from '../os/DesktopAudio';
import './MusicPlayer.css';

interface MusicPlayerProps {
    album: string;
    tracks: Array<{ src: string; title: string; kind: string; seconds: number }>;
}

function formatTime(seconds: number) {
    const total = Math.floor(seconds);
    return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

const repeatModes = ['album', 'one', 'off'] as const;
type Repeat = typeof repeatModes[number];

export default function MusicPlayer({ album, tracks }: MusicPlayerProps) {
    const { roomMuted, report } = useContext(DesktopAudio);
    const player = useRef<HTMLAudioElement>(null);
    const [index, setIndex] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [repeat, setRepeat] = useState<Repeat>('album');
    const [muted, setMuted] = useState(false);
    const [time, setTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [error, setError] = useState(false);
    const track = tracks[index];
    const silent = muted || roomMuted;
    const ratio = Math.min(1, time / (duration || track.seconds));
    const volumeAction = roomMuted ? 'Unmute room' : muted ? 'Unmute music' : 'Mute music';
    const cycle = repeatModes[(repeatModes.indexOf(repeat) + 1) % repeatModes.length];

    useEffect(() => {
        const audio = player.current;
        return () => {
            audio?.pause();
            report({ playing: false, title: '' });
        };
    }, [report]);

    useEffect(() => {
        report({ playing, title: track.title });
    }, [report, playing, track.title]);

    const toggleMute = () => {
        if (roomMuted) {
            setMuted(false);
            window.parent.postMessage({ type: 'os:unmute' }, location.origin);
        } else {
            setMuted(value => !value);
        }
    };

    const playbackError = () => {
        setPlaying(false);
        setError(true);
    };

    const selectTrack = (next: number, play: boolean) => {
        const audio = player.current;
        if (!audio) return;
        setError(false);
        if (next !== index || audio.error) {
            // Reuse the user-activated element to continue the album on mobile.
            audio.src = tracks[next].src;
            setIndex(next);
            setTime(0);
            setDuration(0);
        }
        if (!play) return;
        audio.play().catch((reason) => {
            if (reason.name !== 'AbortError') playbackError();
        });
    };

    const toggleTrack = (next: number) => {
        if (next === index && player.current && !player.current.paused) {
            player.current.pause();
        } else {
            selectTrack(next, true);
        }
    };

    const stepTrack = (step: number) => {
        selectTrack((index + step + tracks.length) % tracks.length, playing);
    };

    const seek = (seconds: number) => {
        if (!player.current || !duration) return;
        const next = Math.max(0, Math.min(duration, seconds));
        player.current.currentTime = next;
        setTime(next);
    };

    return (
        <section className="record-player" aria-label="Music Disk">
            <audio
                ref={player}
                src={tracks[0].src}
                muted={silent}
                loop={repeat === 'one'}
                preload="metadata"
                onLoadedMetadata={({ currentTarget }) => {
                    setDuration(Number.isFinite(currentTarget.duration) ? currentTarget.duration : 0);
                }}
                onTimeUpdate={({ currentTarget }) => setTime(currentTarget.currentTime)}
                onPlaying={() => setPlaying(true)}
                onPause={({ currentTarget }) => {
                    if (currentTarget.paused) setPlaying(false);
                }}
                onEnded={() => {
                    if (repeat === 'off' && index === tracks.length - 1) {
                        setPlaying(false);
                        seek(0);
                    } else {
                        selectTrack((index + 1) % tracks.length, true);
                    }
                }}
                onError={playbackError}
            />
            <section className="record-deck">
                <button
                    type="button"
                    className="record-vinyl"
                    aria-label={`${playing ? 'Pause' : 'Play'} ${track.title}`}
                    onClick={() => toggleTrack(index)}
                    data-playing={playing}
                >
                    <span aria-hidden="true">
                        <strong>{album}</strong>
                        <small>JN · 0{index + 1}</small>
                    </span>
                    <svg className="record-arm" viewBox="0 0 120 100" fill="none" aria-hidden="true"
                        style={{ transform: `rotate(${playing ? 6 + ratio * 15 : -13}deg)` }}>
                        <circle cx="108" cy="12" r="8" fill="#3b3932" />
                        <circle cx="108" cy="12" r="6" fill="#c6bfb0" />
                        <path d="M110 4l-8 39q-1 6-6 10L84 64" stroke="#2d2825" strokeWidth="3" />
                        <path d="M110 4l-8 39q-1 6-6 10L84 64" stroke="#f9f7eb" strokeWidth="1.2" />
                        <path d="M91 58l-9 8" stroke="#af8048" strokeWidth="5" />
                    </svg>
                </button>
                <div className="record-now">
                    <p className="file-caption">{album} · 0{index + 1} / 0{tracks.length}</p>
                    <h2 aria-live="polite">{track.title}</h2>
                    <div className="record-timeline">
                        <span>{formatTime(time)}</span>
                        <input
                            type="range"
                            aria-label="Playback position"
                            aria-valuetext={formatTime(time)}
                            min="0"
                            max={duration || track.seconds}
                            step="0.1"
                            value={time}
                            style={{ '--played': ratio * 100 + '%' } as React.CSSProperties}
                            disabled={!duration}
                            onChange={(event) => seek(event.currentTarget.valueAsNumber)}
                        />
                        <span>{formatTime(duration || track.seconds)}</span>
                    </div>
                    <div className="record-controls">
                        <button type="button" aria-label={volumeAction} title={volumeAction} onClick={toggleMute}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M3 9h4l5-4v14l-5-4H3z" />
                                <path fill="none" stroke="currentColor" strokeWidth="2"
                                    d={silent ? 'm16 9 6 6m0-6-6 6' : 'M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12'} />
                            </svg>
                        </button>
                        <button type="button" aria-label="Previous track" title="Previous track"
                            onClick={() => stepTrack(-1)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M5 5h2v14H5zM19 5 8 12l11 7z" />
                            </svg>
                        </button>
                        <button type="button" className="record-play" aria-label={playing ? 'Pause' : 'Play'}
                            onClick={() => toggleTrack(index)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d={playing ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M6 3v18l15-9z'} />
                            </svg>
                        </button>
                        <button type="button" aria-label="Next track" title="Next track"
                            onClick={() => stepTrack(1)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M17 5h2v14h-2zM5 5l11 7-11 7z" />
                            </svg>
                        </button>
                        <button type="button" aria-label={`Repeat ${repeat}. Switch to ${cycle}`}
                            title={`Repeat ${repeat}`} data-repeat={repeat}
                            onClick={() => setRepeat(cycle)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path fill="none" stroke="currentColor" strokeWidth="2"
                                    d="M3 12V9a3 3 0 0 1 3-3h12m-3-3 3 3-3 3m6 3v3a3 3 0 0 1-3 3H6m3-3-3 3 3 3" />
                                {repeat === 'one' && <path d="M10 10l2-1h1v6h-2v-4h-1z" />}
                            </svg>
                        </button>
                    </div>
                    {silent && (
                        <button className="record-unmute" type="button" onClick={toggleMute}>
                            {roomMuted ? 'Room muted · Turn sound on' : 'Music muted · Turn sound on'}
                        </button>
                    )}
                </div>
            </section>
            {error && <p role="alert">Couldn’t play this track. Try again or choose another.</p>}
            <ol aria-label={album}>
                {tracks.map((item, i) => (
                    <li key={item.src}>
                        <button
                            type="button"
                            aria-current={i === index ? 'true' : undefined}
                            onClick={() => toggleTrack(i)}
                        >
                            <span aria-hidden="true">{i === index && playing ? 'Ⅱ' : '0' + (i + 1)}</span>
                            {item.title}
                            <small>{item.kind}</small>
                            <time>{formatTime(item.seconds)}</time>
                        </button>
                    </li>
                ))}
            </ol>
        </section>
    );
}
