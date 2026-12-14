import React, { useEffect, useMemo, useRef, useState } from 'react';
import Window from '../os/Window';
import { yearRange } from './yearRange';
import MusicPlayer from '../general/MusicPlayer';
import './DesktopFiles.css';
import './PhotosFolder.css';
import portrait from '../../assets/pictures/jianwei.webp';
import resumePageOne from '../../assets/resume/resume-1.webp';
import resumePageTwo from '../../assets/resume/resume-2.webp';
import {
    careerList,
    educationList,
    email,
    githubUsername,
    headline,
    name,
    projects,
    publications,
    socialLinks,
} from '../../../config/infoConfig';
import { tracks } from '../../../shared/cafe';
import lakeYamanakaFirstLight from '../../assets/pictures/lake-yamanaka-first-light-2025.jpg';
import winterParkSnowboard from '../../assets/pictures/winter-park-snowboard-2025.jpg';
import fujiQSwingMountFuji from '../../assets/pictures/fuji-q-swing-mount-fuji-2025.jpg';
import fujiQCoasterMountFuji from '../../assets/pictures/fuji-q-coaster-mount-fuji-2025.jpg';
import fujiQHauntedHospitalSkulls from '../../assets/pictures/fuji-q-haunted-hospital-skulls-2025.jpg';
import fujiQJikyuHospitalCharm from '../../assets/pictures/fuji-q-jikyu-hospital-charm-2025.jpg';
import sapporoBankeiFireworksRedGreen from '../../assets/pictures/sapporo-bankei-fireworks-red-green-2024.jpg';
import sapporoBankeiFireworksFan from '../../assets/pictures/sapporo-bankei-fireworks-fan-2024.jpg';
import sapporoBankeiFireworksRedWhite from '../../assets/pictures/sapporo-bankei-fireworks-red-white-2024.jpg';
import sapporoBankeiYukataFireworks from '../../assets/pictures/sapporo-bankei-yukata-fireworks-2024.jpg';
import ujiTorii from '../../assets/pictures/uji-torii-2024.jpg';
import ujiMatchaDessert from '../../assets/pictures/uji-matcha-dessert-2024.jpg';
import ujiRedBench from '../../assets/pictures/uji-red-bench-2024.jpg';
import ujiEveningStreet from '../../assets/pictures/uji-evening-street-2024.jpg';
import uiucQuadDay from '../../assets/pictures/uiuc-quad-day-2023.jpg';
import uiucBookstoreOverlook from '../../assets/pictures/uiuc-bookstore-overlook-2023.jpg';
import uiucQuadStage from '../../assets/pictures/uiuc-quad-stage-2023.jpg';
import uiucMammoth from '../../assets/pictures/uiuc-mammoth-2023.jpg';
import uiucUnionI from '../../assets/pictures/uiuc-union-i-2023.jpg';
import uiucLincolnHall from '../../assets/pictures/uiuc-lincoln-hall-2023.jpg';
import uiucIllinoisCap from '../../assets/pictures/uiuc-illinois-cap-2023.jpg';
import uiucIllinoisMerch from '../../assets/pictures/uiuc-illinois-merch-2023.jpg';
import uiucBookstoreBooks from '../../assets/pictures/uiuc-bookstore-books-2023.jpg';
import wwdc26RainbowDucks from '../../assets/pictures/wwdc26-rainbow-ducks.jpg';
import wwdc26BadgeApplePark from '../../assets/pictures/wwdc26-badge-apple-park.jpg';
import wwdc26RingBuildingFlowers from '../../assets/pictures/wwdc26-ring-building-flowers.jpg';
import wwdc26DeveloperSelfies from '../../assets/pictures/wwdc26-developer-selfies.jpg';
import wwdc26KeynoteStage from '../../assets/pictures/wwdc26-keynote-stage.jpg';
import wwdc26MandalorianScreening from '../../assets/pictures/wwdc26-mandalorian-screening.jpg';
import wwdc26ThinkingDifferent from '../../assets/pictures/wwdc26-thinking-different.jpg';
import wwdc26Macintosh1984 from '../../assets/pictures/wwdc26-macintosh-1984.jpg';
import wwdc26IphoneHistoryDisplay from '../../assets/pictures/wwdc26-iphone-history-display.jpg';
import swiftStudentChallenge2026Award from '../../assets/pictures/swift-student-challenge-2026-award.jpg';

interface FileWindowProps extends WindowAppProps {
    title: string;
    icon?: 'computerBig' | 'folderIcon' | 'textFileIcon' | 'pdfIcon' | 'linkIcon' | 'photoIcon' | 'musicDiskIcon';
    top?: number;
    left?: number;
    width?: number;
    height?: number;
    bottomLeftText?: string;
    layout?: 'document' | 'reader' | 'gallery';
    children: React.ReactNode;
}

interface PhotoAsset {
    src: string;
    alt: string;
}

interface PhotoAlbum {
    id: string;
    title: string;
    date: string;
    sortDate: string;
    cover: PhotoAsset;
    photos: PhotoAsset[];
    description: string[];
}

type PhotoSortOrder = 'newest' | 'oldest';

