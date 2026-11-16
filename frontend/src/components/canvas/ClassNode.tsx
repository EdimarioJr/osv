import { useEffect, useRef, useState } from 'react';
import { Handle, Position, NodeResizeControl, ResizeControlVariant, type NodeProps } from '@xyflow/react';
import { Trash2, Plus, X, Tag, Zap, GitBranch, CornerDownRight, ChevronDown, ChevronRight, CircleDot, AlertTriangle } from 'lucide-react';
import InlineText from './InlineText';
import Dropdown from './Dropdown';
import TypePicker from './TypePicker';
import type { ClassNodeData } from './adapter';
import type { CanvasActions } from './actions';
import { CLASS_TYPE_META, type ClassKind, type ObjectModel } from './types';
import { NODE_ICON } from './nodeIcons';
import SetFormula from './SetFormula';
import RelationCreator, { type RelationTarget } from './RelationCreator';
import { attributeNames, methodNames, setName, setOf } from './formalism';
import { suggestObjectName, type ClassAnalysis, type MethodNote } from './oop';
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
function AttributeRow({ value, onChange, onRemove, autoFocus, classNames, hides }: {
    classNames: string[]; value: string; onChange: (v: string) => void; onRemove: () => void; autoFocus?: boolean;
    /** Nome da superclasse que já tem um atributo com este nome. */
    hides?: string | null;
}) {
    const [p, update] = useParts<AttributeParts>(value, parseAttribute, composeAttribute, onChange);
    const ref = useRef<HTMLInputElement>(null);
    useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
    return (
        <div className="space-y-0.5">
            <div className="group flex items-center gap-1.5">
                <VisibilityButton vis={p.vis} onChange={(vis) => update({ vis })} />
                <input ref={ref} value={p.name} placeholder="nome" onChange={e => update({ name: e.target.value })} className={`${FIELD} flex-[3]`} />
                <span className="text-[11px] text-neutral-400">:</span>
                <TypePicker value={p.type} onChange={(type) => update({ type })} classNames={classNames} placeholder="Tipo" title="Escolha o tipo do atributo" className="flex-[2]" />
                <RemoveButton onRemove={onRemove} />
            </div>
            {hides && (
                <Badge
                    tone="amber"
                    text={`esconde o "${p.name.trim()}" de ${hides}`}
                    title={`Atributo não se sobrescreve: declarar "${p.name.trim()}" de novo cria um segundo campo no objeto, que esconde o de ${hides} (não há polimorfismo em atributos). Se a ideia é o mesmo dado, use o herdado; se é outro dado, dê outro nome.`}
                />
            )}
        </div>
    );
}

const TONES = {
    blue: 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300',
    emerald: 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
    amber: 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
    red: 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300',
    slate: 'border-neutral-300 bg-neutral-50 text-neutral-600 dark:border-neutral-600 dark:bg-neutral-800 dark:text-neutral-300',
    violet: 'border-violet-300 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300',
} as const;

/** Selo curto embaixo de um membro, com a explicação no title. */
function Badge({ tone, text, title }: { tone: keyof typeof TONES; text: string; title: string }) {
    return (
        <div className="pl-6">
            <span title={title} className={`inline-block max-w-full cursor-help truncate rounded border px-1 font-mono text-[9px] leading-4 ${TONES[tone]}`}>{text}</span>
        </div>
    );
}

