import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link2, Search, X } from 'lucide-react';
import RelationGlyph from './RelationGlyph';
import { CLASS_TYPE_META, RELATION_META, type ClassKind, type RelationKind } from './types';

export interface RelationTarget { id: string; name: string; pkg: string; type: ClassKind }

/**
 * Como a relação é lida a partir DESTA classe. "whole" é a agregação ao contrário (esta classe é o todo),
 * para o estudante não precisar ir até a outra classe.
 */
type Choice = { key: string; kind: RelationKind; reverse: boolean; verb: string };
const CHOICES: Choice[] = [
    { key: 'inheritance', kind: 'inheritance', reverse: false, verb: 'herda de' },
    { key: 'realization', kind: 'realization', reverse: false, verb: 'implementa' },
    { key: 'association', kind: 'association', reverse: false, verb: 'associa-se a' },
    { key: 'aggregation', kind: 'aggregation', reverse: false, verb: 'é parte de' },
    { key: 'whole', kind: 'aggregation', reverse: true, verb: 'tem como parte' },
];

interface Props {
    className: string;
    classType: ClassKind;
    targets: RelationTarget[];
    /** Devolve false quando a relação foi recusada (o motivo aparece no aviso do canvas). */
    onCreate: (targetId: string, kind: RelationKind, reverse: boolean) => boolean;
}

/** Botão no cabeçalho da classe: cria uma relação escolhendo o tipo e a classe alvo numa lista, sem arrastar a seta. */
export default function RelationCreator({ className, classType, targets, onCreate }: Props) {
    const [open, setOpen] = useState(false);
    const [choice, setChoice] = useState<Choice>(classType === 'interface' ? CHOICES[0] : CHOICES[2]);
    const [query, setQuery] = useState('');
    const [pos, setPos] = useState({ left: 0, top: 0 });
    const btnRef = useRef<HTMLButtonElement>(null);
    const boxRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        if (!open || !btnRef.current) return;
        const r = btnRef.current.getBoundingClientRect();
        const w = 300;
        const h = boxRef.current?.offsetHeight || 420;
        setPos({
            left: Math.max(8, Math.min(r.left - w / 2, window.innerWidth - w - 8)),
            top: r.bottom + 6 + h > window.innerHeight ? Math.max(8, r.top - 6 - h) : r.bottom + 6,
        });
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: MouseEvent) => {
            if (!boxRef.current?.contains(e.target as Node) && !btnRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('mousedown', onDown);
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
    }, [open]);

    // Só oferece alvos que fazem sentido para o tipo escolhido.
    const fits = (t: RelationTarget) => {
        if (choice.kind === 'realization') return t.type === 'interface';
        if (choice.kind === 'inheritance') return (t.type === 'interface') === (classType === 'interface');
        return true;
    };
    const q = query.trim().toLowerCase();
    const list = targets.filter(t => fits(t) && (!q || t.name.toLowerCase().includes(q) || t.pkg.toLowerCase().includes(q)));
    const byPkg = new Map<string, RelationTarget[]>();
    list.forEach(t => byPkg.set(t.pkg, [...(byPkg.get(t.pkg) || []), t]));
    const choices = CHOICES.filter(c => !(classType === 'interface' && (c.kind === 'realization')));

    const pick = (t: RelationTarget) => {
        if (onCreate(t.id, choice.kind, choice.reverse)) { setOpen(false); setQuery(''); }
    };

    return (
        <>
            <button
                ref={btnRef}
                className="nodrag cursor-pointer text-neutral-400 hover:text-emerald-500 transition shrink-0"
                onClick={(e) => { e.stopPropagation(); setOpen(o => !o); }}
                title="Criar uma relação com outra classe escolhendo numa lista (sem arrastar a seta)"
            >
                <Link2 size={12} />
            </button>
            {open && createPortal(
                <div
                    ref={boxRef}
                    style={{ left: pos.left, top: pos.top, width: 300 }}
                    className="fixed z-[1000] rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 p-2 shadow-2xl space-y-2"
                    onPointerDown={e => e.stopPropagation()}
                >
                    <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">Nova relação de <span className="font-mono">{className}</span></span>
                        <button className="cursor-pointer text-neutral-400 hover:text-red-500" onClick={() => setOpen(false)} title="Fechar"><X size={12} /></button>
                    </div>
                    <div className="space-y-0.5">
                        {choices.map(c => (
                            <button
                                key={c.key}
                                onClick={() => setChoice(c)}
                                className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-neutral-100 dark:hover:bg-neutral-700 ${choice.key === c.key ? 'bg-neutral-100 ring-1 ring-inset dark:bg-neutral-700/60' : ''}`}
                                style={choice.key === c.key ? { ['--tw-ring-color' as string]: RELATION_META[c.kind].color } : undefined}
                                title={RELATION_META[c.kind].description}
                            >
                                <RelationGlyph type={c.kind} width={30} />
                                <span className="text-xs">
                                    <span className="font-mono text-neutral-500">{className}</span>{' '}
                                    <b style={{ color: RELATION_META[c.kind].color }}>{c.verb}</b>{' '}
                                    <span className="text-neutral-400">…</span>
                                </span>
                            </button>
                        ))}
                    </div>
                    <div className="flex items-center gap-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 px-2 py-1">
                        <Search size={12} className="text-neutral-400" />
                        <input
                            autoFocus
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder="Buscar classe ou pacote"
                            className="flex-1 bg-transparent text-xs outline-none text-neutral-800 dark:text-neutral-100"
                        />
                    </div>
                    <div className="max-h-56 overflow-y-auto">
                        {list.length === 0 && (
                            <div className="px-1.5 py-3 text-center text-[11px] text-neutral-400">
                                {choice.kind === 'realization' ? 'Não há interface no modelo. Crie uma classe e troque o tipo para Interface.' : 'Nenhuma classe encontrada.'}
                            </div>
                        )}
                        {[...byPkg.entries()].map(([pkg, items]) => (
                            <div key={pkg}>
                                <div className="px-1.5 pt-1.5 text-[9px] font-semibold uppercase tracking-wide text-neutral-400">{pkg}</div>
                                {items.map(t => (
                                    <button
                                        key={t.id}
                                        onClick={() => pick(t)}
                                        className="flex w-full cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-left text-xs hover:bg-neutral-100 dark:hover:bg-neutral-700"
                                    >
                                        <span className="font-mono text-neutral-800 dark:text-neutral-100">{t.name}</span>
                                        <span className="ml-auto text-[9px] uppercase" style={{ color: CLASS_TYPE_META[t.type].color }}>{CLASS_TYPE_META[t.type].label}</span>
                                    </button>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
