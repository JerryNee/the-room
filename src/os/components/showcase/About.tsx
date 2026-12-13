import ring from '../../assets/pictures/wwdc26-ring-building-flowers.jpg';
import selfies from '../../assets/pictures/wwdc26-developer-selfies.jpg';
import { Arrow, ResumeDownload } from './Actions';

export default function About() {
    return (
        <div className="folio-split folio-about">
            <article>
                <span className="folio-label">About me</span>
                <h1>Call me Jerry.</h1>
                <p>
                    I’m Jianwei Ni, though most people know me as Jerry. I study
                    Computer Science and Statistics at the University of Illinois
                    Urbana-Champaign.
                </p>
                <p>
                    At Carle Illinois College of Medicine, I build simulations
                    for Apple Vision Pro. I study how an AI tutor can help
                    without interrupting a learner who has both hands busy.
                </p>
                <p>
                    I also keep a photo diary. In June 2026 I spent three days at
                    Apple Park, where I met developers from around the world and
                    watched the WWDC keynote from the lawn.
                </p>
                <div className="folio-actions">
                    <button
                        className="folio-button"
                        onClick={() => window.dispatchEvent(
                            new CustomEvent('os:open', { detail: 'photos' })
                        )}
                    >
                        Open Photos <Arrow />
                    </button>
                    <ResumeDownload />
                </div>
            </article>
            <figure>
                <img src={ring} alt="White flowers below the curved glass facade of Apple Park" />
                <img src={selfies} alt="Selfies with fellow developers at WWDC26" />
                <figcaption>Apple Park, California · June 2026</figcaption>
            </figure>
        </div>
    );
}