const PHOTO_ALBUMS: PhotoAlbum[] = [
    {
        id: 'good-morning-apple-park',
        title: 'Good Morning, Apple Park',
        date: 'Apple Park, California · June 7–9, 2026',
        sortDate: '2026-06-07',
        cover: {
            src: wwdc26RainbowDucks,
            alt: 'A rainbow arch and a family of ducks on the lawn at Apple Park',
        },
        photos: [
            {
                src: wwdc26RainbowDucks,
                alt: 'A rainbow arch and a family of ducks on the lawn at Apple Park',
            },
            {
                src: wwdc26BadgeApplePark,
                alt: 'A hand holding a WWDC26 badge in front of the event sign at Apple Park',
            },
            {
                src: wwdc26RingBuildingFlowers,
                alt: 'The curved Apple Park facade rising above a field of white flowers',
            },
            {
                src: wwdc26DeveloperSelfies,
                alt: 'Two selfies with developers wearing WWDC26 badges at Apple Park',
            },
            {
                src: wwdc26KeynoteStage,
                alt: 'Tim Cook onstage beneath the glowing WWDC26 Apple logo',
            },
            {
                src: wwdc26MandalorianScreening,
                alt: 'A special screening of The Mandalorian and Grogu at Steve Jobs Theater',
            },
            {
                src: wwdc26ThinkingDifferent,
                alt: 'A rainbow Apple artwork celebrating 50 years of thinking different',
            },
            {
                src: wwdc26Macintosh1984,
                alt: 'The original 1984 Macintosh on display at Apple Park',
            },
            {
                src: wwdc26IphoneHistoryDisplay,
                alt: 'A rainbow Apple sculpture beside a display of historic iPhones',
            },
        ],
        description: [
            'Got invited to WWDC26.',
            'Watching the keynote from the lawn at Apple Park felt even more dreamlike than I’d imagined.',
            'The sunlight was perfect. So was the breeze.',
            'The moment the keynote began, the whole crowd fell quiet, almost instinctively.',
            'My first time sitting in the third row at an Apple keynote. My first time hearing Tim Cook say those words in person: “Good morning.”',
            'Maybe the last, too.',
            'Over those few days, I met developers from all over the world. Some were building indie apps. Some were working on accessibility. Others had been coming back for years.',
            'I also got to spend a long time talking with several Apple engineers. They listened closely to everyone’s product gripes and shared some of the thinking behind their design decisions. You could tell how deeply they cared about the user experience.',
            'Later, I went to Steve Jobs Theater for a special screening of The Mandalorian and Grogu. Steve Jobs Theater lived up to the legend. The movie… not so much.',
            'But sitting there—applauding and cheering with a room full of people who love making things—was more than enough. ',
            'In a way, it also felt like watching an era quietly fade.',
            'The era of keynote surprises, product idealists, and “one more thing” seems farther away every year.',
            'But at least we were there to see it shine at its brightest.',
        ],
    },
    {
        id: 'swift-student-challenge-2026',
        title: 'Swift Student Challenge 2026',
        date: 'Champaign, Illinois · June 1, 2026',
        sortDate: '2026-06-01',
        cover: {
            src: swiftStudentChallenge2026Award,
            alt: 'A Swift Student Challenge 2026 winner letter beside an AirPods Max box and award package',
        },
        photos: [
            {
                src: swiftStudentChallenge2026Award,
                alt: 'A Swift Student Challenge 2026 winner letter beside an AirPods Max box and award package',
            },
        ],
        description: ['My Swift Student Challenge winner letter arrived.'],
    },
    {
        id: 'powder-day-at-winter-park',
        title: 'Powder Day at Winter Park',
        date: 'Winter Park, Colorado · March 15, 2025',
        sortDate: '2025-03-15',
        cover: {
            src: winterParkSnowboard,
            alt: 'A snowboarder in black gear resting in the snow at Winter Park',
        },
        photos: [
            {
                src: winterParkSnowboard,
                alt: 'A snowboarder in black gear resting in the snow at Winter Park',
            },
        ],
        description: ['🏂'],
    },
    {
        id: 'thrills-beneath-mount-fuji',
        title: 'Thrills Beneath Mount Fuji',
        date: 'Fuji-Q Highland, Japan · January 7, 2025',
        sortDate: '2025-01-07',
        cover: {
            src: fujiQSwingMountFuji,
            alt: 'A glowing swing ride and roller coaster tracks beneath Mount Fuji at dusk',
        },
        photos: [
            {
                src: fujiQSwingMountFuji,
                alt: 'A glowing swing ride and roller coaster tracks beneath Mount Fuji at dusk',
            },
            {
                src: fujiQCoasterMountFuji,
                alt: 'Roller coaster loops silhouetted against Mount Fuji in purple twilight',
            },
            {
                src: fujiQHauntedHospitalSkulls,
                alt: 'A pile of skull props at the Haunted Hospital in Fuji-Q Highland',
            },
            {
                src: fujiQJikyuHospitalCharm,
                alt: 'A hand holding a protective charm outside Jikyu General Hospital',
            },
        ],
        description: [
            'Fuji-Q Highland, right at the foot of Mount Fuji. 🎢',
            'Four roller coasters, each a Guinness World Record breaker.',
            'Wait times starting at 120 minutes—another lesson in East Asia’s unmistakable queuing culture.',
            'Still, they were absolutely worth it.',
            'It had been a while since I felt that kind of adrenaline rush.',
            'Beyond the coasters, there was the Haunted Hospital, reportedly converted from an abandoned hospital and once a Guinness World Record–holding haunted attraction.',
            'But no matter how legendary a haunted house once was, in an age where escape rooms are everywhere, even this one can start to feel surprisingly ordinary.',
        ],
    },
    {
        id: 'first-light-of-2025',
        title: 'First Light of 2025',
        date: 'Lake Yamanaka, Japan · January 1, 2025',
        sortDate: '2025-01-01',
        cover: {
            src: lakeYamanakaFirstLight,
            alt: 'Swans on Lake Yamanaka with Mount Fuji glowing pink at sunrise',
        },
        photos: [
            {
                src: lakeYamanakaFirstLight,
                alt: 'Swans on Lake Yamanaka with Mount Fuji glowing pink at sunrise',
            },
        ],
        description: [
            'The first light of 2025 painted Mount Fuji pink. 🗻️',
            'Happy New Year! 🎆',
        ],
    },
    {
        id: 'summer-colors-in-sapporo',
        title: 'Summer Colors in Sapporo',
        date: 'Sapporo Bankei Ski Area, Japan · August 7, 2024',
        sortDate: '2024-08-07',
        cover: {
            src: sapporoBankeiFireworksFan,
            alt: 'Sweeping gold and purple fireworks filling the night sky in Sapporo',
        },
        photos: [
            {
                src: sapporoBankeiFireworksRedGreen,
                alt: 'Red and green fireworks blooming against a black night sky',
            },
            {
                src: sapporoBankeiFireworksFan,
                alt: 'Sweeping gold and purple fireworks filling the night sky in Sapporo',
            },
            {
                src: sapporoBankeiFireworksRedWhite,
                alt: 'Red and white fireworks scattered across the night sky',
            },
            {
                src: sapporoBankeiYukataFireworks,
                alt: 'Friends in yukata watching fireworks from the grassy ski slope',
            },
        ],
        description: [
            'なついろ祭り — summer colors, festival night.',
            'Achievement unlocked: watching a fireworks festival with friends, all of us dressed in yukata.',
            'It poured right up until the show was about to begin.',
            'For a while, I thought we might not get to see the fireworks at all.',
        ],
    },
    {
        id: 'uji-in-matcha-green',
        title: 'Uji in Matcha Green',
        date: 'Uji, Japan · August 2, 2024',
        sortDate: '2024-08-02',
        cover: {
            src: ujiMatchaDessert,
            alt: 'Matcha desserts in shades of green on a wooden tray',
        },
        photos: [
            {
                src: ujiTorii,
                alt: 'A vermilion torii gate framed by deep green foliage in Uji',
            },
            {
                src: ujiMatchaDessert,
                alt: 'Matcha desserts in shades of green on a wooden tray',
            },
            {
                src: ujiRedBench,
                alt: 'A red bench beneath a leafy archway in Uji',
            },
            {
                src: ujiEveningStreet,
                alt: 'Uji storefronts and overhead wires in warm evening light',
            },
        ],
        description: ['Uji in matcha green.'],
    },
    {
        id: 'a-new-chapter-at-uiuc',
        title: 'A New Chapter at UIUC',
        date: 'Champaign–Urbana, Illinois · August 21, 2023',
        sortDate: '2023-08-21',
        cover: {
            src: uiucUnionI,
            alt: 'A giant orange and blue Block I with balloons outside the Illini Union',
        },
        photos: [
            {
                src: uiucQuadDay,
                alt: 'Students gathering beneath orange tents during UIUC Quad Day',
            },
            {
                src: uiucBookstoreOverlook,
                alt: 'The busy UIUC bookstore seen through a circular opening above',
            },
            {
                src: uiucQuadStage,
                alt: 'Students watching a performance on the UIUC Main Quad',
            },
            {
                src: uiucMammoth,
                alt: 'A mammoth statue beside a red-brick UIUC building during Quad Day',
            },
            {
                src: uiucUnionI,
                alt: 'A giant orange and blue Block I with balloons outside the Illini Union',
            },
            {
                src: uiucLincolnHall,
                alt: 'The Lincoln Hall sign in front of its red-brick campus building',
            },
            {
                src: uiucIllinoisCap,
                alt: 'A navy Illinois cap embroidered with the orange Block I',
            },
            {
                src: uiucIllinoisMerch,
                alt: 'Orange Illinois merchandise displayed inside the campus bookstore',
            },
            {
                src: uiucBookstoreBooks,
                alt: 'Books displayed on a shelf inside the UIUC bookstore',
            },
        ],
        description: [
            'UIUC 🍾️',
            'Classes have officially begun.',
            'A new chapter of my life starts here.',
            'I hope life will be kind to me.',
        ],
    },
];

