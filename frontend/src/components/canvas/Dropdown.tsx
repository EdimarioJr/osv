import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export interface DropdownOption {
    value: string;
    label: ReactNode;
    /** Título do grupo, mostrado acima da primeira opção dele. */
    group?: string;
}

interface DropdownProps {
    options: DropdownOption[];
    value: string;
    onSelect: (value: string) => void;
    /** Conteúdo do botão que abre a lista. */
    trigger: ReactNode;
    triggerClassName?: string;
    triggerStyle?: React.CSSProperties;
    title?: string;
    menuWidth?: number;
}

/**
 * Lista de opções que abre sobre o canvas (portal no body, então não é cortada por pacote/módulo
 * nem afetada pelo zoom). Fecha ao escolher, clicar fora, apertar Esc ou rolar a tela.
 */
export default function Dropdown({ options, value, onSelect, trigger, triggerClassName, triggerStyle, title, menuWidth = 176 }: DropdownProps) {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState({ left: 0, top: 0 });
    const btnRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        if (!open || !btnRef.current) return;
        const r = btnRef.current.getBoundingClientRect();
        const menuH = menuRef.current?.offsetHeight || 256;
        const top = r.bottom + 4 + menuH > window.innerHeight ? Math.max(8, r.top - 4 - menuH) : r.bottom + 4;
        setPos({ left: Math.max(8, Math.min(r.left, window.innerWidth - menuWidth - 8)), top });
    }, [open, menuWidth]);

    useEffect(() => {
        if (!open) return;
        const close = () => setOpen(false);
        const onDown = (e: MouseEvent) => {
            const t = e.target as Node;
            if (!menuRef.current?.contains(t) && !btnRef.current?.contains(t)) close();
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        window.addEventListener('wheel', close, { passive: true });
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('mousedown', onDown);
            document.removeEventListener('keydown', onKey);
            window.removeEventListener('wheel', close);
            window.removeEventListener('resize', close);
        };
    }, [open]);

    let lastGroup: string | undefined;
    return (
        <>
            <button
                ref={btnRef}
                type="button"
                title={title}
                aria-haspopup="listbox"
                aria-expanded={open}
                className={`nodrag cursor-pointer ${triggerClassName ?? ''}`}
                style={triggerStyle}
                onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }}
            >
                {trigger}
            </button>
            {open && createPortal(
                <div
                    ref={menuRef}
                    role="listbox"
                    style={{ position: 'fixed', left: pos.left, top: pos.top, width: menuWidth, zIndex: 1000 }}
                    className="max-h-64 overflow-y-auto rounded-lg border border-neutral-200 dark:border-neutral-600 bg-white dark:bg-neutral-800 py-1 text-xs shadow-xl"
                >
                    {options.map(o => {
                        const header = o.group && o.group !== lastGroup ? o.group : null;
                        lastGroup = o.group;
                        return (
                            <div key={o.value}>
                                {header && <div className="px-3 pt-1.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">{header}</div>}
                                <button
                                    type="button"
                                    role="option"
                                    aria-selected={o.value === value}
                                    onClick={() => { onSelect(o.value); setOpen(false); }}
                                    className={`flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left text-neutral-800 dark:text-neutral-100 hover:bg-blue-50 dark:hover:bg-neutral-700 ${o.value === value ? 'bg-neutral-100 dark:bg-neutral-700/60 font-semibold' : ''}`}
                                >
                                    {o.label}
                                </button>
                            </div>
                        );
                    })}
                </div>,
                document.body,
            )}
        </>
    );
}
