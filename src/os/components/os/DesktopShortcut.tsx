import AppIcon, { AppId, appNames } from './AppIcon';

interface DesktopShortcutProps {
    id: AppId;
    onOpen: () => void;
}

export default function DesktopShortcut({ id, onOpen }: DesktopShortcutProps) {
    return (
        <button
            type="button"
            className="os-shortcut"
            id={`desktop-shortcut-${appNames[id].replace(/\s/g, '')}`}
            data-app={id}
            onClick={onOpen}
        >
            <AppIcon id={id} />
            <span>{appNames[id]}</span>
        </button>
    );
}
