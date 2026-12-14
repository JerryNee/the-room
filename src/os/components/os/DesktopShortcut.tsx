import AppIcon, { AppId, appNames } from './AppIcon';

// Prefer short captions in narrow cells. Screen readers keep the full name.
const shortNames: Partial<Record<AppId, string>> = {
    research: 'Research', computer: 'Computer', showcase: 'Showcase',
    games: 'Games', contact: 'Contact', music: 'Music', resume: 'Résumé',
};

interface DesktopShortcutProps {
    id: AppId;
    running?: boolean;
    onOpen: () => void;
}

export default function DesktopShortcut({ id, onOpen, running }: DesktopShortcutProps) {
    return (
        <button
            type="button"
            className="os-shortcut"
            id={`desktop-shortcut-${appNames[id].replace(/\s/g, '')}`}
            aria-label={appNames[id]}
            data-app={id}
            data-running={running}
            onClick={onOpen}
        >
            <AppIcon id={id} />
            <span className={shortNames[id] ? 'os-full-name' : undefined}>{appNames[id]}</span>
            {shortNames[id] && <span className="os-short-name">{shortNames[id]}</span>}
        </button>
    );
}
