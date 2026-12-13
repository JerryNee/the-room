export function Arrow({ external = false }: { external?: boolean }) {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M3 10h14m-6-6 6 6-6 6" transform={external ? 'rotate(-45 10 10)' : undefined} />
        </svg>
    );
}

export function ResumeDownload() {
    return (
        <a
            className="folio-link"
            href="/resume.pdf"
            target="_blank"
            rel="noopener noreferrer"
            download="Jianwei-Ni-Resume.pdf"
        >
            Download résumé
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor"
                strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M10 3v10m-4-4 4 4 4-4m-11 5v3h14v-3" />
            </svg>
        </a>
    );
}
