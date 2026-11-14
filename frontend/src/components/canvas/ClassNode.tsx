import { useEffect, useRef, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Trash2, Plus, X } from 'lucide-react';
import InlineText from './InlineText';
import Dropdown from './Dropdown';
import TypePicker from './TypePicker';
import type { ClassNodeData } from './adapter';
import type { CanvasActions } from './actions';
import { CLASS_TYPE_META, type ClassKind } from './types';
import {
    VISIBILITY_META, parseAttribute, composeAttribute, parseMethod, composeMethod,
    type Visibility, type AttributeParts, type MethodParts,
} from './members';

const TYPE_CYCLE: ClassKind[] = ['concrete', 'abstract', 'interface'];

const FIELD = 'nodrag nopan min-w-0 bg-transparent outline-none font-mono text-[11px] text-neutral-700 dark:text-neutral-200 border-b border-neutral-200 dark:border-neutral-600 focus:border-blue-400 placeholder:text-neutral-400';

/** Mantém as partes digitadas localmente (espaços no fim não somem) e só avisa o pai com o texto montado. */
function useParts<T>(value: string, parse: (s: string) => T, compose: (p: T) => string, onChange: (v: string) => void) {
    const [parts, setParts] = useState<T>(() => parse(value));
    useEffect(() => {
        // Texto mudou por fora (ex.: carregamento): relê. Se foi a própria digitação, já está igual.
        if (compose(parts) !== value) setParts(parse(value));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [value]);
    const update = (patch: Partial<T>) => {
        const next = { ...parts, ...patch };
        setParts(next);
        onChange(compose(next));
    };
    return [parts, update] as const;
}

const VIS_ORDER: Exclude<Visibility, ''>[] = ['-', '#', '+', '~'];

/** Visibilidade escolhida em uma lista (privado, protegido, público, pacote). */
function VisibilityButton({ vis, onChange }: { vis: Visibility; onChange: (v: Visibility) => void }) {
    const meta = vis ? VISIBILITY_META[vis] : null;
    return (
        <Dropdown
            value={vis}
            onSelect={(v) => onChange(v as Visibility)}
            title={meta ? `Visibilidade: ${meta.label} (${vis}). Clique para escolher outra.` : 'Escolha a visibilidade: privado, protegido, público ou pacote.'}
            menuWidth={150}
            options={VIS_ORDER.map(v => ({
                value: v,
                label: (
                    <>
                        <span className="w-4 text-center font-mono text-sm font-bold" style={{ color: VISIBILITY_META[v].color }}>{v}</span>
                        <span>{VISIBILITY_META[v].label}</span>
                    </>
                ),
            }))}
            triggerClassName={`shrink-0 w-5 h-5 rounded text-[12px] font-bold font-mono leading-none flex items-center justify-center border ${meta ? '' : 'border-dashed border-amber-400 text-amber-500'}`}
            triggerStyle={meta ? { color: meta.color, borderColor: meta.color } : undefined}
            trigger={vis || '?'}
        />
    );
}

function RemoveButton({ onRemove }: { onRemove: () => void }) {
    return (
        <button
            className="nodrag cursor-pointer shrink-0 opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-red-500 transition"
            onClick={onRemove}
            tabIndex={-1}
            title="Remover"
        >
            <X size={11} />
        </button>
    );
}

/** Atributo: [visibilidade] nome : Tipo */
function AttributeRow({ value, onChange, onRemove, autoFocus, classNames }: {
    classNames: string[]; value: string; onChange: (v: string) => void; onRemove: () => void; autoFocus?: boolean;
}) {
    const [p, update] = useParts<AttributeParts>(value, parseAttribute, composeAttribute, onChange);
    const ref = useRef<HTMLInputElement>(null);
    useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
    return (
        <div className="group flex items-center gap-1">
            <VisibilityButton vis={p.vis} onChange={(vis) => update({ vis })} />
            <input ref={ref} value={p.name} placeholder="nome" onChange={e => update({ name: e.target.value })} className={`${FIELD} flex-[3]`} />
            <span className="text-[11px] text-neutral-400">:</span>
            <TypePicker value={p.type} onChange={(type) => update({ type })} classNames={classNames} placeholder="Tipo" title="Escolha o tipo do atributo" className="flex-[2]" />
            <RemoveButton onRemove={onRemove} />
        </div>
    );
}

/** Método: [visibilidade] nome ( parâmetros ) : Retorno */
function MethodRow({ value, onChange, onRemove, autoFocus, classNames }: {
    classNames: string[]; value: string; onChange: (v: string) => void; onRemove: () => void; autoFocus?: boolean;
}) {
    const [p, update] = useParts<MethodParts>(value, parseMethod, composeMethod, onChange);
    const ref = useRef<HTMLInputElement>(null);
    useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
    return (
        <div className="group flex items-center gap-1">
            <VisibilityButton vis={p.vis} onChange={(vis) => update({ vis })} />
            <input ref={ref} value={p.name} placeholder="nome" onChange={e => update({ name: e.target.value })} className={`${FIELD} flex-[3]`} />
            <span className="text-[11px] text-neutral-400">(</span>
            <input value={p.params} placeholder="param:Tipo" onChange={e => update({ params: e.target.value })} className={`${FIELD} flex-[3]`} title="Parâmetros separados por vírgula, ex.: dias:int, taxa:double" />
            <span className="text-[11px] text-neutral-400">)</span>
            <span className="text-[11px] text-neutral-400">:</span>
            <TypePicker value={p.ret} onChange={(ret) => update({ ret })} classNames={classNames} placeholder="retorno" allowVoid title="Escolha o tipo de retorno" className="flex-[2]" />
            <RemoveButton onRemove={onRemove} />
        </div>
    );
}

export default function ClassNode({ id, data, selected }: NodeProps) {
    const { name, classType, attributes, methods, actions, classNames = [] } = data as ClassNodeData & { actions: CanvasActions; classNames?: string[] };
    const [justAddedAttr, setJustAddedAttr] = useState(false);
    const [justAddedMethod, setJustAddedMethod] = useState(false);
    const typeMeta = CLASS_TYPE_META[classType] || CLASS_TYPE_META.concrete;

    const cycleType = () => {
        const idx = TYPE_CYCLE.indexOf(classType);
        actions.setClassType(id, TYPE_CYCLE[(idx + 1) % TYPE_CYCLE.length]);
    };

    const handleStyle = { background: '#94a3b8', width: 8, height: 8 };

    return (
        <div
            className={`rounded-lg border bg-white dark:bg-neutral-800 shadow-sm text-left ${selected ? 'border-blue-500 ring-2 ring-blue-200 dark:ring-blue-900' : 'border-neutral-300 dark:border-neutral-600'}`}
        >
            <Handle type="source" position={Position.Top} id="t" style={handleStyle} />
            <Handle type="source" position={Position.Right} id="r" style={handleStyle} />
            <Handle type="source" position={Position.Bottom} id="b" style={handleStyle} />
            <Handle type="source" position={Position.Left} id="l" style={handleStyle} />

            <div className="flex items-center gap-1.5 px-2 py-1.5 border-b border-neutral-200 dark:border-neutral-700">
                <button
                    className="nodrag text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full border shrink-0"
                    style={{ color: typeMeta.color, borderColor: typeMeta.color }}
                    onClick={(e) => { e.stopPropagation(); cycleType(); }}
                    title="Clique para trocar o tipo (concreta/abstrata/interface)"
                >
                    {typeMeta.label}
                </button>
                <InlineText
                    value={name}
                    onCommit={(v) => actions.renameNode(id, v)}
                    className="flex-1 font-semibold text-xs text-neutral-900 dark:text-neutral-100 truncate"
                    inputClassName="flex-1 font-semibold text-xs text-neutral-900 dark:text-neutral-100"
                />
                <button
                    className="nodrag text-neutral-400 hover:text-red-500 transition shrink-0"
                    onClick={(e) => { e.stopPropagation(); actions.deleteNode(id); }}
                    title="Excluir classe"
                >
                    <Trash2 size={12} />
                </button>
            </div>

            <div className="px-2 py-1.5 border-b border-neutral-100 dark:border-neutral-700 space-y-0.5">
                {attributes.map((attr, i) => (
                    <AttributeRow
                        key={i}
                        classNames={classNames}
                        value={attr}
                        autoFocus={justAddedAttr && i === attributes.length - 1}
                        onChange={(v) => {
                            const next = [...attributes];
                            next[i] = v;
                            actions.setAttributes(id, next);
                        }}
                        onRemove={() => actions.setAttributes(id, attributes.filter((_, idx) => idx !== i))}
                    />
                ))}
                <button
                    className="nodrag flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400 hover:underline"
                    onClick={(e) => {
                        e.stopPropagation();
                        setJustAddedAttr(true);
                        actions.setAttributes(id, [...attributes, '']);
                    }}
                >
                    <Plus size={10} /> atributo
                </button>
            </div>

            <div className="px-2 py-1.5 space-y-0.5">
                {methods.map((method, i) => (
                    <MethodRow
                        key={i}
                        classNames={classNames}
                        value={method}
                        autoFocus={justAddedMethod && i === methods.length - 1}
                        onChange={(v) => {
                            const next = [...methods];
                            next[i] = v;
                            actions.setMethods(id, next);
                        }}
                        onRemove={() => actions.setMethods(id, methods.filter((_, idx) => idx !== i))}
                    />
                ))}
                <button
                    className="nodrag flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400 hover:underline"
                    onClick={(e) => {
                        e.stopPropagation();
                        setJustAddedMethod(true);
                        actions.setMethods(id, [...methods, '']);
                    }}
                >
                    <Plus size={10} /> método
                </button>
            </div>
        </div>
    );
}