const formatItemCount = (count: number, singular: string) =>
    `${count} ${singular}${count === 1 ? '' : 's'}`;

type RelatedApp = 'photos' | 'projects' | 'resume' | 'research' | 'contact' | 'credits';

const FileLink: React.FC<{ app: RelatedApp; children: React.ReactNode }> = ({ app, children }) => (
    <button
        type="button"
        className="file-link"
        onClick={() => window.dispatchEvent(new CustomEvent('os:open', { detail: app }))}
    >
        {children} <span aria-hidden="true">→</span>
    </button>
);

const FileWindow: React.FC<FileWindowProps> = ({
    title,
    icon = 'textFileIcon',
    top = 70,
    left = 220,
    width = 640,
    height = 520,
    layout = 'document',
    bottomLeftText = 'Desktop file',
    children,
    ...props
}) => (
    <Window
        top={top}
        left={left}
        width={width}
        height={height}
        windowTitle={title}
        windowBarIcon={icon}
        closeWindow={props.onClose}
        onInteract={props.onInteract}
        minimizeWindow={props.onMinimize}
        bottomLeftText={bottomLeftText}
    >
        <div
            className="desktop-file-page"
            data-layout={layout}
            tabIndex={layout === 'document' ? 0 : undefined}
        >
            {children}
        </div>
    </Window>
);

