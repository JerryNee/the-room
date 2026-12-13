import Window from '../os/Window';
import './Credits.css';

const CREDITS = [
    {
        title: 'Created by',
        rows: [
            [
                'Jianwei Ni',
                'Creative direction, design, development, and content',
            ],
            [
                'Jianwei Ni',
                '3D composition, interaction design, and asset customization',
            ],
        ],
    },
    {
        title: '3D assets from the original room',
        rows: [
            ['Ibrahim.Bhl', 'Mac Studio'],
            ['crumhirnd', 'Studio Display'],
            ['Cre8t!ve V!be', 'Modern chair'],
            ['Baldev Ranna', 'Monitor raiser'],
            ['45P3R4', 'Keyboard'],
            ['danish_blends', 'Mouse'],
            ['Blizzy', 'Potted plant'],
            ['MADE.COM', 'Floor lamp'],
        ],
    },
    {
        title: 'Audio & Technology',
        rows: [
            [
                'BigSoundBank / LaSonotheque',
                'Room ambience, door, and transition audio',
            ],
            ['Jianwei Ni', 'Audio editing, mixing, and integration'],
            ['Café Hours', 'Four original instrumentals for Music Disk'],
            ['Three.js · React · Framer Motion', 'Core web technology'],
        ],
    },
];

export default function Credits(props: WindowAppProps) {
    return (
        <Window
            top={68}
            left={190}
            width={790}
            height={632}
            windowTitle="Credits"
            closeWindow={props.onClose}
            onInteract={props.onInteract}
            minimizeWindow={props.onMinimize}
        >
            <article className="room-credits" tabIndex={0}>
                <header>
                    <img src="/images/monogram.svg" alt="" width="32" height="32" />
                    <h2>Jerry’s Room</h2>
                </header>
                {CREDITS.map(section => (
                    <section key={section.title}>
                        <h3>{section.title}</h3>
                        <dl>
                            {section.rows.map(([artist, contribution]) => (
                                <div key={contribution}>
                                    <dt>{artist}</dt>
                                    <dd>{contribution}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                ))}
            </article>
        </Window>
    );
}
