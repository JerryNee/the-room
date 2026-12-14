import { useEffect, useRef, useState } from 'react';
import type { IconName } from '../../assets/icons';

interface Frame {
    width: number;
    height: number;
    top: number;
    left: number;
}

export interface WindowProps extends Frame {
    children?: React.ReactNode;
    closeWindow: () => void;
    minimizeWindow: () => void;
    onInteract: () => void;
    windowTitle?: string;
    bottomLeftText?: string;
    windowBarIcon?: IconName;
    onWidthChange?: (width: number) => void;
    onHeightChange?: (height: number) => void;
}

interface Gesture {
    pointerId: number;
    resize: boolean;
    x: number;
    y: number;
    frame: Frame;
    toolbar: number;
    minimumWidth: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function Window(props: WindowProps) {
    const { windowTitle, onInteract, onWidthChange, onHeightChange } = props;
    const [frame, setFrame] = useState<Frame | null>(null);
    const [maximized, setMaximized] = useState(false);
    const gesture = useRef<Gesture | null>(null);
    const windowRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const { width, height, top, left } = frame ?? props;
    const maximize = () => setMaximized(current => !current);

    const begin = (event: React.PointerEvent<HTMLDivElement>, resize: boolean) => {
        if (!event.isPrimary || event.button !== 0 || maximized || !windowRef.current) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        gesture.current = {
            pointerId: event.pointerId,
            resize,
            x: event.clientX,
            y: event.clientY,
            frame: windowRef.current.getBoundingClientRect(),
            toolbar: document.querySelector('.os-toolbar')?.getBoundingClientRect().height ?? 0,
            minimumWidth: Math.min(680, props.width),
        };
    };

    const move = (event: React.PointerEvent) => {
        if (gesture.current?.pointerId !== event.pointerId) return;
        const { frame, x, y, resize, toolbar, minimumWidth } = gesture.current;
        const { width, height, top, left } = frame;
        const dx = event.clientX - x;
        const dy = event.clientY - y;
        setFrame(resize ? {
            top, left,
            width: clamp(width + dx, minimumWidth, window.innerWidth - left),
            height: clamp(height + dy, 260, window.innerHeight - top),
        } : {
            width, height,
            left: clamp(left + dx, 0, window.innerWidth - width),
            top: clamp(top + dy, toolbar, window.innerHeight - height),
        });
    };

    useEffect(() => {
        const content = contentRef.current;
        if (!content || (!onWidthChange && !onHeightChange)) return;
        const observer = new ResizeObserver(() => {
            onWidthChange?.(content.clientWidth);
            onHeightChange?.(content.clientHeight);
        });
        observer.observe(content);
        return () => observer.disconnect();
    }, [onWidthChange, onHeightChange]);

    return (
        <div
            ref={windowRef}
            className={`os-window${maximized ? ' is-maximized' : ''}${frame ? ' is-placed' : ''}`}
            role="dialog"
            aria-label={windowTitle || 'Application window'}
            onPointerDownCapture={onInteract}
            onPointerMove={move}
            onLostPointerCapture={event => {
                if (gesture.current?.pointerId === event.pointerId) gesture.current = null;
            }}
            onFocusCapture={onInteract}
            style={{
                '--window-width': `${width}px`,
                '--window-height': `${height}px`,
                '--window-left': `${left}px`,
                '--window-top': `${top}px`,
            } as React.CSSProperties}
        >
            <div className="os-window-titlebar">
                <div className="os-window-controls">
                    <button
                        type="button"
                        className="os-window-control os-window-control-close"
                        aria-label="Close window"
                        onClick={props.closeWindow}
                    >
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8" /></svg>
                    </button>
                    <button
                        type="button"
                        className="os-window-control os-window-control-minimize"
                        aria-label="Minimize window"
                        onClick={props.minimizeWindow}
                    >
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10" /></svg>
                    </button>
                    <button
                        type="button"
                        className="os-window-control os-window-control-maximize"
                        aria-label={maximized ? 'Restore window' : 'Maximize window'}
                        onClick={maximize}
                    >
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d={maximized ? 'M3 7h4V3m6 6H9v4' : 'M3 7V3h4m6 6v4H9'} />
                        </svg>
                    </button>
                </div>
                <div
                    className="os-window-drag-handle"
                    onPointerDown={event => begin(event, false)}
                    onDoubleClick={maximize}
                >
                    <p className="showcase-header">{windowTitle}</p>
                </div>
            </div>
            <div className="os-window-content" ref={contentRef}>
                {props.children}
            </div>
            {!maximized && (
                <div className="os-window-resize-handle" onPointerDown={event => begin(event, true)} />
            )}
        </div>
    );
}

export default Window;