export const ThisComputer: React.FC<WindowAppProps> = (props) => (
    <FileWindow {...props} title="This Computer" icon="computerBig" top={82}
        left={300} width={596} height={422} bottomLeftText="System information">
        <article className="file-sheet">
            <p className="file-caption">Jerry’s Room</p>
            <h2>JianweiOS</h2>
            <p>
                This is my desk in miniature. The folders hold my work, the photos
                I’ve taken and a few things I like to do away from the keyboard.
            </p>
            <dl className="file-details">
                <dt>Owner</dt><dd>{name}</dd>
                <dt>School</dt><dd>{headline}</dd>
                <dt>Focus</dt><dd>Mixed reality and generative AI</dd>
                <dt>Built with</dt><dd>Three.js, React and TypeScript</dd>
            </dl>
            <footer className="file-actions">
                <FileLink app="projects">Projects</FileLink>
                <FileLink app="photos">Photos</FileLink>
                <FileLink app="credits">Credits</FileLink>
            </footer>
        </article>
    </FileWindow>
);

export const AboutTxt: React.FC<WindowAppProps> = (props) => (
    <FileWindow {...props} title="About Me" top={104} left={236} width={746}
        height={474} bottomLeftText={name}>
        <article className="file-sheet file-about">
            <img src={portrait} alt="Portrait of Jianwei Ni" />
            <section>
                <p className="file-caption">Champaign, Illinois</p>
                <h2>I’m {name}.</h2>
                <p>
                    I study computer science and statistics at UIUC. I build
                    mixed reality experiences and work on how people learn
                    with AI.
                </p>
                <p>
                    At Carle Illinois College of Medicine, I’ve been building
                    a tutor for Apple Vision Pro. One detail I keep coming
                    back to is timing. When a student pauses, should the
                    tutor offer a hint or give them another moment to think?
                </p>
                <p>My photo albums follow me from the Illinois campus to the shores of Lake Yamanaka.</p>
                <footer className="file-actions">
                    <FileLink app="projects">Projects</FileLink>
                    <FileLink app="photos">Photos</FileLink>
                    <FileLink app="contact">Contact</FileLink>
                </footer>
            </section>
        </article>
    </FileWindow>
);

export const ResumePdf: React.FC<WindowAppProps> = (props) => {
    const [preview, setPreview] = useState(false);
    const inMonitor = document.documentElement.classList.contains('in-monitor');
    const [zoomed, setZoomed] = useState(false);
    const pages = useRef<HTMLDivElement>(null);
    const focus = useRef<{ x: number; y: number } | null>(null);

    // Keep the tapped text in view when switching between fit and reading sizes.
    const toggleZoom = (event?: React.MouseEvent) => {
        const el = pages.current;
        if (!el) return;
        const bounds = el.getBoundingClientRect();
        const x = event?.detail ? event.clientX - bounds.left : el.clientWidth / 2;
        const y = event?.detail ? event.clientY - bounds.top : el.clientHeight / 2;
        focus.current = {
            x: (el.scrollLeft + x) / el.scrollWidth,
            y: (el.scrollTop + y) / el.scrollHeight,
        };
        setZoomed(!zoomed);
    };
    React.useLayoutEffect(() => {
        const el = pages.current;
        if (!el || !focus.current) return;
        el.scrollLeft = focus.current.x * el.scrollWidth - el.clientWidth / 2;
        el.scrollTop = focus.current.y * el.scrollHeight - el.clientHeight / 2;
        focus.current = null;
    }, [zoomed]);

    const zoomLabel = zoomed ? 'Fit to width' : 'Zoom in';
    return (
        <FileWindow {...props} title="Resume.pdf" icon="pdfIcon" top={54} left={232}
            width={808} height={622} layout="reader" bottomLeftText="/resume.pdf">
            <header className="file-reader-tools">
                {(inMonitor || navigator.pdfViewerEnabled) && (
                    <button type="button" className="file-link" onClick={() => {
                        setPreview(!preview);
                        setZoomed(false);
                    }}>
                        {preview ? 'View summary' : 'Preview PDF'}
                    </button>
                )}
                {preview && inMonitor && (
                    <button type="button" className="file-link file-zoom" aria-label={zoomLabel}
                        onClick={() => toggleZoom()}>{zoomed ? '−' : '+'}</button>
                )}
                <a className="file-link" href="/resume.pdf" download="Jianwei-Ni-Resume.pdf"
                    target="_blank" rel="noopener noreferrer">
                    Download <span aria-hidden="true">↓</span>
                </a>
                <a className="file-primary" href="/resume.pdf" target="_blank" rel="noopener noreferrer">
                    Open PDF <span aria-hidden="true">↗</span>
                </a>
            </header>
            {preview && inMonitor ? (
                <div className="file-pdf-pages" ref={pages} data-zoomed={zoomed}
                    role="region" aria-label="Résumé preview" tabIndex={0}>
                    {[resumePageOne, resumePageTwo].map((page, index) => (
                        <button key={page} type="button" aria-label={`Page ${index + 1}, ${zoomLabel}`}
                            onClick={toggleZoom}>
                            <img src={page} width="1530" height="1980" alt="" draggable={false} />
                        </button>
                    ))}
                </div>
            ) : preview ? (
                <iframe className="file-pdf" title="Jianwei Ni’s résumé" src="/resume.pdf#view=FitH" />
            ) : (
                <article className="file-sheet file-resume" tabIndex={0} aria-label="Résumé summary">
                    <h2>{name}</h2>
                    <a href={`mailto:${email}`}>{email}</a>
                    <h3 className="file-caption">Education</h3>
                    {educationList.map((item) => (
                        <section key={item.school}>
                            <h4>{item.school}</h4>
                            <p>{item.major}</p>
                        </section>
                    ))}
                    <h3 className="file-caption">Experience</h3>
                    {careerList.map((item) => (
                        <section key={item.company}>
                            <h4>{item.title}</h4>
                            <span>{yearRange(item.start, item.end)}</span>
                            <p>{item.company}</p>
                        </section>
                    ))}
                    <footer className="file-actions">
                        <FileLink app="projects">Selected projects</FileLink>
                        <FileLink app="research">Research notes</FileLink>
                    </footer>
                </article>
            )}
        </FileWindow>
    );
};

