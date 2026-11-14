import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import Dropdown, { type DropdownOption } from './Dropdown';

const PRIMITIVES = ['String', 'int', 'double', 'float', 'long', 'boolean', 'char', 'Date'];
const OTHER = '__outro__';
const NONE = '__nenhum__';

interface TypePickerProps {
    value: string;
    onChange: (v: string) => void;
    /** Nomes das classes do modelo (podem ser usados como tipo). */
    classNames: string[];
    placeholder: string;
    /** Oferece "void" (retorno de método). */
    allowVoid?: boolean;
    title?: string;
    className?: string;
}

/** Escolha do tipo em lista: tipos básicos, classes do modelo e "Outro…" (digitado). */
export default function TypePicker({ value, onChange, classNames, placeholder, allowVoid, title, className }: TypePickerProps) {
    const basics = allowVoid ? ['void', ...PRIMITIVES] : PRIMITIVES;
    const known = new Set([...basics, ...classNames]);
    const [typing, setTyping] = useState(false);
    const custom = !!value && !known.has(value);

    const options: DropdownOption[] = [
        { value: NONE, label: <span className="text-neutral-400">(sem tipo)</span> },
        ...basics.map(t => ({ value: t, label: <span className="font-mono">{t}</span>, group: 'Tipos básicos' })),
        ...Array.from(new Set(classNames.filter(Boolean))).map(t => ({ value: t, label: <span className="font-mono">{t}</span>, group: 'Classes do modelo' })),
        ...(custom ? [{ value, label: <span className="font-mono">{value}</span>, group: 'Digitado' }] : []),
        { value: OTHER, label: <span>Outro…</span>, group: 'Outro' },
    ];

    if (typing) {
        return (
            <input
                autoFocus
                defaultValue={custom ? value : ''}
                placeholder="digite o tipo"
                onBlur={(e) => { onChange(e.target.value.trim()); setTyping(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur(); }}
                className={`nodrag nopan min-w-0 bg-transparent outline-none font-mono text-[11px] text-neutral-700 dark:text-neutral-200 border-b border-blue-400 ${className ?? ''}`}
            />
        );
    }

    return (
        <Dropdown
            options={options}
            value={value || NONE}
            title={title}
            onSelect={(v) => {
                if (v === OTHER) setTyping(true);
                else onChange(v === NONE ? '' : v);
            }}
            triggerClassName={`flex min-w-0 items-center justify-between gap-0.5 border-b border-neutral-200 dark:border-neutral-600 hover:border-blue-400 font-mono text-[11px] ${value ? 'text-neutral-700 dark:text-neutral-200' : 'text-neutral-400'} ${className ?? ''}`}
            trigger={<><span className="truncate">{value || placeholder}</span><ChevronDown size={10} className="shrink-0 text-neutral-400" /></>}
        />
    );
}
