import { useEffect, useRef, useState } from 'react';
import { Handle, Position, NodeResizeControl, ResizeControlVariant, type NodeProps } from '@xyflow/react';
import { Trash2, Plus, Minus, X, Tag, Zap, GitBranch, CornerDownRight, ChevronDown, CircleDot } from 'lucide-react';
import InlineText from './InlineText';
import Dropdown from './Dropdown';
import TypePicker from './TypePicker';
import type { ClassNodeData } from './adapter';
import type { CanvasActions } from './actions';
import { CLASS_TYPE_META, type ClassKind } from './types';
import { NODE_ICON } from './nodeIcons';
import SetFormula from './SetFormula';
import { attributeNames, methodNames, setName, setOf } from './formalism';
import {
    VISIBILITY_META, parseAttribute, composeAttribute, parseMethod, composeMethod, splitParams, composeParams,
    type Visibility, type AttributeParts, type MethodParts, type Param,
} from './members';

const TYPE_CYCLE: ClassKind[] = ['concrete', 'abstract', 'interface'];

const FIELD = 'nodrag nopan min-w-0 bg-transparent outline-none font-mono text-[12px] py-0.5 text-neutral-700 dark:text-neutral-200 border-b border-neutral-200 dark:border-neutral-600 focus:border-blue-400 placeholder:text-neutral-400';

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
        <div className="group flex items-center gap-1.5">
            <VisibilityButton vis={p.vis} onChange={(vis) => update({ vis })} />
            <input ref={ref} value={p.name} placeholder="nome" onChange={e => update({ name: e.target.value })} className={`${FIELD} flex-[3]`} />
            <span className="text-[11px] text-neutral-400">:</span>
            <TypePicker value={p.type} onChange={(type) => update({ type })} classNames={classNames} placeholder="Tipo" title="Escolha o tipo do atributo" className="flex-[2]" />
            <RemoveButton onRemove={onRemove} />
        </div>
    );
}

interface MethodState { vis: Visibility; name: string; plist: Param[]; ret: string }
const parseMethodState = (text: string): MethodState => {
    const m: MethodParts = parseMethod(text);
    return { vis: m.vis, name: m.name, plist: splitParams(m.params), ret: m.ret };
};
const composeMethodState = (s: MethodState) => composeMethod({ vis: s.vis, name: s.name, params: composeParams(s.plist), ret: s.ret });

/** Método: [visibilidade] nome ( ... ) : Retorno, com quantos parâmetros (nome : Tipo) forem preciso, um por linha. */
function MethodRow({ value, onChange, onRemove, autoFocus, classNames }: {
    classNames: string[]; value: string; onChange: (v: string) => void; onRemove: () => void; autoFocus?: boolean;
}) {
    const [p, update] = useParts<MethodState>(value, parseMethodState, composeMethodState, onChange);
    const ref = useRef<HTMLInputElement>(null);
    useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
    const setParam = (i: number, patch: Partial<Param>) => update({ plist: p.plist.map((x, idx) => idx === i ? { ...x, ...patch } : x) });
    return (
        <div className="group space-y-1">
            <div className="flex items-center gap-1.5">
                <VisibilityButton vis={p.vis} onChange={(vis) => update({ vis })} />
                <input ref={ref} value={p.name} placeholder="nome do método" onChange={e => update({ name: e.target.value })} className={`${FIELD} flex-[3]`} />
                <span className="text-[11px] text-neutral-400">( )</span>
                <span className="text-[11px] text-neutral-400">:</span>
                <TypePicker value={p.ret} onChange={(ret) => update({ ret })} classNames={classNames} placeholder="retorno" allowVoid title="Escolha o tipo de retorno" className="flex-[2]" />
                <RemoveButton onRemove={onRemove} />
            </div>
            {p.plist.map((param, i) => (
                <div key={i} className="group/param flex items-center gap-1.5 pl-6">
                    <CornerDownRight size={10} className="shrink-0 text-neutral-400" />
                    <input
                        value={param.name}
                        placeholder="parâmetro"
                        onChange={e => setParam(i, { name: e.target.value })}
                        className={`${FIELD} flex-[3]`}
                    />
                    <span className="text-[11px] text-neutral-400">:</span>
                    <TypePicker value={param.type} onChange={(type) => setParam(i, { type })} classNames={classNames} placeholder="Tipo" title="Escolha o tipo do parâmetro" className="flex-[2]" />
                    <button
                        type="button"
                        tabIndex={-1}
                        title="Remover parâmetro"
                        className="nodrag cursor-pointer shrink-0 opacity-0 group-hover/param:opacity-100 text-neutral-400 hover:text-red-500 transition"
                        onClick={() => update({ plist: p.plist.filter((_, idx) => idx !== i) })}
                    >
                        <X size={11} />
                    </button>
                </div>
            ))}
            <button
                type="button"
                className="nodrag cursor-pointer ml-6 pt-0.5 flex items-center gap-1 text-[10px] text-violet-600 dark:text-violet-400 hover:underline"
                onClick={(e) => { e.stopPropagation(); update({ plist: [...p.plist, { name: '', type: '' }] }); }}
            >
                <Plus size={9} /> parâmetro
            </button>
        </div>
    );
}

