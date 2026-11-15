import { X } from 'lucide-react';
import type { ProjectStructure, RelationKind } from './types';
import { RELATION_META, CLASS_TYPE_META } from './types';
import { buildOopModel } from './oop';
import {
    REFERENCE, RELATION_SYMBOL, RELATION_PROPERTIES, PROPERTY_LABEL,
    allClasses, attributeNames, methodNames, setName, setOf, derivedInheritancePairs, objectCount, objectNames, totalObjects,
} from './formalism';

function Block({ title, plain, children }: { title: string; plain: string; children: React.ReactNode }) {
    return (
        <section className="space-y-1.5">
            {/* sem caixa-alta: transformaria o1 em O1 */}
            <h4 className="text-sm font-semibold text-neutral-700 dark:text-neutral-200">{title}</h4>
            <p className="text-[13px] leading-snug text-neutral-500 dark:text-neutral-400">{plain}</p>
            <div className="space-y-1 font-mono text-[13px] text-neutral-800 dark:text-neutral-100">{children}</div>
        </section>
    );
}

function Line({ label, value, color }: { label: string; value: string; color?: string }) {
    return (
        <div className="break-words">
            <span className="font-semibold" style={color ? { color } : undefined}>{label}</span>
            <span className="text-neutral-500 dark:text-neutral-400"> = </span>
            <span>{value}</span>
        </div>
    );
}

/**
 * Painel lateral do canvas com o modelo inteiro escrito na notação de Poornima e Suma (2013),
 * atualizado ao vivo, e uma frase em linguagem comum antes de cada bloco.
 */
