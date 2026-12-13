import { useEffect, useRef, useState } from 'react';
import Window from '../os/Window';
import Home from '../showcase/Home';
import About from '../showcase/About';
import Experience from '../showcase/Experience';
import Projects from '../showcase/Projects';
import Contact from '../showcase/Contact';
import '../showcase/showcase.css';

const sections = ['Home', 'Projects', 'Experience', 'About', 'Contact'] as const;
type Section = (typeof sections)[number];

// The desktop owns the URL. Changing sections inside this window must not
// navigate the iframe or add steps to the room's Back history.
export default function ShowcaseExplorer(props: WindowAppProps) {
    const [section, setSection] = useState<Section>('Home');
    const view = useRef<HTMLElement>(null);
    const draft = useRef<FormData | null>(null);
    const pendingNavigation = useRef(false);
    const width = Math.min(1080, window.innerWidth - 88);
    const height = Math.min(780, window.innerHeight - 96);

    const navigate = (next: Section) => {
        if (view.current) view.current.scrollTop = 0;
        pendingNavigation.current = next !== section;
        setSection(next);
    };

    useEffect(() => {
        if (!pendingNavigation.current) return;
        view.current?.focus({ preventScroll: true });
        pendingNavigation.current = false;
    }, [section]);

    return (
        <Window
            top={(window.innerHeight - height + 40) / 2}
            left={(window.innerWidth - width) / 2}
            width={width}
            height={height}
            windowTitle="Jianwei Ni · Portfolio"
            windowBarIcon="showcaseIcon"
            closeWindow={props.onClose}
            onInteract={props.onInteract}
            minimizeWindow={props.onMinimize}
        >
            <div className="showcase-page">
                <nav aria-label="Portfolio sections">
                    {sections.map((item) => (
                        <button
                            key={item}
                            type="button"
                            aria-current={item === section ? 'page' : undefined}
                            onClick={() => navigate(item)}
                        >
                            {item}
                        </button>
                    ))}
                </nav>
                <section
                    ref={view}
                    className="folio-view"
                    tabIndex={0}
                    aria-label={section}
                >
                    <div className="folio-sheet" key={section}>
                        {section === 'Home' && (
                            <Home
                                onProjects={() => navigate('Projects')}
                                onAbout={() => navigate('About')}
                            />
                        )}
                        {section === 'Projects' && <Projects />}
                        {section === 'Experience' && <Experience />}
                        {section === 'About' && <About />}
                        {section === 'Contact' && <Contact draft={draft} />}
                    </div>
                </section>
            </div>
        </Window>
    );
}
