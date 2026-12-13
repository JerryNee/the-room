import { useId } from 'react';

export const appNames = {
    projects: 'Projects',
    resume: 'Resume.pdf',
    contact: 'Contact Card',
    showcase: 'My Showcase',
    about: 'About Me',
    research: 'Research Notes',
    photos: 'Photos',
    music: 'Music Disk',
    games: 'Game Tracker',
    computer: 'This Computer',
    jerryordle: 'Jerryordle',
    credits: 'Credits',
};

export type AppId = keyof typeof appNames;

// Draw each desktop object at the same optical size. Scope the paint IDs so
// the task switcher and the shortcuts can display the same artwork together.
export default function AppIcon({ id }: { id: AppId }) {
    const uid = useId();
    const base = `url(#${uid})`;
    const gradient = (top: string, bottom: string) => (
        <defs>
            <linearGradient id={uid} x1="0" y1="0" x2="0" y2="1">
                <stop stopColor={top} />
                <stop offset="1" stopColor={bottom} />
            </linearGradient>
        </defs>
    );

    function artwork() {
        switch (id) {
            case 'projects':
                return <>
                    {gradient('#89d5bf', '#3d9484')}
                    <path fill="#256157" d="M3 14a5 5 0 0 1 5-5h14c4 0 7 6 11 6h23a5 5 0 0 1 5 5v29a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6Z" />
                    <rect x="7" y="18" width="50" height="31" rx="3" fill="#dbe4df" />
                    <rect x="9" y="21" width="46" height="29" rx="3" fill="white" />
                    <path d="M6 25h52q5 0 4 6l-2 19q-.6 6-6 6H10q-5.4 0-6-6L2 31q-1-6 4-6Z" fill={base} stroke="#b6e7d8" strokeWidth=".8" />
                    <path d="M7 26h50" stroke="#fff" opacity=".6" />
                    <path d="m28 35-6 5 6 5m8-10 6 5-6 5m-2-13-4 16" fill="none"
                        stroke="#e7fff9" strokeWidth="2" />
                </>;
            case 'resume':
                return <>
                    {gradient('#fff', '#e5eaf1')}
                    <path d="M12 9a5 5 0 0 1 5-5h22l13 13v38a5 5 0 0 1-5 5H17a5 5 0 0 1-5-5Z" fill={base} />
                    <path d="M39 4v10a4 4 0 0 0 4 4h9Z" fill="#c5cfdf" />
                    <path d="M20 18h12m-12 7h23m-23 6h19" stroke="#94a9bb" strokeWidth="2.5" />
                    <rect x="7" y="37" width="38" height="18" rx="4" fill="#ba5241" />
                    <text x="26" y="50.4" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff">PDF</text>
                </>;
            case 'contact':
                return <>
                    {gradient('#fffdf6', '#eadfc7')}
                    <rect x="8" y="7" width="48" height="51" rx="8" fill="#ab9578" />
                    <rect x="8" y="6" width="47" height="50" rx="7" fill={base} />
                    <path d="M14 7v48" stroke="#e0ccb3" strokeWidth="2" />
                    <path d="M51 12h6v10h-6" fill="#e36b50" />
                    <path d="M51 23h6v10h-6" fill="#faba49" />
                    <path d="M51 34h6v10h-6" fill="#4c9f90" />
                    <circle cx="32" cy="25" r="7.5" fill="#397f80" />
                    <path d="M19 44a13 10 0 0 1 26 0Z" fill="#397f80" />
                </>;
            case 'showcase':
                return <>
                    {gradient('#71bda9', '#1a4942')}
                    <rect x="5" y="9" width="54" height="46" rx="8" fill={base} stroke="#afe3e8" />
                    <path d="m32 16 14 8v16l-14 8-14-8V24Zm0 16 14-8m-28 0 14 8v16" stroke="#b8fff3" strokeWidth="2.2" fill="none" />
                    <path d="m32 16 14 8-14 8-14-8Z" fill="#d4fafa" opacity=".7" />
                </>;
            case 'about':
                return <>
                    {gradient('#fafaf8', '#d9e4ed')}
                    <rect x="10" y="5" width="44" height="54" rx="6" fill={base} />
                    <path stroke="#a5b7c5" strokeWidth="2" d="M18 32h28m-28 7h28m-28 7h16" />
                    <text x="17" y="25" fontFamily="Georgia, serif" fontWeight="bold" fontSize="19" fill="#365769">JN</text>
                </>;
            case 'research':
                return <>
                    {gradient('#f6c777', '#bf6b35')}
                    <rect x="10" y="6" width="45" height="53" rx="6" fill="#ab4f26" />
                    <rect x="13" y="8" width="41" height="49" rx="4" fill="#fff5e6" />
                    <rect x="10" y="5" width="45" height="49" rx="6" fill={base} />
                    <path d="M17 5v49" stroke="#9d4325" opacity=".4" strokeWidth="2" />
                    <rect x="23" y="14" width="26" height="14" fill="#fff4db" rx="2" />
                    <path d="M28 19h16m-16 4h10" stroke="#c1875e" strokeWidth="1.6" />
                    <path d="M39 50v11l3-3 3 3V50" fill="#537873" />
                </>;
            case 'photos':
                return <>
                    {gradient('#83cbf8', '#ffe4b7')}
                    <rect x="8" y="9" width="45" height="44" rx="4" fill="#cbdae1" transform="rotate(-14 30 31)" />
                    <g transform="rotate(7 33 33)">
                        <rect x="11" y="9" width="46" height="47" rx="4" fill="#fff" />
                        <rect x="15" y="13" width="38" height="35" rx="2" fill={base} />
                        <circle cx="43" cy="22" r="5" fill="#fff8d0" />
                        <path d="M15 38 28 23l21 25H15" fill="#42798a" />
                        <path d="m23 29 5-6 6 7-5-2-2 2Z" fill="#fff" />
                        <path d="M19 48 40 31l13 9v8" fill="#4d9c8a" />
                    </g>
                </>;
            case 'music':
                return <>
                    {gradient('#505766', '#171724')}
                    <circle cx="32" cy="32" r="28" fill={base} stroke="#818390" />
                    {[16, 20, 24].map(r => <circle key={r} cx="32" cy="32" r={r} fill="none" stroke="#d7d7eb" opacity=".22" />)}
                    <path d="M32 32 16 10Q23 5 31 5Zm0 0 17 21q-7 6-15 6Z" fill="#fff" opacity=".18" />
                    <circle cx="32" cy="32" r="12" fill="#efad5d" />
                    <circle cx="32" cy="32" r="3" fill="#333243" />
                </>;
            case 'games':
                return <>
                    {gradient('#fff', '#b6c6d5')}
                    <path d="M4 43C4 29 9 12 19 12c5 0 6 3 13 3s8-3 13-3c10 0 15 17 15 31 0 14-8 14-19-1H23C12 57 4 57 4 43Z" fill={base} />
                    <path d="M13 28h12m-6-6v12" stroke="#293349" strokeWidth="4.5" />
                    <circle cx="47" cy="23" r="3.4" fill="#e96565" />
                    <circle cx="41" cy="31" r="3.4" fill="#348c90" />
                    <circle cx="51" cy="31" r="3.4" fill="#5083c9" />
                </>;
            case 'computer':
                return <>
                    {gradient('#f8fbff', '#bcc8d5')}
                    <path d="m26 42-2 12h-5v2h26v-2h-5l-2-12Z" fill="#b2bfc9" />
                    <rect x="3" y="9" width="58" height="37" rx="4" fill={base} />
                    <rect x="5.5" y="11.5" width="53" height="30" rx="2" fill="#334058" />
                    <path d="M6 41V24q8-8 25 3t27-4v18Z" fill="#5fa6ab" />
                    <path d="M6 41V31q8 7 24 1t28 5v4Z" fill="#a7dfd9" />
                </>;
            case 'jerryordle':
                return <>
                    {gradient('#8eae6c', '#456751')}
                    <rect x="7" y="7" width="50" height="50" rx="10" fill={base} stroke="#b5e4a9" />
                    <path d="M26 19h17m-6 0v18a9 9 0 0 1-18 0" stroke="#fff" strokeWidth="5.5" fill="none" />
                </>;
            case 'credits':
                return <>
                    {gradient('#f9efc1', '#e7ae58')}
                    <path d="m19 33-8 24 11-4 5 7 6-22 6 22 5-7 10 4-8-24" fill="#c16a56" />
                    <circle cx="32" cy="25" r="21" fill={base} stroke="#ffe8ad" />
                    <circle cx="32" cy="25" r="16" stroke="#da9e42" fill="none" />
                    <path d="m32 13 3.5 7 8 1.5-5.8 5.7 1.3 8-7-3.7-7 3.7 1.3-8-5.8-5.7 8-1.5Z" fill="#bd7c32" />
                </>;
        }
    }

    return (
        <svg className="os-app-icon" viewBox="0 0 64 64" aria-hidden="true"
            strokeLinecap="round" strokeLinejoin="round">
            {artwork()}
        </svg>
    );
}