export default function FormalismPanel({ structure, onClose }: { structure: ProjectStructure; onClose: () => void }) {
    const classes = allClasses(structure);
    const nameById = new Map(classes.map(c => [c.id, setName(c.name)]));
    const nm = (id: string) => nameById.get(id) ?? '?';
    const relations = structure.relations || [];
    const derived = derivedInheritancePairs(structure);
    const counted = classes.filter(c => objectCount(c) !== undefined);
    const oop = buildOopModel(classes, relations);

    return (
        <aside className="nodrag nowheel absolute inset-y-0 right-0 z-30 flex w-[max(360px,46vw)] max-w-full flex-col border-l border-neutral-200 dark:border-neutral-700 bg-white/97 dark:bg-neutral-900/97 backdrop-blur shadow-2xl">
            <header className="flex items-start justify-between gap-2 border-b border-neutral-200 dark:border-neutral-700 px-4 py-3">
                <div>
                    <h3 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">Formalização do modelo</h3>
                    <p className="text-[13px] text-neutral-500 dark:text-neutral-400">Teoria dos conjuntos aplicada à orientação a objetos, segundo {REFERENCE}</p>
                </div>
                <button onClick={onClose} title="Fechar" className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 dark:hover:bg-neutral-800 dark:hover:text-neutral-200">
                    <X size={14} />
                </button>
            </header>

            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
                <p className="rounded-lg bg-violet-50 dark:bg-violet-950/30 p-2.5 text-[13px] leading-snug text-violet-900 dark:text-violet-200">
                    Cada parte do seu modelo é um <b>conjunto</b>, ou seja, um grupo de coisas. Um módulo agrupa pacotes,
                    um pacote agrupa classes e uma classe agrupa seus objetos. As chaves {'{ }'} listam o que está no grupo e
                    ∅ quer dizer grupo vazio.
                </p>

                <Block title="Módulos (M)" plain="Cada módulo é o conjunto dos pacotes que estão dentro dele.">
                    {(structure.modules || []).length === 0 && <div className="text-neutral-400">nenhum módulo ainda</div>}
                    {(structure.modules || []).map(m => (
                        <Line key={m.id} label={setName(m.name)} value={setOf((m.packages || []).map(p => setName(p.name)))} color="#2563eb" />
                    ))}
                </Block>

                <Block title="Pacotes (P)" plain="Cada pacote é o conjunto das classes que estão dentro dele.">
                    {(structure.modules || []).flatMap(m => m.packages || []).map(p => (
                        <Line key={p.id} label={setName(p.name)} value={setOf((p.classes || []).map(c => setName(c.name)))} color="#059669" />
                    ))}
                </Block>

                <Block title="Classes, nível estático: C = {D, F}" plain="Cada classe é um par: D são os dados que ela guarda (atributos) e F são as funções que ela sabe fazer (métodos).">
                    {classes.map(c => (
                        <div key={c.id} className="rounded-md border border-neutral-200 dark:border-neutral-700 p-2">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold" style={{ color: '#7c3aed' }}>{setName(c.name)} = {'{D, F}'}</span>
                                <span className="font-sans text-[10px] uppercase" style={{ color: (CLASS_TYPE_META[c.type] || CLASS_TYPE_META.concrete).color }}>
                                    {(CLASS_TYPE_META[c.type] || CLASS_TYPE_META.concrete).label}
                                </span>
                            </div>
                            <Line label="D" value={setOf(attributeNames(c.attributes || []))} />
                            <Line label="F" value={setOf(methodNames(c.methods || []))} />
                        </div>
                    ))}
                </Block>

                <Block title="Relações: R ⊆ P × P" plain="Uma relação é o conjunto dos pares de classes ligadas por ela. O par (A, B) tem ordem: de A para B.">
                    {(Object.keys(RELATION_META) as RelationKind[]).map(type => {
                        const pairs = relations.filter(r => r.type === type).map(r => `(${nm(r.from)}, ${nm(r.to)})`);
                        const props = RELATION_PROPERTIES[type];
                        return (
                            <div key={type} className="rounded-md border border-neutral-200 dark:border-neutral-700 p-2">
                                <div className="mb-1 flex flex-wrap items-center gap-1 font-sans">
                                    <span className="text-[13px] font-semibold" style={{ color: RELATION_META[type].color }}>{RELATION_META[type].title}</span>
                                    {(Object.keys(PROPERTY_LABEL) as (keyof typeof PROPERTY_LABEL)[]).map(k => (
                                        <span key={k} title={props[k].plain} className={`cursor-help rounded px-1 text-[10px] leading-4 ${props[k].value ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300' : 'bg-neutral-100 text-neutral-400 line-through dark:bg-neutral-800'}`}>
                                            {PROPERTY_LABEL[k]}
                                        </span>
                                    ))}
                                </div>
                                <Line label={RELATION_SYMBOL[type]} value={setOf(pairs)} />
                                {type === 'inheritance' && derived.length > 0 && (
                                    <div className="mt-1 font-sans text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
                                        Por ser transitiva, também valem, mesmo sem linha no desenho:{' '}
                                        <span className="font-mono text-neutral-700 dark:text-neutral-200">{derived.map(([a, b]) => `(${nm(a)}, ${nm(b)})`).join(', ')}</span>
                                    </div>
                                )}
                                {type === 'realization' && (
                                    <div className="mt-1 font-sans text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
                                        Não está na tabela de {REFERENCE}; segue a realização da UML. Quem implementa uma interface também é um elemento dela: (Carro, Locavel) ∈ R_IM ⇒ Carro ⊂ Locavel.
                                    </div>
                                )}
                                {type === 'association' && pairs.length > 0 && (
                                    <div className="mt-1 font-sans text-[12px] leading-snug text-neutral-500 dark:text-neutral-400">
                                        Por ser simétrica, os pares invertidos também valem:{' '}
                                        <span className="font-mono text-neutral-700 dark:text-neutral-200">
                                            {relations.filter(r => r.type === 'association').map(r => `(${nm(r.to)}, ${nm(r.from)})`).join(', ')}
                                        </span>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </Block>

                <Block title="Classes, nível dinâmico: C = {o1, o2, …}" plain="Quando o programa roda, cada classe vira o conjunto dos seus objetos. Os objetos de uma subclasse também são elementos da superclasse (e de cada interface que ela implementa). Crie os objetos no rodapé de cada classe, no canvas.">
                    {classes.map(c => {
                        const a = oop.analyze(c.id);
                        const own = objectNames(c);
                        const sub = a.subObjects.flatMap(g => g.objects.map(o => setName(o.name)));
                        if (objectCount(c) === undefined && !sub.length) return <Line key={c.id} label={setName(c.name)} value="(ainda não contado)" color="#d97706" />;
                        const all = [...own, ...sub];
                        return (
                            <div key={c.id}>
                                <Line label={setName(c.name)} value={all.length > 8 ? `{${all.slice(0, 8).join(', ')}, …}` : setOf(all)} color="#d97706" />
                                {sub.length > 0 && (
                                    <div className="pl-3 font-sans text-[12px] text-neutral-500 dark:text-neutral-400">
                                        |{setName(c.name)}| = {own.length} próprios + {sub.length} de {a.subObjects.map(g => setName(g.className)).join(', ')}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    <div className="pt-1 font-sans text-[13px] text-neutral-600 dark:text-neutral-300">
                        Total de objetos distintos: <b className="font-mono">{totalObjects(structure)}</b>
                        <span className="text-neutral-400"> (cada objeto conta uma vez, na classe de onde foi criado)</span>
                        {counted.length === 0 && classes.length > 0 && <span className="text-neutral-400"> (contagem geral, sem separar por classe)</span>}
                    </div>
                </Block>
            </div>
        </aside>
    );
}