export const ProjectsFolder: React.FC<WindowAppProps> = (props) => {
    const [index, setIndex] = useState(0);
    const projectButtons = useRef<HTMLButtonElement[]>([]);
    const project = projects[index];
    const nextIndex = (index + 1) % projects.length;
    const selectProject = (next: number) => {
        projectButtons.current[next]?.focus();
        setIndex(next);
    };

    // The sidebar becomes a horizontal strip in a compact window.
    const moveSelection = (event: React.KeyboardEvent, from: number) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const { key } = event;
        let next: number;
        if (key === 'ArrowDown' || key === 'ArrowRight') next = Math.min(from + 1, projects.length - 1);
        else if (key === 'ArrowUp' || key === 'ArrowLeft') next = Math.max(from - 1, 0);
        else if (key === 'Home') next = 0;
        else if (key === 'End') next = projects.length - 1;
        else return;
        event.preventDefault();
        event.stopPropagation();
        selectProject(next);
    };

    return (
        <FileWindow {...props} title="Projects" icon="folderIcon" top={64}
            left={180} width={920} height={600} layout="reader"
            bottomLeftText={project.name}>
            <div className="file-projects">
                <nav aria-label="Selected projects">
                    <h2 className="file-caption">Selected work</h2>
                    {projects.map((item, i) => (
                        <button
                            type="button"
                            key={item.name}
                            ref={(element) => { projectButtons.current[i] = element; }}
                            aria-label={item.name}
                            aria-pressed={i === index}
                            onKeyDown={event => moveSelection(event, i)}
                            onClick={() => setIndex(i)}
                        >
                            <img src={item.image} alt="" />
                            <span className="project-tab-long">{item.name}<small>{item.platform}</small></span>
                            <span className="project-tab-short">{item.shortName}</span>
                        </button>
                    ))}
                    <footer>
                        <FileLink app="research">Research notes</FileLink>
                        <FileLink app="resume">Résumé</FileLink>
                    </footer>
                </nav>
                <article key={project.name} className="file-case" tabIndex={0} aria-labelledby="project-title">
                    <header>
                        <p className="file-caption">{project.focus} · {project.platform}</p>
                        <h2 id="project-title">{project.name}</h2>
                    </header>
                    <a
                        className="file-case-visual"
                        href={project.link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Watch ${project.name} demo on YouTube`}
                    >
                        <img src={project.image} alt={project.alt} />
                        <span>
                            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
                                <path d="M2 1 11 6 2 11Z" />
                            </svg>
                            {project.link.label}
                        </span>
                    </a>
                    <p className="file-case-intro">{project.description}</p>
                    {project.notes.map((note) => <p key={note}>{note}</p>)}
                    <p className="file-stack">{project.tags.join(' · ')}</p>
                    <footer className="file-actions">
                        <FileLink app="research">Research notes</FileLink>
                        <button
                            className="file-link"
                            type="button"
                            onClick={() => selectProject(nextIndex)}
                        >
                            Next project <span aria-hidden="true">→</span>
                        </button>
                    </footer>
                </article>
            </div>
        </FileWindow>
    );
};

export const ResearchNotes: React.FC<WindowAppProps> = (props) => (
    <FileWindow {...props} title="Research Notes" top={74} left={250}
        width={778} height={570} bottomLeftText="Publications">
        <article className="file-sheet file-papers">
            <p className="file-caption">Mixed reality &amp; AI</p>
            <h2>Research notes</h2>
            {publications.map(({ title, year, authors, venue }) => (
                <section key={title}>
                    <time>{year}</time>
                    <h3>{title}</h3>
                    <p>{authors.split(/(Ni, J\.)/).map((part, i) =>
                        part === 'Ni, J.' ? <strong key={i}>{part}</strong> : part
                    )}</p>
                    <p>{venue}</p>
                </section>
            ))}
            <footer className="file-actions">
                <FileLink app="projects">Related projects</FileLink>
                <FileLink app="contact">Contact</FileLink>
            </footer>
        </article>
    </FileWindow>
);

export const ContactCard: React.FC<WindowAppProps> = (props) => {
    const linkedin = socialLinks.find((link) => link.name === 'Linkedin')?.href;
    const [status, setStatus] = useState('');
    const emailRef = useRef<HTMLAnchorElement>(null);
    useEffect(() => {
        if (!status) return;
        const timer = window.setTimeout(() => setStatus(''), 3000);
        return () => window.clearTimeout(timer);
    }, [status]);
    const copyEmail = async () => {
        try {
            await navigator.clipboard.writeText(email);
            setStatus('Email copied');
        } catch {
            if (emailRef.current) window.getSelection()?.selectAllChildren(emailRef.current);
            setStatus('Select and copy the email address');
        }
    };

    return (
        <FileWindow {...props} title="Contact Card" icon="linkIcon" top={112}
            left={324} width={568} height={394} bottomLeftText="Address book">
            <article className="file-sheet file-contact">
                <header>
                    <img src={portrait} alt="" width={76} height={76} />
                    <section><h2>{name}</h2><p>{headline}</p></section>
                </header>
                <dl className="file-details">
                    <dt>Email</dt>
                    <dd>
                        <a ref={emailRef} href={`mailto:${email}`}>{email}</a>
                        <button type="button" aria-label="Copy email address" title="Copy email address"
                            onClick={copyEmail}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                strokeWidth="1.7" width="18" height="18" aria-hidden="true">
                                {status === 'Email copied' ? (
                                    <path d="m4 12 5 5 11-11" strokeWidth="2.5" />
                                ) : (
                                    <>
                                        <rect x="9" y="9" width="12" height="12" rx="2" />
                                        <path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" />
                                    </>
                                )}
                            </svg>
                        </button>
                    </dd>
                    <dt>GitHub</dt>
                    <dd>
                        <a href={`https://github.com/${githubUsername}`} target="_blank" rel="noopener noreferrer">
                            @{githubUsername} <span aria-hidden="true">↗</span>
                        </a>
                    </dd>
                    {linkedin && (
                        <>
                            <dt>LinkedIn</dt>
                            <dd>
                                <a href={linkedin} target="_blank" rel="noopener noreferrer">
                                    {name} <span aria-hidden="true">↗</span>
                                </a>
                            </dd>
                        </>
                    )}
                </dl>
                <p role="status">{status}</p>
            </article>
        </FileWindow>
    );
};

