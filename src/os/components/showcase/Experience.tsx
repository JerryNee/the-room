import { careerList, educationList } from '../../../config/infoConfig';
import { ResumeDownload } from './Actions';
import { yearRange } from '../applications/yearRange';

const highlights: Record<string, string> = {
    'Immersive Intelligence Summer Camp at UIUC':
        'I led the design of a three-week AI and mixed reality curriculum for high school students and recruited the teaching team.',
    'Carle Illinois College of Medicine':
        'I built visionOS training simulations, led user research with 22 participants and mentored a team of ten developers and research assistants.',
    'Atlas Copco Group':
        'I built a Python tool that helped the team narrow more than 10,000 bid announcements to about 100 promising leads.',
};

export default function Experience() {
    return (
        <>
            <header className="folio-heading">
                <h1>Experience</h1>
                <ResumeDownload />
            </header>
            {careerList.map((item) => (
                <article className="folio-entry" key={item.company}>
                    <span className="folio-date">
                        {yearRange(item.start, item.end)}
                    </span>
                    <div>
                        <h2>{item.title}</h2>
                        <p className="folio-source">{item.company}</p>
                        {highlights[item.company] && <p>{highlights[item.company]}</p>}
                    </div>
                </article>
            ))}
            <h2 className="folio-label">Education</h2>
            {educationList.map((item) => (
                <article className="folio-entry" key={item.school}>
                    <span className="folio-date">{item.start} – {item.end}</span>
                    <div>
                        <h3>{item.major}</h3>
                        <p className="folio-source">{item.school}</p>
                    </div>
                </article>
            ))}
        </>
    );
}
