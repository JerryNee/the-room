import AppIcon, { AppId, appNames } from './AppIcon';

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
            data-app={id}
            data-running={running}
            onClick={onOpen}
        >
            <AppIcon id={id} />
            <span>{appNames[id]}</span>
        </button>
    );
}
