import { useEffect, useRef, useState } from 'react';
import './MusicPlayer.css';

interface MusicPlayerProps {
    tracks: Array<{ src: string; title: string; kind: string }>;
}

function formatTime(seconds: number) {
    const total = Math.floor(seconds);
    return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

export default function MusicPlayer({ tracks }: MusicPlayerProps) {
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

    const toggleTrack = (next: number) => {
        const audio = player.current;
        if (!audio) return;
        if (next === index && !audio.paused) {
            audio.pause();
            return;
        }

        setError(false);
        if (next !== index || audio.error) {
            // Play directly on the user's gesture, including on mobile Safari.
            audio.src = tracks[next].src;
            setIndex(next);
            setTime(0);
            setDuration(0);
        }
        audio.play().catch((reason) => {
            if (reason.name !== 'AbortError') setError(true);
        });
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
                onPause={() => setPlaying(false)}
                onEnded={() => seek(0)}
                onError={() => setError(true)}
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
                    <p className="file-caption">{playing ? 'Now playing' : 'Music disk'} · 0{index + 1}</p>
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
                        <button type="button" aria-label="Restart track" title="Restart track"
                            onClick={() => seek(0)}>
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
                        <button type="button" aria-label="Skip forward 15 seconds" title="Skip forward 15 seconds"
                            onClick={() => seek(time + 15)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M16 6a9 9 0 1 0 4.5 6" stroke="currentColor" fill="none" strokeWidth="1.6" />
                                <path d="M15 1v7l6-2z" />
                                <text x="12" y="17" fontSize="10" fontWeight="650" textAnchor="middle">15</text>
                            </svg>
                        </button>
                    </div>
                </div>
            </section>
            {error && <p role="alert">Couldn’t play this track. Try again or choose another.</p>}
            <ol>
                {tracks.map((item, i) => (
                    <li key={item.src}>
                        <button
                            type="button"
                            aria-current={i === index ? 'true' : undefined}
                            onClick={() => toggleTrack(i)}
                        >
                            <span>{i === index && playing ? 'Ⅱ' : '0' + (i + 1)}</span>
                            {item.title}
                            <small>{item.kind}</small>
                        </button>
                    </li>
                ))}
            </ol>
        </section>
    );
}
