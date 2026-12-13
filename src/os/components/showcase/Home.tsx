import { projects } from '../../../config/projects';
import portrait from '../../assets/pictures/jianwei.webp';
import badge from '../../assets/pictures/wwdc26-badge-apple-park.jpg';
import { Arrow, ResumeDownload } from './Actions';

interface HomeProps {
    onProjects: () => void;
    onAbout: () => void;
}

export default function Home({ onProjects, onAbout }: HomeProps) {
    const [featured] = projects;
    return (
        <>
            <div className="folio-intro">
                <header>
                    <span className="folio-label">CS &amp; Statistics · UIUC</span>
                    <h1>Jianwei Ni</h1>
                    <p>
                        I build mixed reality tools for medical training and
                        study when an AI tutor should speak up.
                    </p>
                    <div className="folio-actions">
                        <button className="folio-button" onClick={onAbout}>
                            About me <Arrow />
                        </button>
                        <ResumeDownload />
                    </div>
                </header>
                <div className="folio-prints">
                    <img src={portrait} alt="Jianwei Ni" />
                    <img src={badge} alt="My WWDC26 badge at Apple Park" />
                </div>
            </div>
            <button className="folio-feature" onClick={onProjects}>
                <img src={featured.image} alt="" />
                <span>
                    <span className="folio-label">Featured project</span>
                    <strong>{featured.name}</strong>
                </span>
                <span className="folio-link">
                    <span>View projects</span> <Arrow />
                </span>
            </button>
        </>
    );
}
