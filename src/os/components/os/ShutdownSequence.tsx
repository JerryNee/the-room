import { useEffect, useState } from 'react';
import neverGiveUp from '../../assets/pictures/neverGiveUp.jpg';
import eePic from '../../assets/pictures/ee.jpg';

interface ShutdownSequenceProps {
    numShutdowns: number;
    setShutdown: (shutdown: boolean) => void;
}

// Repeated shutdowns uncover a few notes, then the original hidden pictures.
const farewells = [
    'Thanks for stopping by.',
    'Back so soon?',
    'This desk has a habit of waking up.',
    'The photos are still on the desk.',
    'I’ll leave the lamp on for you.',
    'Still here.',
    'Seven restarts. Lucky number seven.',
    'One more?',
    'Almost there.',
    'All right. You win.',
];

export default function ShutdownSequence({ numShutdowns, setShutdown }: ShutdownSequenceProps) {
    const [reveal, setReveal] = useState(false);
    const last = numShutdowns >= farewells.length;
    useEffect(() => {
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const timer = window.setTimeout(() => {
            if (last) setReveal(true);
            else setShutdown(false);
        }, reduced ? 800 : 3200);
        return () => window.clearTimeout(timer);
    }, [last, setShutdown]);

    return (
        <section className="os-restart">
            {last ? (
                <img src={reveal ? eePic : neverGiveUp} alt="A hidden picture from Jerry’s Room" />
            ) : (
                <img src="/images/monogram.svg" width={54} height={54} alt="" />
            )}
            <h1>{farewells[numShutdowns - 1]}</h1>
            {!last && <p role="status">Restarting JianweiOS…</p>}
            <button type="button" onClick={() => setShutdown(false)}>Return to desktop</button>
        </section>
    );
}