/** Selo do método próprio: sobrescrita, implementação, sobrecarga ou erro. */
function MethodNoteBadge({ note, className }: { note: MethodNote; className: string }) {
    const target = note.fromName && note.target ? `${note.fromName}.${note.target}` : note.target || '';
    switch (note.kind) {
        case 'override':
            return <Badge tone="blue" text={`↻ sobrescreve ${target}`} title={`Sobrescrita: mesma assinatura do método herdado de ${note.fromName}. Um objeto ${className} usa esta versão, mesmo quando é tratado como ${note.fromName} (polimorfismo).`} />;
        case 'implements':
            return <Badge tone="emerald" text={`✓ implementa ${target}`} title={`Implementação: ${note.fromName} só declara o método (abstrato, sem corpo) e ${className} dá o comportamento. É também uma sobrescrita.`} />;
        case 'overload':
            if (note.leavesUnimplemented) {
                return <Badge tone="amber" text={`sobrecarga: ${target} continua sem corpo`} title={`Este método tem o mesmo nome de ${target}, mas outros parâmetros: é sobrecarga, então não implementa o método abstrato de ${note.fromName}. ${className} é concreta e ainda precisa de uma versão com exatamente os mesmos parâmetros (sobrescrita). A sobrecarga pode continuar existindo junto.`} />;
            }
            return <Badge tone="slate" text={`⇄ sobrecarga de ${target}`} title={`Sobrecarga: mesmo nome, parâmetros diferentes. É legítima: este método convive com ${target}${note.fromName !== className ? ` (herdado de ${note.fromName})` : ''}, e o compilador escolhe qual chamar pelos argumentos. Ela não substitui ${target}; para mudar o comportamento herdado (polimorfismo), a versão tem de ter exatamente os mesmos parâmetros.`} />;
        case 'private-clash':
            return <Badge tone="amber" text={`não sobrescreve: ${target} é privado`} title={`Método privado não é visível na subclasse, então não pode ser sobrescrito. Este é um método novo de ${className}, sem ligação com o de ${note.fromName}.`} />;
        case 'abstract-in-concrete':
            return <Badge tone="red" text="abstrato em classe concreta" title={`Método abstrato não tem corpo, e classe concreta precisa ter todos os métodos prontos. Dê um comportamento a ele ou troque a classe para abstrata.`} />;
    }
}

interface MethodState { vis: Visibility; name: string; plist: Param[]; ret: string; isAbstract: boolean }
const parseMethodState = (text: string): MethodState => {
    const m: MethodParts = parseMethod(text);
    return { vis: m.vis, name: m.name, plist: splitParams(m.params), ret: m.ret, isAbstract: !!m.isAbstract };
};
const composeMethodState = (s: MethodState) => composeMethod({ vis: s.vis, name: s.name, params: composeParams(s.plist), ret: s.ret, isAbstract: s.isAbstract });

/** Método: [visibilidade] nome ( ... ) : Retorno, com quantos parâmetros (nome : Tipo) forem preciso, um por linha. */
function MethodRow({ value, onChange, onRemove, autoFocus, classNames, note, overriddenBy = [], classType, className }: {
    classNames: string[]; value: string; onChange: (v: string) => void; onRemove: () => void; autoFocus?: boolean;
    note?: MethodNote | null;
    /** Subclasses que sobrescrevem este método. */
    overriddenBy?: string[];
    classType: ClassKind;
    className: string;
}) {
    const [p, update] = useParts<MethodState>(value, parseMethodState, composeMethodState, onChange);
    const ref = useRef<HTMLInputElement>(null);
    useEffect(() => { if (autoFocus) ref.current?.focus(); }, [autoFocus]);
    const setParam = (i: number, patch: Partial<Param>) => update({ plist: p.plist.map((x, idx) => idx === i ? { ...x, ...patch } : x) });
    return (
        <div className="group space-y-1">
            <div className="flex items-center gap-1.5">
                <VisibilityButton vis={p.vis} onChange={(vis) => update({ vis })} />
                <input ref={ref} value={p.name} placeholder="nome do método" onChange={e => update({ name: e.target.value })} className={`${FIELD} flex-[3] ${p.isAbstract || classType === 'interface' ? 'italic' : ''}`} />
                <span className="text-[11px] text-neutral-400">( )</span>
                <span className="text-[11px] text-neutral-400">:</span>
                <TypePicker value={p.ret} onChange={(ret) => update({ ret })} classNames={classNames} placeholder="retorno" allowVoid title="Escolha o tipo de retorno" className="flex-[2]" />
                {classType === 'interface' ? (
                    <span className="shrink-0 w-4 text-center font-serif text-[11px] italic text-neutral-300" title="Em interface, todo método é abstrato (só a assinatura, sem corpo).">a</span>
                ) : (classType === 'abstract' || p.isAbstract) ? (
                    <button
                        type="button"
                        tabIndex={-1}
                        className={`nodrag cursor-pointer shrink-0 w-4 h-4 rounded border font-serif text-[11px] italic leading-none ${p.isAbstract ? 'border-orange-400 bg-orange-50 text-orange-600 dark:bg-orange-950/40' : 'border-neutral-300 text-neutral-400 dark:border-neutral-600'}`}
                        title={p.isAbstract ? 'Método abstrato: só a assinatura, sem corpo. As subclasses concretas precisam implementar. Clique para desmarcar.' : 'Marcar como abstrato (só a assinatura; as subclasses concretas implementam).'}
                        onClick={(e) => { e.stopPropagation(); update({ isAbstract: !p.isAbstract }); }}
                    >
                        a
                    </button>
                ) : null}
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
            {note && <MethodNoteBadge note={note} className={className} />}
            {overriddenBy.length > 0 && (
                <Badge
                    tone="violet"
                    text={`↓ ${p.isAbstract || classType === 'interface' ? 'implementado' : 'sobrescrito'} em ${overriddenBy.join(', ')}`}
                    title={`Polimorfismo: a mesma chamada ${p.name.trim()}(...) num objeto declarado como ${className} executa a versão da classe real do objeto (${overriddenBy.join(', ')} têm a sua).`}
                />
            )}
        </div>
    );
}

