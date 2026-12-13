import { useState } from 'react';
import { awards, projects, publications } from '../../../config/infoConfig';
import awardPhoto from '../../assets/pictures/swift-student-challenge-2026-award.jpg';
import { Arrow } from './Actions';

function ProjectList() {
    return (
        <>
            {projects.map((project) => (
                <article className="folio-entry folio-project" key={project.name}>
                    <figure>
                        <img
                            loading="lazy"
                            src={project.image}
                            alt={project.alt}
                        />
                        <figcaption>{project.tags.join(' · ')}</figcaption>
                    </figure>
                    <div>
                        <span className="folio-label">{project.platform}</span>
                        <h2>{project.name}</h2>
                        <p>{project.description}</p>
                        <details>
                            <summary>Project notes</summary>
                            {project.notes.map((note) => <p key={note}>{note}</p>)}
                        </details>
                        <a
                            className="folio-link"
                            href={project.link.href}
                            aria-label={`Watch the ${project.name} demo on YouTube`}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            {project.link.label} <Arrow external />
                        </a>
                    </div>
                </article>
            ))}
        </>
    );
}

function Publications() {
    return (
        <>
            {publications.map((paper) => (
                <article className="folio-entry" key={paper.title}>
                    <span className="folio-date">{paper.year}</span>
                    <div>
                        <h2>{paper.title}</h2>
                        <p>{paper.authors}</p>
                        <p className="folio-source">{paper.venue}</p>
                    </div>
                </article>
            ))}
        </>
    );
}

function Awards() {
    return (
        <>
            {awards.map((award) => {
                const swift = award.name === 'Apple Swift Student Challenge Winner';
                return (
                    <article className={swift ? 'folio-entry folio-award' : 'folio-entry'} key={award.name}>
                        <span className="folio-date">{award.date}</span>
                        <div>
                            <h2>{award.name}</h2>
                            <p className="folio-source">{award.location}</p>
                            <p>{award.description}</p>
                        </div>
                        {swift && <img src={awardPhoto} alt="My 2026 winner letter and award package" />}
                    </article>
                );
            })}
        </>
    );
}

const categories = {
    'XR & AI': ProjectList,
    Publications,
    Awards,
};

export default function Projects() {
    const [selection, setSelection] = useState<keyof typeof categories>('XR & AI');
    const Collection = categories[selection];
    return (
        <>
            <header className="folio-heading">
                <h1>Projects</h1>
                <nav aria-label="Projects and research">
                    {(Object.keys(categories) as (keyof typeof categories)[]).map((label) => (
                        <button
                            type="button"
                            key={label}
                            onClick={() => setSelection(label)}
                            aria-current={selection === label ? 'page' : undefined}
                        >
                            {label}
                        </button>
                    ))}
                </nav>
            </header>
            <Collection />
        </>
    );
}