interface ClassExtra {
    actions: CanvasActions;
    classNames?: string[];
    superclass?: { id: string; name: string } | null;
    superOptions?: { id: string; name: string }[];
    inherited?: { from: string; attributes: string[]; methods: string[] }[];
    /** Nomes das superclasses, da mais próxima à mais distante (herança é transitiva). */
    ancestors?: string[];
    /** Mostrar a notação de conjuntos (Poornima e Suma) junto do diagrama. */
    showSets?: boolean;
}

const MAX_DOTS = 10;

/** Nível dinâmico: quantos objetos desta classe existem. Cada bolinha é um objeto (C = {o1, o2, ...}). */
function ObjectsRow({ count, showSets, className, onChange }: { count?: number; showSets: boolean; className: string; onChange: (n: number | null) => void }) {
    const n = count ?? 0;
    const objs = Array.from({ length: n }, (_, i) => `o${i + 1}`);
    const formula = n > MAX_DOTS ? `${className} = {o1, o2, …, o${n}}` : `${className} = ${setOf(objs)}`;
    return (
        <div className="px-3 py-2.5 rounded-b-lg border-t border-neutral-100 dark:border-neutral-700 bg-amber-50/50 dark:bg-amber-950/10">
            <div className="flex items-center gap-1.5">
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400" title="Nível dinâmico: quantos objetos (instâncias) desta classe existem na situação do enunciado">
                    <CircleDot size={10} /> Objetos
                </span>
                <div className="ml-auto flex items-center gap-0.5">
                    <button
                        className="nodrag cursor-pointer flex h-4 w-4 items-center justify-center rounded border border-neutral-300 dark:border-neutral-600 text-neutral-500 hover:text-amber-600 disabled:opacity-40"
                        title="Um objeto a menos"
                        disabled={n === 0}
                        onClick={(e) => { e.stopPropagation(); onChange(Math.max(0, n - 1)); }}
                    >
                        <Minus size={9} />
                    </button>
                    <input
                        type="number"
                        min={0}
                        value={count ?? ''}
                        placeholder="?"
                        title="Quantos objetos desta classe existem no enunciado?"
                        onChange={(e) => onChange(e.target.value === '' ? null : Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="nodrag nopan w-8 bg-transparent text-center font-mono text-[11px] text-neutral-700 dark:text-neutral-200 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                        className="nodrag cursor-pointer flex h-4 w-4 items-center justify-center rounded border border-neutral-300 dark:border-neutral-600 text-neutral-500 hover:text-amber-600"
                        title="Um objeto a mais"
                        onClick={(e) => { e.stopPropagation(); onChange(n + 1); }}
                    >
                        <Plus size={9} />
                    </button>
                </div>
            </div>
            {n > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1" aria-hidden>
                    {objs.slice(0, MAX_DOTS).map(o => (
                        <span key={o} title={`objeto ${o}`} className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-200/70 dark:bg-amber-800/50 px-1 font-mono text-[8px] text-amber-800 dark:text-amber-200">{o}</span>
                    ))}
                    {n > MAX_DOTS && <span className="font-mono text-[9px] text-amber-700 dark:text-amber-300">+{n - MAX_DOTS}</span>}
                </div>
            )}
            {showSets && count !== undefined && (
                <SetFormula
                    formula={formula}
                    explain="No nível dinâmico, a classe é o conjunto dos seus objetos: cada objeto criado é um elemento dela. ∅ quer dizer que nenhum objeto existe (normal em classe abstrata)."
                    className="mt-1.5"
                />
            )}
        </div>
    );
}

/** Linha somente leitura de um membro herdado. */
function InheritedRow({ text }: { text: string }) {
    return <div className="truncate font-mono text-[11px] italic text-neutral-500 dark:text-neutral-400" title={text}>{text}</div>;
}

export default function ClassNode({ id, data, selected }: NodeProps) {
    const { name, classType, attributes, methods, objects, actions, classNames = [], superclass = null, superOptions = [], inherited = [], ancestors = [], showSets = false } =
        data as ClassNodeData & ClassExtra;
    const cName = setName(name);
    const dSet = setOf(attributeNames(attributes));
    const fSet = setOf(methodNames(methods));
    const [justAddedAttr, setJustAddedAttr] = useState(false);
    const [justAddedMethod, setJustAddedMethod] = useState(false);
    const typeMeta = CLASS_TYPE_META[classType] || CLASS_TYPE_META.concrete;
    const ClassIcon = NODE_ICON.class.icon;

    const cycleType = () => {
        const idx = TYPE_CYCLE.indexOf(classType);
        actions.setClassType(id, TYPE_CYCLE[(idx + 1) % TYPE_CYCLE.length]);
    };

    const handleStyle = { background: '#94a3b8', width: 8, height: 8 };
    const inheritedAttrs = inherited.filter(g => g.attributes.length);
    const inheritedMethods = inherited.filter(g => g.methods.length);

    return (
        <div
            className={`rounded-lg border bg-white dark:bg-neutral-800 shadow-sm text-left ${selected ? 'border-blue-500 ring-2 ring-blue-200 dark:ring-blue-900' : 'border-neutral-300 dark:border-neutral-600'}`}
        >
            {/* arrastar a borda direita ou esquerda muda a largura da classe */}
            <NodeResizeControl position="right" resizeDirection="horizontal" variant={ResizeControlVariant.Line} minWidth={280} style={{ borderColor: 'transparent', width: 8 }} className="!cursor-ew-resize" />
            <NodeResizeControl position="left" resizeDirection="horizontal" variant={ResizeControlVariant.Line} minWidth={280} style={{ borderColor: 'transparent', width: 8 }} className="!cursor-ew-resize" />

            <Handle type="source" position={Position.Top} id="t" style={handleStyle} />
            <Handle type="source" position={Position.Right} id="r" style={handleStyle} />
            <Handle type="source" position={Position.Bottom} id="b" style={handleStyle} />
            <Handle type="source" position={Position.Left} id="l" style={handleStyle} />

            <div className="flex items-center gap-2 px-3 py-2 border-b border-neutral-200 dark:border-neutral-700">
                <ClassIcon size={14} className="shrink-0" color={NODE_ICON.class.color} />
                <button
                    className="nodrag cursor-pointer text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full border shrink-0"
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
                    className="nodrag cursor-pointer text-neutral-400 hover:text-blue-500 transition shrink-0"
                    onClick={(e) => { e.stopPropagation(); actions.addSubclass(id); }}
                    title="Criar uma subclasse desta classe (ela herda os atributos e métodos)"
                >
                    <GitBranch size={12} />
                </button>
                <button
                    className="nodrag cursor-pointer text-neutral-400 hover:text-red-500 transition shrink-0"
                    onClick={(e) => { e.stopPropagation(); actions.deleteNode(id); }}
                    title="Excluir classe"
                >
                    <Trash2 size={12} />
                </button>
            </div>

            {showSets && (
                <div className="flex items-center gap-3 px-3 py-1 border-b border-neutral-100 dark:border-neutral-700">
                    <SetFormula
                        formula={`${cName} = {D, F}`}
                        explain="Toda classe é um par de conjuntos: D, os dados que ela guarda (atributos), e F, as funções que ela sabe fazer (métodos)."
                        className="shrink-0 !text-violet-700/80 dark:!text-violet-300/80"
                    />
                    {ancestors.length > 0 && (
                        <SetFormula
                            formula={[cName, ...ancestors.map(setName)].join(' ⊂ ')}
                            explain={`Herança vista como conjuntos: todo ${name} é também um ${ancestors[0]}, então o grupo de todos os objetos ${name} cabe dentro do grupo ${ancestors[0]}. O símbolo ⊂ quer dizer "está contido em".${ancestors.length > 1 ? ' Herança é transitiva: vale também para as superclasses mais acima.' : ''}`}
                            className="!text-blue-700/80 dark:!text-blue-300/80"
                        />
                    )}
                </div>
            )}

            {/* Superclasse: deixa claro de quem esta classe herda */}
            <div className="flex items-center gap-2 px-3 py-1.5 border-b border-neutral-100 dark:border-neutral-700 bg-blue-50/60 dark:bg-blue-950/20 text-[10px]">
                <span className="font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">Estende</span>
                <Dropdown
                    value={superclass?.id ?? ''}
                    onSelect={(v) => actions.setSuperclass(id, v || null)}
                    title="Escolha a superclasse (de quem esta classe herda)"
                    menuWidth={200}
                    options={[
                        { value: '', label: <span className="text-neutral-400">(nenhuma superclasse)</span> },
                        ...superOptions.map(o => ({ value: o.id, label: <span className="font-mono">{o.name}</span>, group: 'Classes' })),
                    ]}
                    triggerClassName={`flex min-w-0 flex-1 items-center justify-between gap-1 rounded border border-dashed px-1.5 py-0.5 font-mono text-[11px] ${superclass ? 'border-blue-400 text-blue-700 dark:text-blue-300' : 'border-neutral-300 dark:border-neutral-600 text-neutral-400'}`}
                    trigger={<><span className="truncate">{superclass ? superclass.name : 'nenhuma'}</span><ChevronDown size={10} className="shrink-0" /></>}
                />
            </div>

            {/* Atributos */}
            <div className="px-3 py-2.5 border-b border-neutral-100 dark:border-neutral-700 bg-sky-50/60 dark:bg-sky-950/20 space-y-1.5">
                <div className="mb-2 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                    <Tag size={10} className="shrink-0" /> <span className="shrink-0">Atributos{showSets ? ' (D)' : ''}</span>
                    {showSets && <SetFormula formula={`D = ${dSet}`} explain="D é o conjunto dos dados da classe: os nomes dos atributos que ela mesma declara. ∅ quer dizer conjunto vazio." className="ml-auto pl-2 normal-case tracking-normal font-normal !text-sky-700/80 dark:!text-sky-300/80" />}
                </div>
                {inheritedAttrs.map(g => (
                    <div key={g.from} className="space-y-0.5 pb-1.5">
                        <div className="text-[9px] uppercase tracking-wide text-neutral-400">herdados de {g.from}</div>
                        {g.attributes.map((a, i) => <InheritedRow key={i} text={a} />)}
                    </div>
                ))}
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
                    className="nodrag cursor-pointer pt-0.5 flex items-center gap-1 text-[10px] text-sky-600 dark:text-sky-400 hover:underline"
                    onClick={(e) => {
                        e.stopPropagation();
                        setJustAddedAttr(true);
                        actions.setAttributes(id, [...attributes, '']);
                    }}
                >
                    <Plus size={10} /> atributo
                </button>
            </div>

            {/* Métodos */}
            <div className="px-3 py-2.5 bg-violet-50/60 dark:bg-violet-950/20 space-y-2.5">
                <div className="mb-2 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-violet-600 dark:text-violet-400">
                    <Zap size={10} className="shrink-0" /> <span className="shrink-0">Métodos{showSets ? ' (F)' : ''}</span>
                    {showSets && <SetFormula formula={`F = ${fSet}`} explain="F é o conjunto das funções da classe: os métodos que ela mesma declara. ∅ quer dizer conjunto vazio." className="ml-auto pl-2 normal-case tracking-normal font-normal !text-violet-700/80 dark:!text-violet-300/80" />}
                </div>
                {inheritedMethods.map(g => (
                    <div key={g.from} className="space-y-0.5 pb-1.5">
                        <div className="text-[9px] uppercase tracking-wide text-neutral-400">herdados de {g.from}</div>
                        {g.methods.map((m, i) => <InheritedRow key={i} text={m} />)}
                    </div>
                ))}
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
                    className="nodrag cursor-pointer pt-0.5 flex items-center gap-1 text-[10px] text-violet-600 dark:text-violet-400 hover:underline"
                    onClick={(e) => {
                        e.stopPropagation();
                        setJustAddedMethod(true);
                        actions.setMethods(id, [...methods, '']);
                    }}
                >
                    <Plus size={10} /> método
                </button>
            </div>

            <ObjectsRow count={objects} showSets={showSets} className={cName} onChange={(n) => actions.setObjects(id, n)} />
        </div>
    );
}