interface ClassExtra {
    actions: CanvasActions;
    classNames?: string[];
    superclass?: { id: string; name: string } | null;
    superOptions?: { id: string; name: string }[];
    /** Interfaces implementadas diretamente e as que ainda podem ser escolhidas. */
    interfaces?: { id: string; name: string }[];
    interfaceOptions?: { id: string; name: string }[];
    /** Nomes das superclasses, da mais próxima à mais distante (herança é transitiva). */
    ancestors?: string[];
    analysis?: ClassAnalysis;
    /** Classes que podem ser alvo de uma relação criada pela lista. */
    relationTargets?: RelationTarget[];
    /** Mostrar a notação de conjuntos (Poornima e Suma) junto do diagrama. */
    showSets?: boolean;
}

const MAX_SET_ITEMS = 8;

/**
 * Nível dinâmico: os objetos desta classe, cada um com nome e estado (valor de cada atributo).
 * Os objetos das subclasses também pertencem a este conjunto (Sub ⊂ Super), então aparecem resumidos.
 */
function ObjectsRow({ name, cName, classType, instances, analysis, showSets, onChange }: {
    name: string;
    cName: string;
    classType: ClassKind;
    instances?: ObjectModel[];
    analysis?: ClassAnalysis;
    showSets: boolean;
    onChange: (list: ObjectModel[]) => void;
}) {
    const [open, setOpen] = useState<Set<string>>(new Set());
    const list = instances ?? [];
    const subs = analysis?.subObjects ?? [];
    const subCount = subs.reduce((a, g) => a + g.objects.length, 0);
    const attrs = analysis?.objectAttributes ?? [];
    const cannot = classType !== 'concrete';
    const why = classType === 'interface'
        ? 'Interface não pode ser instanciada: ela só define um contrato. Crie os objetos numa classe que a implementa.'
        : 'Classe abstrata não pode ser instanciada. Crie os objetos numa subclasse concreta.';

    const toggle = (id: string) => setOpen(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });
    const add = () => {
        const obj: ObjectModel = { id: `o${Date.now()}`, name: suggestObjectName(name, list), values: {} };
        onChange([...list, obj]);
        setOpen(prev => new Set(prev).add(obj.id));
    };
    const patch = (id: string, p: Partial<ObjectModel>) => onChange(list.map(o => (o.id === id ? { ...o, ...p } : o)));

    const members = [...list.map(o => setName(o.name)), ...subs.flatMap(g => g.objects.map(o => setName(o.name)))];
    const formula = members.length > MAX_SET_ITEMS
        ? `${cName} = {${members.slice(0, MAX_SET_ITEMS).join(', ')}, …}`
        : `${cName} = ${setOf(members)}`;

    return (
        <div className="px-3 py-2.5 rounded-b-lg border-t border-neutral-100 dark:border-neutral-700 bg-amber-50/50 dark:bg-amber-950/10 space-y-1.5">
            <div className="flex items-center gap-1.5">
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400" title="Nível dinâmico: os objetos (instâncias) desta classe na situação do enunciado, cada um com seu próprio estado">
                    <CircleDot size={10} /> Objetos
                </span>
                <span className="font-mono text-[10px] text-amber-700/80 dark:text-amber-300/80" title={subCount ? `${list.length} criados desta classe + ${subCount} das subclasses` : 'Objetos criados desta classe'}>
                    {instances === undefined && !subCount ? '?' : subCount ? `${list.length} + ${subCount}` : list.length}
                </span>
                <div className="ml-auto flex items-center gap-1">
                    {instances === undefined && !cannot && (
                        <button
                            className="nodrag cursor-pointer rounded border border-neutral-300 dark:border-neutral-600 px-1 text-[9px] text-neutral-500 hover:text-amber-600"
                            title="Registrar que esta classe não tem objetos próprios no enunciado (conjunto vazio)"
                            onClick={(e) => { e.stopPropagation(); onChange([]); }}
                        >
                            nenhum (∅)
                        </button>
                    )}
                    <button
                        className="nodrag cursor-pointer flex items-center gap-0.5 rounded border border-amber-300 dark:border-amber-700 px-1 text-[10px] text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/40 disabled:cursor-not-allowed disabled:opacity-40"
                        title={cannot ? why : 'Criar um objeto desta classe'}
                        disabled={cannot}
                        onClick={(e) => { e.stopPropagation(); add(); }}
                    >
                        <Plus size={9} /> objeto
                    </button>
                </div>
            </div>

            {cannot && list.length > 0 && (
                <div className="flex items-start gap-1 rounded border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-1.5 py-1 text-[10px] leading-snug text-red-700 dark:text-red-300">
                    <AlertTriangle size={10} className="mt-0.5 shrink-0" /> {why}
                </div>
            )}

            {list.map(o => {
                const isOpen = open.has(o.id);
                const filled = attrs.filter(a => (o.values[a.name] ?? '').trim()).length;
                return (
                    <div key={o.id} className="group rounded border border-amber-200/70 dark:border-amber-900/60 bg-white/70 dark:bg-neutral-900/40">
                        <div className="flex items-center gap-1 px-1 py-0.5">
                            <button
                                className="nodrag cursor-pointer shrink-0 text-amber-600"
                                title={isOpen ? 'Esconder o estado' : 'Mostrar o estado (valor de cada atributo)'}
                                onClick={(e) => { e.stopPropagation(); toggle(o.id); }}
                            >
                                {isOpen ? <ChevronDown size={11} /> : <ChevronRight size={11} />}
                            </button>
                            <input
                                value={o.name}
                                placeholder="nomeDoObjeto"
                                onChange={e => patch(o.id, { name: e.target.value })}
                                className={`${FIELD} flex-1 !border-transparent font-semibold underline decoration-amber-400/60`}
                                title="Nome do objeto (a variável que guarda a referência)"
                            />
                            <span className="shrink-0 font-mono text-[11px] text-neutral-500 underline decoration-neutral-300">: {name}</span>
                            {!isOpen && attrs.length > 0 && <span className="shrink-0 font-mono text-[9px] text-neutral-400" title="Atributos com valor preenchido">{filled}/{attrs.length}</span>}
                            <RemoveButton onRemove={() => onChange(list.filter(x => x.id !== o.id))} />
                        </div>
                        {isOpen && (
                            <div className="space-y-0.5 border-t border-amber-100 dark:border-amber-900/50 px-2 py-1">
                                {attrs.length === 0 && <div className="text-[10px] italic text-neutral-400">A classe ainda não tem atributos, então o objeto não guarda estado.</div>}
                                {attrs.map(a => (
                                    <div key={a.name} className="flex items-center gap-1.5" title={a.fromName !== name ? `Atributo herdado de ${a.fromName}: todo objeto ${name} também tem esse dado` : undefined}>
                                        <span className={`min-w-0 flex-[2] truncate font-mono text-[11px] ${a.fromName !== name ? 'italic text-neutral-500' : 'text-neutral-700 dark:text-neutral-200'}`}>{a.name}</span>
                                        <span className="text-[11px] text-neutral-400">=</span>
                                        <input
                                            value={o.values[a.name] ?? ''}
                                            placeholder={a.type || 'valor'}
                                            onChange={e => patch(o.id, { values: { ...o.values, [a.name]: e.target.value } })}
                                            className={`${FIELD} flex-[3]`}
                                        />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                );
            })}

            {instances !== undefined && list.length === 0 && !subCount && (
                <div className="font-mono text-[10px] text-neutral-400">∅ nenhum objeto{cannot ? ' (normal: esta classe não pode ser instanciada)' : ''}</div>
            )}

            {subs.length > 0 && (
                <div className="text-[10px] leading-snug text-neutral-500 dark:text-neutral-400" title={`Todo objeto de uma subclasse (ou de uma classe que implementa) também é um ${name}.`}>
                    também são {name}:{' '}
                    {subs.map((g, i) => (
                        <span key={g.className}>
                            {i > 0 && ', '}
                            <span className="font-mono text-amber-700 dark:text-amber-300">{g.objects.map(o => o.name || '?').join(', ')}</span>
                            <span className="text-neutral-400"> ({g.className})</span>
                        </span>
                    ))}
                </div>
            )}

            {showSets && (instances !== undefined || subCount > 0) && (
                <SetFormula
                    formula={formula}
                    explain={`No nível dinâmico, a classe é o conjunto dos seus objetos: cada objeto criado é um elemento dela.${subCount ? ` Os objetos das subclasses também entram, porque ${subs.map(g => setName(g.className)).join(', ')} ⊂ ${cName}.` : ''} ∅ quer dizer que nenhum objeto existe.`}
                />
            )}
        </div>
    );
}

/** Membro herdado (somente leitura), com as marcas de privado, escondido, abstrato e sobrescrito. */
function InheritedRow({ text, struck, italic, tag, tagTone, tagTitle }: {
    text: string; struck?: boolean; italic?: boolean; tag?: string; tagTone?: keyof typeof TONES; tagTitle?: string;
}) {
    return (
        <div className="flex min-w-0 items-center gap-1.5">
            <span className={`min-w-0 truncate font-mono text-[11px] text-neutral-500 dark:text-neutral-400 ${italic ? 'italic' : ''} ${struck ? 'line-through decoration-neutral-400' : ''}`} title={text}>{text}</span>
            {tag && <span title={tagTitle} className={`shrink-0 cursor-help rounded border px-1 text-[9px] leading-4 ${TONES[tagTone || 'blue']}`}>{tag}</span>}
        </div>
    );
}

export default function ClassNode({ id, data, selected }: NodeProps) {
    const { name, classType, attributes, methods, instances, actions, classNames = [], superclass = null, superOptions = [], interfaces = [], interfaceOptions = [], ancestors = [], analysis, relationTargets = [], showSets = false } =
        data as ClassNodeData & ClassExtra;
    const inherited = analysis?.inherited ?? [];
    const missing = analysis?.missing ?? [];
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
    const inheritedAttrs = inherited.filter(g => g.kind === 'superclass' && g.attributes.length);
    const inheritedMethods = inherited.filter(g => g.methods.length);
    const isInterface = classType === 'interface';
    const groupLabel = (g: { kind: string; fromName: string }) => g.kind === 'interface' ? `contrato de ${g.fromName} (interface)` : `herdados de ${g.fromName}`;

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
                <RelationCreator
                    className={name}
                    classType={classType}
                    targets={relationTargets}
                    onCreate={(target, kind, reverse) => reverse ? actions.connect(target, id, kind) : actions.connect(id, target, kind)}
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
                <span className="w-[70px] shrink-0 font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400" title={isInterface ? 'Interface pode estender outra interface' : 'Superclasse: de quem esta classe herda (só uma)'}>Estende</span>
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

            {/* Interfaces: uma classe pode implementar várias (além de ter uma superclasse) */}
            {!isInterface && (
                <div className="flex items-center gap-2 px-3 py-1.5 border-b border-neutral-100 dark:border-neutral-700 bg-cyan-50/60 dark:bg-cyan-950/20 text-[10px]">
                    <span className="w-[70px] shrink-0 font-semibold uppercase tracking-wide text-cyan-700 dark:text-cyan-400" title="Interfaces que esta classe implementa (pode ser mais de uma)">Implementa</span>
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                        {interfaces.map(i => (
                            <span key={i.id} className="flex items-center gap-0.5 rounded border border-cyan-400 px-1 font-mono text-[11px] text-cyan-700 dark:text-cyan-300">
                                {i.name}
                                <button
                                    className="nodrag cursor-pointer text-cyan-400 hover:text-red-500"
                                    title={`Deixar de implementar ${i.name}`}
                                    onClick={(e) => { e.stopPropagation(); actions.removeInterface(id, i.id); }}
                                >
                                    <X size={9} />
                                </button>
                            </span>
                        ))}
                        <Dropdown
                            value=""
                            onSelect={(v) => v && actions.addInterface(id, v)}
                            title={interfaceOptions.length ? 'Escolha uma interface para esta classe implementar' : 'Não há interface livre no modelo. Crie uma classe e troque o tipo dela para Interface.'}
                            menuWidth={200}
                            options={interfaceOptions.length
                                ? interfaceOptions.map(o => ({ value: o.id, label: <span className="font-mono">{o.name}</span>, group: 'Interfaces' }))
                                : [{ value: '', label: <span className="text-neutral-400">nenhuma interface no modelo</span> }]}
                            triggerClassName="flex items-center gap-0.5 rounded border border-dashed border-neutral-300 dark:border-neutral-600 px-1 py-0.5 text-[10px] text-neutral-400 hover:text-cyan-600"
                            trigger={<><Plus size={9} /> {interfaces.length ? '' : 'interface'}</>}
                        />
                    </div>
                </div>
            )}

            {/* Contrato pendente: métodos abstratos que esta classe concreta ainda não implementou */}
            {missing.length > 0 && (
                <div className="space-y-1 border-b border-red-100 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/20 px-3 py-1.5">
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-red-700 dark:text-red-300" title="Classe concreta precisa dar corpo a todos os métodos abstratos que recebe (das superclasses abstratas e das interfaces). Sem isso, ela não poderia ser instanciada.">
                        <AlertTriangle size={10} /> Falta implementar
                    </div>
                    {missing.map(m => (
                        <div key={m.fromName + m.signature} className="flex items-center gap-1.5">
                            <span className="min-w-0 flex-1 truncate font-mono text-[11px] italic text-red-700/90 dark:text-red-300/90" title={m.text}>{m.signature} <span className="not-italic text-neutral-400">de {m.fromName}</span></span>
                            <button
                                className="nodrag cursor-pointer shrink-0 rounded border border-red-300 dark:border-red-800 px-1 text-[9px] text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40"
                                title="Adicionar este método aqui para você completar"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    const p = parseMethod(m.text);
                                    actions.setMethods(id, [...methods, composeMethod({ ...p, isAbstract: false })]);
                                }}
                            >
                                + implementar
                            </button>
                        </div>
                    ))}
                </div>
            )}

            {/* Atributos */}
            <div className="px-3 py-2.5 border-b border-neutral-100 dark:border-neutral-700 bg-sky-50/60 dark:bg-sky-950/20 space-y-1.5">
                <div className="mb-2 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                    <Tag size={10} className="shrink-0" /> <span className="shrink-0">Atributos{showSets ? ' (D)' : ''}</span>
                    {showSets && <SetFormula formula={`D = ${dSet}`} explain="D é o conjunto dos dados da classe: os nomes dos atributos que ela mesma declara. ∅ quer dizer conjunto vazio." className="ml-auto pl-2 normal-case tracking-normal font-normal !text-sky-700/80 dark:!text-sky-300/80" />}
                </div>
                {inheritedAttrs.map(g => (
                    <div key={g.fromId} className="space-y-0.5 pb-1.5">
                        <div className="text-[9px] uppercase tracking-wide text-neutral-400">{groupLabel(g)}</div>
                        {g.attributes.map((a, i) => (
                            <InheritedRow
                                key={i}
                                text={a.text}
                                struck={!!a.hiddenIn}
                                tag={a.hiddenIn ? `escondido${a.hiddenIn === name ? ' aqui' : ` em ${a.hiddenIn}`}` : a.isPrivate ? 'privado' : undefined}
                                tagTone="amber"
                                tagTitle={a.hiddenIn
                                    ? `${a.hiddenIn} declarou um atributo com o mesmo nome. O objeto fica com os dois campos e este fica escondido (atributo não se sobrescreve).`
                                    : `Privado: todo objeto ${name} tem esse dado, mas o código de ${name} não acessa direto (só por métodos públicos ou protegidos de ${g.fromName}).`}
                            />
                        ))}
                    </div>
                ))}
                {attributes.map((attr, i) => (
                    <AttributeRow
                        key={i}
                        hides={analysis?.attributeHides[i]}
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
                    <div key={g.fromId} className="space-y-0.5 pb-1.5">
                        <div className="text-[9px] uppercase tracking-wide text-neutral-400">{groupLabel(g)}</div>
                        {g.methods.map((m, i) => {
                            const by = m.overriddenIn;
                            const done = by && !(classType === 'concrete' && m.isAbstract && missing.some(x => x.text === m.text));
                            let tag: string | undefined;
                            let tone: keyof typeof TONES = 'blue';
                            let tip: string | undefined;
                            if (m.isPrivate) {
                                tag = 'privado'; tone = 'amber';
                                tip = `Privado: só o código de ${g.fromName} chama este método. ${name} não o enxerga e não pode sobrescrevê-lo.`;
                            } else if (done) {
                                const here = m.overriddenHere;
                                tag = m.isAbstract ? (here ? '✓ implementado aqui' : `✓ implementado em ${by}`) : (here ? '↻ sobrescrito aqui' : `↻ sobrescrito em ${by}`);
                                tone = m.isAbstract ? 'emerald' : 'blue';
                                tip = `Um objeto ${name} executa a versão de ${by}, não a de ${g.fromName}.`;
                            } else if (m.isAbstract && classType === 'concrete') {
                                tag = 'falta implementar'; tone = 'red';
                                tip = `Método abstrato de ${g.fromName}: ${name} é concreta e precisa dar um corpo a ele.`;
                            } else if (m.isAbstract) {
                                tag = 'abstrato'; tone = 'amber';
                                tip = `Método abstrato: ${name} também não precisa implementar, porque não é concreta. As subclasses concretas vão precisar.`;
                            }
                            return <InheritedRow key={i} text={m.text} italic={m.isAbstract} struck={!!done} tag={tag} tagTone={tone} tagTitle={tip} />;
                        })}
                    </div>
                ))}
                {methods.map((method, i) => (
                    <MethodRow
                        key={i}
                        note={analysis?.methodNotes[i]}
                        overriddenBy={analysis?.overriddenBy[i]}
                        classType={classType}
                        className={name}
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

            <ObjectsRow
                name={name}
                cName={cName}
                classType={classType}
                instances={instances}
                analysis={analysis}
                showSets={showSets}
                onChange={(list) => actions.setInstances(id, list)}
            />
        </div>
    );
}
