import { useEffect, useSyncExternalStore } from 'react';
import { tracks } from '../../../shared/cafe';
import { cafe } from '../os/DesktopAudio';
import './MusicPlayer.css';

function formatTime(seconds: number) {
    const total = Math.floor(seconds);
    return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

export default function MusicPlayer({ album }: { album: string }) {
    useSyncExternalStore(cafe.subscribe, cafe.snapshot);
    const { index, playing, time, duration, repeat, nextRepeat, error, level, muted } = cafe;
    const track = tracks[index];
    const ratio = Math.min(1, time / (duration || track.seconds));
    const silent = muted || level === 0;
    const volumeAction = silent ? 'Unmute music' : 'Mute music';

    useEffect(() => { cafe.prepare(); }, []);

    const toggleMute = () => cafe.setMuted(!silent);

    return (
        <section className="record-player" aria-label="Music Disk">
            <section className="record-deck">
                <button
                    type="button"
                    className="record-vinyl"
                    aria-label={`${playing ? 'Pause' : 'Play'} ${track.title}`}
                    onClick={() => cafe.toggle()}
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
                            onChange={(event) => cafe.seek(event.currentTarget.valueAsNumber)}
                        />
                        <span>{formatTime(duration || track.seconds)}</span>
                    </div>
                    <div className="record-controls" role="group" aria-label="Playback controls">
                        <button type="button" aria-label={volumeAction} title={volumeAction} onClick={toggleMute}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M3 9h4l5-4v14l-5-4H3z" />
                                <path fill="none" stroke="currentColor" strokeWidth="2"
                                    d={silent ? 'm16 9 6 6m0-6-6 6' : 'M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12'} />
                            </svg>
                        </button>
                        <input
                            className="record-level"
                            type="range"
                            aria-label="Music volume"
                            aria-valuetext={Math.round(level * 100) + '%' + (muted ? ', muted' : '')}
                            min="0"
                            max="100"
                            step="1"
                            value={Math.round(level * 100)}
                            style={{ '--played': level * 100 + '%' } as React.CSSProperties}
                            onChange={(event) => cafe.volume(event.currentTarget.valueAsNumber / 100 - cafe.level)}
                        />
                        <button type="button" aria-label="Previous track" title="Previous track"
                            onClick={() => cafe.step(-1)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M5 5h2v14H5zM19 5 8 12l11 7z" />
                            </svg>
                        </button>
                        <button type="button" className="record-play" aria-label={playing ? 'Pause' : 'Play'}
                            onClick={() => cafe.toggle()}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d={playing ? 'M5 4h5v16H5zM14 4h5v16h-5z' : 'M6 3v18l15-9z'} />
                            </svg>
                        </button>
                        <button type="button" aria-label="Next track" title="Next track"
                            onClick={() => cafe.step(1)}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="M17 5h2v14h-2zM5 5l11 7-11 7z" />
                            </svg>
                        </button>
                        <button type="button" aria-label={`Repeat ${repeat}. Switch to ${nextRepeat}`}
                            title={`Repeat ${repeat}`} data-repeat={repeat}
                            onClick={() => cafe.cycleRepeat()}>
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path fill="none" stroke="currentColor" strokeWidth="2"
                                    d="M3 12V9a3 3 0 0 1 3-3h12m-3-3 3 3-3 3m6 3v3a3 3 0 0 1-3 3H6m3-3-3 3 3 3" />
                                {repeat === 'one' && <path d="M10 10l2-1h1v6h-2v-4h-1z" />}
                            </svg>
                        </button>
                    </div>
                    {silent && (
                        <button className="record-unmute" type="button" onClick={toggleMute}>
                            Music muted · Turn sound on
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
                            aria-label={`${i === index && playing ? 'Pause' : 'Play'} ${item.title}, ${item.kind}, ${formatTime(item.seconds)}`}
                            onClick={() => i === index ? cafe.toggle() : cafe.select(i)}
                        >
                            <span aria-hidden="true">
                                {i === index ? (
                                    <svg viewBox="0 0 16 16">
                                        <path d={playing ? 'M3 2h4v12H3zm6 0h4v12H9z' : 'M3 1v14l11-7z'} />
                                    </svg>
                                ) : '0' + (i + 1)}
                            </span>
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
