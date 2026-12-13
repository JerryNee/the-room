import { useEffect, useRef, useState } from 'react';
import './MusicPlayer.css';

interface MusicPlayerProps {
    album: string;
    tracks: Array<{ src: string; title: string; kind: string }>;
}

function formatTime(seconds: number) {
    const total = Math.floor(seconds);
    return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

export default function MusicPlayer({ album, tracks }: MusicPlayerProps) {
    const player = useRef<HTMLAudioElement>(null);
    const [index, setIndex] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [time, setTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [error, setError] = useState(false);
    const track = tracks[index];

    useEffect(() => {
        const audio = player.current;
        return () => audio?.pause();
    }, []);

    const playbackError = () => {
        setPlaying(false);
        setError(true);
    };

    const selectTrack = (next: number, play: boolean) => {
        const audio = player.current;
        if (!audio) return;

        setError(false);
        if (next !== index || audio.error) {
            // Keep the same element so mobile browsers can continue the album.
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
                preload="metadata"
                onLoadedMetadata={({ currentTarget }) => {
                    setDuration(Number.isFinite(currentTarget.duration) ? currentTarget.duration : 0);
                }}
                onTimeUpdate={({ currentTarget }) => setTime(currentTarget.currentTime)}
                onPlay={() => setPlaying(true)}
                onPause={({ currentTarget }) => {
                    // A natural finish fires pause just before ended.
                    if (!currentTarget.ended) setPlaying(false);
                }}
                onEnded={() => stepTrack(1)}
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
                    <span aria-hidden="true">JN · 0{index + 1}</span>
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
                            max={duration}
                            step="0.1"
                            value={time}
                            disabled={!duration}
                            onChange={(event) => seek(event.currentTarget.valueAsNumber)}
                        />
                        <span>{duration ? formatTime(duration) : '–:––'}</span>
                    </div>
                    <div className="record-controls">
                        <button type="button" aria-label="Previous track" title="Previous track"
                            onClick={() => stepTrack(-1)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M5 5h2v14H5zM19 5 8 12l11 7z" />
                            </svg>
                        </button>
                        <button type="button" aria-label={playing ? 'Pause' : 'Play'}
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
                    </div>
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
                        </button>
                    </li>
                ))}
            </ol>
        </section>
    );
}