export const MusicDisk: React.FC<WindowAppProps> = (props) => (
    <FileWindow {...props} title="Music Disk" icon="musicDiskIcon" top={96}
        left={274} width={720} height={510} bottomLeftText={formatItemCount(tracks.length, 'track')}>
        <MusicPlayer album="Café Hours" />
    </FileWindow>
);

export const PhotosFolder: React.FC<WindowAppProps> = (props) => {
    const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
    const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(
        null
    );
    const [sortOrder, setSortOrder] = useState<PhotoSortOrder>('newest');
    const albumButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
    const lastOpenedAlbumIdRef = useRef<string | null>(null);
    const backButtonRef = useRef<HTMLButtonElement>(null);
    const activePhotoButtonRef = useRef<HTMLButtonElement>(null);
    const detailSectionRef = useRef<HTMLElement>(null);
    const viewerRef = useRef<HTMLDivElement>(null);
    const viewerCloseButtonRef = useRef<HTMLButtonElement>(null);
    const restoreAlbumFocusRef = useRef(false);
    const restorePhotoFocusRef = useRef(false);
    const libraryRef = useRef<HTMLElement>(null);
    const libraryScroll = useRef(0);
    const swipeStart = useRef<{ x: number; y: number } | null>(null);
    const sortedAlbums = useMemo(
        () =>
            [...PHOTO_ALBUMS].sort((albumA, albumB) => {
                const chronologicalOrder = albumA.sortDate.localeCompare(
                    albumB.sortDate
                );
                return sortOrder === 'oldest'
                    ? chronologicalOrder
                    : -chronologicalOrder;
            }),
        [sortOrder]
    );
    const selectedAlbum =
        PHOTO_ALBUMS.find((album) => album.id === selectedAlbumId) || null;
    const selectedPhoto =
        selectedAlbum && selectedPhotoIndex !== null
            ? selectedAlbum.photos[selectedPhotoIndex] || null
            : null;
    const isViewerOpen = Boolean(selectedPhoto);

    useEffect(() => {
        if (selectedPhotoIndex === null) return;
        const strip = viewerRef.current?.querySelector<HTMLElement>('.photos-filmstrip');
        const selected = strip?.querySelector<HTMLElement>('[aria-current]');
        if (strip && selected) {
            // Scroll only the strip, never the page hosting the monitor.
            strip.scrollLeft = selected.offsetLeft - (strip.clientWidth - selected.offsetWidth) / 2;
        }
    }, [selectedPhotoIndex]);

    useEffect(() => {
        if (selectedAlbum) {
            backButtonRef.current?.focus({ preventScroll: true });
            return;
        }

        if (restoreAlbumFocusRef.current) {
            if (libraryRef.current) libraryRef.current.scrollTop = libraryScroll.current;
            const lastOpenedAlbumId = lastOpenedAlbumIdRef.current;
            if (lastOpenedAlbumId) {
                albumButtonRefs.current
                    .get(lastOpenedAlbumId)
                    ?.focus({ preventScroll: true });
            }
            restoreAlbumFocusRef.current = false;
        }
    }, [selectedAlbum]);

    useEffect(() => {
        const detailSection = detailSectionRef.current;
        if (!detailSection) return;

        if (isViewerOpen) {
            detailSection.setAttribute('inert', '');
        } else {
            detailSection.removeAttribute('inert');
        }
    }, [isViewerOpen]);

    useEffect(() => {
        if (isViewerOpen) {
            viewerCloseButtonRef.current?.focus({ preventScroll: true });
            return;
        }

        if (restorePhotoFocusRef.current) {
            activePhotoButtonRef.current?.focus({ preventScroll: true });
            restorePhotoFocusRef.current = false;
        }
    }, [isViewerOpen]);

    const openAlbum = (
        albumId: string,
        event: React.MouseEvent<HTMLButtonElement>
    ) => {
        if (event.detail > 1) return;
        libraryScroll.current = libraryRef.current?.scrollTop || 0;
        lastOpenedAlbumIdRef.current = albumId;
        setSelectedPhotoIndex(null);
        setSelectedAlbumId(albumId);
    };

    const closeAlbum = () => {
        restoreAlbumFocusRef.current = true;
        restorePhotoFocusRef.current = false;
        setSelectedPhotoIndex(null);
        setSelectedAlbumId(null);
    };

    const openPhoto = (
        photoIndex: number,
        event: React.MouseEvent<HTMLButtonElement>
    ) => {
        activePhotoButtonRef.current = event.currentTarget;
        setSelectedPhotoIndex(photoIndex);
    };

    const closePhoto = () => {
        restorePhotoFocusRef.current = true;
        setSelectedPhotoIndex(null);
    };

    const navigatePhoto = (direction: -1 | 1) => {
        if (!selectedAlbum || selectedPhotoIndex === null) return;

        // A disabled arrow otherwise drops keyboard focus to the document body.
        const nextIndex = selectedPhotoIndex + direction;
        if ((nextIndex === 0 || nextIndex === selectedAlbum.photos.length - 1) &&
            document.activeElement?.classList.contains('photos-lightbox-nav')) {
            viewerCloseButtonRef.current?.focus({ preventScroll: true });
        }
        setSelectedPhotoIndex((currentIndex) => {
            if (currentIndex === null) return currentIndex;
            const nextIndex = currentIndex + direction;
            return Math.min(
                selectedAlbum.photos.length - 1,
                Math.max(0, nextIndex)
            );
        });
    };

    const finishSwipe = (event: React.TouchEvent) => {
        const start = swipeStart.current;
        swipeStart.current = null;
        if (!start || !event.changedTouches.length) return;
        const deltaX = event.changedTouches[0].clientX - start.x;
        const deltaY = event.changedTouches[0].clientY - start.y;
        if (Math.abs(deltaX) >= 40 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
            navigatePhoto(deltaX < 0 ? 1 : -1);
        }
    };

    const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
        // Synthetic keys forwarded through the monitor have no browser default action.
        if (!event.nativeEvent.isTrusted && event.target instanceof HTMLButtonElement &&
            (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            event.target.click();
            return;
        }

        if (selectedPhoto) {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                closePhoto();
                return;
            }

            if (event.key === 'ArrowLeft') {
                event.preventDefault();
                event.stopPropagation();
                navigatePhoto(-1);
                return;
            }

            if (event.key === 'ArrowRight') {
                event.preventDefault();
                event.stopPropagation();
                navigatePhoto(1);
            }
            return;
        }

        if (event.key === 'Escape' && selectedAlbum) {
            event.preventDefault();
            event.stopPropagation();
            closeAlbum();
        }
    };

    const handleViewerTabKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.key !== 'Tab') return;

        const controls = Array.from(
            viewerRef.current?.querySelectorAll<HTMLButtonElement>(
                'button:not(:disabled)'
            ) || []
        ).filter(button => button.getClientRects().length > 0);
        if (!controls.length) return;

        event.preventDefault();
        event.stopPropagation();
        const activeControlIndex = controls.indexOf(
            document.activeElement as HTMLButtonElement
        );
        const direction = event.shiftKey ? -1 : 1;
        const nextControlIndex =
            activeControlIndex < 0
                ? 0
                : (activeControlIndex + direction + controls.length) %
                  controls.length;
        controls[nextControlIndex].focus({ preventScroll: true });
    };

    const galleryLayout = !selectedAlbum
        ? 'single'
        : selectedAlbum.photos.length === 1
          ? 'single'
          : selectedAlbum.photos.length <= 4
            ? 'compact'
            : 'many';

    return (
        <FileWindow
            {...props}
            title="Photos"
            layout="gallery"
            icon="photoIcon"
            top={44}
            left={180}
            width={860}
            height={600}
            bottomLeftText={`${formatItemCount(
                PHOTO_ALBUMS.length,
                'album'
            )} · ${formatItemCount(
                PHOTO_ALBUMS.reduce(
                    (total, album) => total + album.photos.length,
                    0
                ),
                'photo'
            )}`}
        >
            <div
                className="photos-app"
                onKeyDown={handleKeyDown}
                onClickCapture={(event) => {
                    // WebKit can leave focus on the window layer after a click.
                    // Keep Escape and the arrow keys inside the open album or viewer.
                    if (!selectedAlbum || event.currentTarget.contains(document.activeElement)) return;
                    const button = event.target instanceof Element ? event.target.closest('button') : null;
                    (button ?? viewerCloseButtonRef.current ?? backButtonRef.current)?.focus({ preventScroll: true });
                }}
                aria-label="Personal photo albums"
            >
                {selectedAlbum ? (
                    <section
                        ref={detailSectionRef}
                        className="photos-view photos-detail"
                        aria-labelledby="photos-album-title"
                    >
                        <div className="photos-detail-toolbar">
                            <button
                                ref={backButtonRef}
                                type="button"
                                className="photos-back-button"
                                onClick={closeAlbum}
                            >
                                <span aria-hidden="true">‹</span>
                                Albums
                            </button>
                            <span className="photos-toolbar-count">
                                {formatItemCount(
                                    selectedAlbum.photos.length,
                                    'photo'
                                )}
                            </span>
                        </div>

                        <div className="photos-detail-body">
                            <div
                                className={`photos-detail-gallery photos-detail-gallery--${galleryLayout}`}
                                aria-label={`${selectedAlbum.title} photos`}
                                role="list"
                            >
                                {selectedAlbum.photos.map((photo, photoIndex) => (
                                    <figure
                                        className="photos-detail-photo"
                                        key={`${selectedAlbum.id}-${photo.src}`}
                                        role="listitem"
                                    >
                                        <button
                                            type="button"
                                            className="photos-detail-photo-button"
                                            aria-label={`View photo ${
                                                photoIndex + 1
                                            } of ${
                                                selectedAlbum.photos.length
                                            }: ${photo.alt}`}
                                            onClick={(event) =>
                                                openPhoto(photoIndex, event)
                                            }
                                        >
                                            <img
                                                src={photo.src}
                                                alt={photo.alt}
                                                loading={
                                                    photoIndex === 0
                                                        ? 'eager'
                                                        : 'lazy'
                                                }
                                                decoding="async"
                                            />
                                        </button>
                                    </figure>
                                ))}
                            </div>

                            <article className="photos-story" tabIndex={0} aria-label="Album notes">
                                <div className="photos-story-heading">
                                    <h2 id="photos-album-title">
                                        {selectedAlbum.title}
                                    </h2>
                                    <p className="photos-story-meta">
                                        {selectedAlbum.date}
                                    </p>
                                </div>
                                <div className="photos-story-copy">
                                    {selectedAlbum.description.map((paragraph) => (
                                        <p key={paragraph}>{paragraph}</p>
                                    ))}
                                </div>
                            </article>
                        </div>
                    </section>
                ) : (
                    <section
                        ref={libraryRef}
                        className="photos-view photos-library"
                        aria-labelledby="photos-library-title"
                    >
                        <header className="photos-library-header">
                            <h2 id="photos-library-title">Albums</h2>
                            <div className="photos-library-tools">
                                <span className="photos-album-count">
                                    {formatItemCount(PHOTO_ALBUMS.length, 'album')}
                                </span>
                                <div
                                    className="photos-sort-control"
                                    role="group"
                                    aria-label="Sort albums by date"
                                >
                                    <button
                                        type="button"
                                        className="photos-sort-button"
                                        aria-pressed={sortOrder === 'newest'}
                                        onClick={() => setSortOrder('newest')}
                                    >
                                        Newest
                                    </button>
                                    <button
                                        type="button"
                                        className="photos-sort-button"
                                        aria-pressed={sortOrder === 'oldest'}
                                        onClick={() => setSortOrder('oldest')}
                                    >
                                        Oldest
                                    </button>
                                </div>
                            </div>
                        </header>

                        <div className="photos-album-list">
                            {sortedAlbums.map((album) => (
                                <button
                                    ref={(element) => {
                                        if (element) {
                                            albumButtonRefs.current.set(
                                                album.id,
                                                element
                                            );
                                        } else {
                                            albumButtonRefs.current.delete(album.id);
                                        }
                                    }}
                                    className="photos-album-button"
                                    key={album.id}
                                    type="button"
                                    onClick={(event) => openAlbum(album.id, event)}
                                    aria-label={`Open ${album.title}, ${formatItemCount(
                                        album.photos.length,
                                        'photo'
                                    )}`}
                                >
                                    <span className="photos-album-cover">
                                        <img src={album.cover.src} alt={album.cover.alt}
                                            loading="lazy" decoding="async" />
                                        <span className="photos-cover-count" aria-hidden="true">
                                            <svg width="14" height="14" viewBox="0 0 16 16" fill="none"
                                                stroke="currentColor" strokeWidth="1.4">
                                                <rect x="4.5" y="1.5" width="10" height="10" rx="2" />
                                                <path d="M1.5 4.5v8a2 2 0 0 0 2 2h8" />
                                            </svg>
                                            {album.photos.length}
                                        </span>
                                    </span>
                                    <span className="photos-album-title">
                                        {album.title}
                                    </span>
                                    <span className="photos-album-meta">
                                        {album.date}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </section>
                )}

                {selectedAlbum &&
                selectedPhoto &&
                selectedPhotoIndex !== null ? (
                    <div
                        ref={viewerRef}
                        className="photos-lightbox"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="photos-lightbox-title"
                        onKeyDown={handleViewerTabKey}
                    >
                        <div className="photos-lightbox-toolbar">
                            <div className="photos-lightbox-meta">
                                <strong id="photos-lightbox-title">
                                    {selectedAlbum.title}
                                </strong>
                                <span aria-live="polite" aria-atomic="true">
                                    {selectedPhotoIndex + 1} of{' '}
                                    {selectedAlbum.photos.length}
                                </span>
                            </div>
                            <button
                                ref={viewerCloseButtonRef}
                                type="button"
                                className="photos-lightbox-close"
                                aria-label="Close photo viewer"
                                onClick={closePhoto}
                            >
                                <span aria-hidden="true">×</span>
                            </button>
                        </div>

                        <div className="photos-lightbox-stage">
                            <button
                                type="button"
                                className="photos-lightbox-nav photos-lightbox-nav--previous"
                                aria-label="Previous photo"
                                disabled={selectedPhotoIndex === 0}
                                onClick={() => navigatePhoto(-1)}
                            >
                                <span aria-hidden="true">‹</span>
                            </button>

                            <figure
                                className="photos-lightbox-photo"
                                onTouchStart={(event) => {
                                    const touch = event.touches[0];
                                    swipeStart.current = event.touches.length === 1
                                        ? { x: touch.clientX, y: touch.clientY }
                                        : null;
                                }}
                                onTouchEnd={finishSwipe}
                                onTouchCancel={() => { swipeStart.current = null; }}
                            >
                                <img
                                    key={selectedPhoto.src}
                                    src={selectedPhoto.src}
                                    alt={selectedPhoto.alt}
                                />
                            </figure>

                            <button
                                type="button"
                                className="photos-lightbox-nav photos-lightbox-nav--next"
                                aria-label="Next photo"
                                disabled={
                                    selectedPhotoIndex ===
                                    selectedAlbum.photos.length - 1
                                }
                                onClick={() => navigatePhoto(1)}
                            >
                                <span aria-hidden="true">›</span>
                            </button>
                            {selectedAlbum.photos.length > 1 && (
                                <nav className="photos-filmstrip" aria-label="Album thumbnails">
                                    {selectedAlbum.photos.map((photo, index) => (
                                        <button key={photo.src} type="button"
                                            aria-label={`Show photo ${index + 1}: ${photo.alt}`}
                                            aria-current={selectedPhotoIndex === index ? 'true' : undefined}
                                            onClick={() => setSelectedPhotoIndex(index)}>
                                            <img src={photo.src} alt="" decoding="async" />
                                        </button>
                                    ))}
                                </nav>
                            )}
                        </div>
                    </div>
                ) : null}
            </div>
        </FileWindow>
    );
};
