import { useState, useEffect, useRef } from 'react';

interface InlineTextProps {
    value: string;
    onCommit: (value: string) => void;
    className?: string;
    inputClassName?: string;
    placeholder?: string;
}

/** Texto clicável que vira um input inline ao ser clicado — sem modal, sem formulário. */
export default function InlineText({ value, onCommit, className, inputClassName, placeholder }: InlineTextProps) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(value);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => setDraft(value), [value]);

    useEffect(() => {
        if (editing) {
            inputRef.current?.focus();
            inputRef.current?.select();
        }
    }, [editing]);

    const commit = () => {
        setEditing(false);
        const trimmed = draft.trim();
        if (trimmed && trimmed !== value) onCommit(trimmed);
        else setDraft(value);
    };

    if (editing) {
        return (
            <input
                ref={inputRef}
                className={`nodrag nopan bg-transparent outline-none border-b border-blue-400 ${inputClassName || ''}`}
                value={draft}
                placeholder={placeholder}
                onChange={e => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={e => {
                    if (e.key === 'Enter') { e.preventDefault(); commit(); }
                    if (e.key === 'Escape') { setDraft(value); setEditing(false); }
                }}
            />
        );
    }

    return (
        <span
            className={`nodrag cursor-text ${className || ''}`}
            onClick={(e) => { e.stopPropagation(); setEditing(true); }}
            title="Clique para editar"
        >
            {value || placeholder}
        </span>
    );
}
