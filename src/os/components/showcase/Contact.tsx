import { useState } from 'react';
import { email, githubUsername, socialLinks } from '../../../config/infoConfig';
import { Arrow } from './Actions';

function openDraft(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = data.get('name');
    const company = data.get('company');
    const subject = `${name}${company ? ` from ${company}` : ''} via portfolio`;
    const body = `${data.get('message')}\n\n${name}\n${data.get('email')}`;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export default function Contact({ draft }: { draft: React.MutableRefObject<FormData | null> }) {
    const [status, setStatus] = useState('');
    // Keep an unfinished message across section changes, only while this window is open.
    const field = (name: string) => ({
        name,
        defaultValue: draft.current?.get(name)?.toString() ?? '',
    });
    const copyEmail = async () => {
        try {
            await navigator.clipboard.writeText(email);
            setStatus('Email address copied.');
        } catch {
            setStatus('Select the address above to copy it manually.');
        }
    };

    return (
        <div className="folio-split folio-contact">
            <header>
                <h1>Get in touch</h1>
                <p>
                    Working on a mixed reality app or a research project?
                    I’d love to hear what you’re building.
                </p>
                <div className="folio-address">
                    <a href={`mailto:${email}`}>{email}</a>
                    <button type="button" title="Copy email" aria-label="Copy email" onClick={copyEmail}>
                        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor"
                            strokeWidth="1.5" aria-hidden="true">
                            <rect x="7" y="7" width="11" height="11" rx="2" />
                            <path d="M4 13a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2" />
                        </svg>
                    </button>
                </div>
                <small role="status">{status}</small>
                <div className="folio-actions">
                    <a className="folio-link" target="_blank" rel="noopener noreferrer"
                        href={`https://github.com/${githubUsername}`}>
                        GitHub <Arrow external />
                    </a>
                    {socialLinks.map((link) => (
                        <a key={link.href} className="folio-link" target="_blank"
                            rel="noopener noreferrer" href={link.href}>
                            {link.icon === 'linkedin' ? 'LinkedIn' : link.name} <Arrow external />
                        </a>
                    ))}
                </div>
            </header>
            <form
                onSubmit={openDraft}
                onInput={(event) => { draft.current = new FormData(event.currentTarget); }}
            >
                <label>
                    Name
                    <input {...field('name')} autoComplete="name" required pattern=".*\S.*" />
                </label>
                <label>
                    Email
                    <input {...field('email')} type="email" autoComplete="email" required />
                </label>
                <label>
                    Company (optional)
                    <input {...field('company')} autoComplete="organization" />
                </label>
                <label>
                    Message
                    <textarea {...field('message')} rows={4} required />
                </label>
                <small>You can review and send this draft in your email app.</small>
                <button type="submit" className="folio-button">
                    Open email draft <Arrow external />
                </button>
            </form>
        </div>
    );
}
