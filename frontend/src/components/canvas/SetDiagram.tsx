import type { ClassModel, PackageModel, ProjectStructure } from './types';
import { RELATION_META, CLASS_TYPE_META } from './types';
import { NODE_ICON } from './nodeIcons';
import { REFERENCE, RELATION_SYMBOL, allClasses, setName, setOf, superclassMap, interfacesMap, objectCount, objectNames } from './formalism';

const MAX_DOTS = 12;

/** Objetos da classe como pontos dentro do conjunto (fusca ∈ Carro, ...). */
function ObjectDots({ cls }: { cls: ClassModel }) {
    const count = objectCount(cls);
    if (count === undefined && cls.type !== 'concrete') return <span className="text-[9px] italic text-neutral-400" title="Classe abstrata e interface não têm objetos próprios">sem objetos próprios</span>;
    if (count === undefined) return <span className="text-[9px] italic text-neutral-400">objetos não contados</span>;
    if (count === 0) return <span className="font-mono text-[10px] text-neutral-400" title="Nenhum objeto criado direto desta classe: conjunto vazio">∅</span>;
    const names = objectNames(cls);
    return (
        <span className="flex flex-wrap justify-center gap-1">
            {names.slice(0, MAX_DOTS).map((n, i) => (
                <span key={i} title={`${n} ∈ ${setName(cls.name)}`} className="flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-300/80 dark:bg-amber-600/60 px-1 font-mono text-[8px] text-amber-900 dark:text-amber-100">
                    {n}
                </span>
            ))}
            {count > MAX_DOTS && <span className="font-mono text-[9px] text-amber-700 dark:text-amber-300">+{count - MAX_DOTS}</span>}
        </span>
    );
}

interface ClassSetProps {
    cls: ClassModel;
    childrenOf: Map<string, ClassModel[]>;
    outsideSuper: Map<string, { name: string; pkg: string }>;
    /** Interfaces que a classe implementa (nomes): a classe também está contida nelas. */
    ifacesOf: Map<string, string[]>;
}

/** Uma classe é um conjunto (contorno oval); as subclasses ficam DENTRO dela: Sub ⊂ Super. */
function ClassSet({ cls, childrenOf, outsideSuper, ifacesOf }: ClassSetProps) {
    const subs = childrenOf.get(cls.id) || [];
    const meta = CLASS_TYPE_META[cls.type] || CLASS_TYPE_META.concrete;
    const ext = outsideSuper.get(cls.id);
    const border = cls.type === 'abstract' ? 'border-dashed' : cls.type === 'interface' ? 'border-dotted' : 'border-solid';
    return (
        <div
            className={`flex min-w-[130px] flex-col items-center gap-1.5 rounded-[50%] border-2 ${border} border-violet-400 dark:border-violet-500 bg-violet-50/70 dark:bg-violet-950/30 px-7 py-5`}
            title={`${cls.name} (${meta.label}). Cada contorno é o conjunto dos objetos desta classe.${subs.length ? ` As classes dentro dele são subclasses: todo objeto delas também é um ${cls.name}.` : ''}`}
        >
            <span className="flex items-center gap-1 font-mono text-[11px] font-semibold text-violet-800 dark:text-violet-200">
                <NODE_ICON.class.icon size={11} color={NODE_ICON.class.color} />
                {setName(cls.name)}
            </span>
            {cls.type !== 'concrete' && <span className="text-[8px] uppercase tracking-wide" style={{ color: meta.color }}>{meta.label}</span>}
            <ObjectDots cls={cls} />
            {(ifacesOf.get(cls.id) || []).map(i => (
                <span key={i} className="font-mono text-[9px] text-cyan-700 dark:text-cyan-300" title={`${cls.name} implementa a interface ${i}: todo objeto ${cls.name} também é um ${i}.`}>
                    ⊂ {setName(i)} <span className="font-sans text-neutral-400">(interface)</span>
                </span>
            ))}
            {ext && (
                <span className="font-mono text-[9px] text-blue-700 dark:text-blue-300" title={`A superclasse ${ext.name} está em outro pacote (${ext.pkg}), por isso não aparece em volta desta classe.`}>
                    ⊂ {setName(ext.name)} <span className="font-sans text-neutral-400">({ext.pkg})</span>
                </span>
            )}
            {subs.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                    {subs.map(s => <ClassSet key={s.id} cls={s} childrenOf={childrenOf} outsideSuper={outsideSuper} ifacesOf={ifacesOf} />)}
                </div>
            )}
        </div>
    );
}

function PackageSet({ pkg, superOf, pkgOfClass, classById, ifacesOf }: {
    pkg: PackageModel;
    ifacesOf: Map<string, string[]>;
    superOf: Map<string, string>;
    /** classe -> pacote em que ela está */
    pkgOfClass: Map<string, PackageModel>;
    classById: Map<string, ClassModel>;
}) {
    const classes = pkg.classes || [];
    // Dentro do pacote: a subclasse fica dentro da superclasse quando as duas estão neste pacote.
    const childrenOf = new Map<string, ClassModel[]>();
    const outsideSuper = new Map<string, { name: string; pkg: string }>();
    const roots: ClassModel[] = [];
    classes.forEach(c => {
        const sup = superOf.get(c.id);
        if (sup && pkgOfClass.get(sup)?.id === pkg.id) {
            const list = childrenOf.get(sup) || [];
            list.push(c);
            childrenOf.set(sup, list);
        } else {
            roots.push(c);
            if (sup && classById.has(sup)) outsideSuper.set(c.id, { name: classById.get(sup)!.name, pkg: pkgOfClass.get(sup)?.name || 'outro pacote' });
        }
    });
    return (
        <div className="flex min-w-[180px] flex-col gap-2 rounded-[2.5rem] border-2 border-dashed border-emerald-400 dark:border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/20 px-6 py-4">
            <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200">
                <NODE_ICON.package.icon size={12} color={NODE_ICON.package.color} />
                {pkg.name}
                <span className="font-mono font-normal text-emerald-700/70 dark:text-emerald-300/70">(P)</span>
            </span>
            {roots.length === 0
                ? <span className="font-mono text-[11px] text-neutral-400" title="Conjunto vazio">∅</span>
                : <div className="flex flex-wrap items-center gap-3">{roots.map(c => <ClassSet key={c.id} cls={c} childrenOf={childrenOf} outsideSuper={outsideSuper} ifacesOf={ifacesOf} />)}</div>}
        </div>
    );
}

/**
 * Visão de conjuntos (diagrama de Euler) do modelo, segundo Poornima e Suma (2013):
 * módulo ⊃ pacotes ⊃ classes; subclasse desenhada dentro da superclasse; objetos como pontos.
 * Associação e agregação não são "estar dentro", então aparecem como pares ordenados embaixo.
 */
export default function SetDiagram({ structure, panelOpen = false }: { structure: ProjectStructure; panelOpen?: boolean }) {
    const superOf = superclassMap(structure);
    const classes = allClasses(structure);
    const classById = new Map(classes.map(c => [c.id, c]));
    const pkgOfClass = new Map<string, PackageModel>();
    (structure.modules || []).forEach(m => (m.packages || []).forEach(p => (p.classes || []).forEach(c => pkgOfClass.set(c.id, p))));
    const nm = (id: string) => setName(classById.get(id)?.name);
    const ifacesOf = new Map<string, string[]>();
    interfacesMap(structure).forEach((ids, cid) => ifacesOf.set(cid, ids.filter(i => classById.has(i)).map(i => classById.get(i)!.name)));
    const others = (['association', 'aggregation'] as const).map(type => ({
        type,
        pairs: (structure.relations || []).filter(r => r.type === type).map(r => `(${nm(r.from)}, ${nm(r.to)})`),
    }));

    return (
        <div className={`nowheel absolute inset-0 z-20 overflow-auto bg-neutral-50 dark:bg-neutral-900 ${panelOpen ? 'pr-[max(360px,46vw)]' : ''}`}>
            <div className="mx-auto max-w-6xl space-y-5 px-6 pb-28 pt-20">
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 p-3 text-[12px] leading-snug text-neutral-600 dark:text-neutral-300">
                    <b className="text-neutral-800 dark:text-neutral-100">Como ler:</b> cada contorno é um <b>conjunto</b> (um grupo). O que está dentro
                    faz parte dele. O módulo contém pacotes, o pacote contém classes e a classe contém seus objetos (as bolinhas com o nome de cada objeto).
                    Uma subclasse aparece <b>dentro</b> da superclasse porque todo objeto dela também é um objeto da superclasse
                    (Carro ⊂ Veiculo: “todo carro é um veículo”). Por isso os objetos de Carro também são elementos de Veiculo.
                    Quem implementa uma interface também está contido nela (⊂ Locavel). Contorno tracejado é classe abstrata e pontilhado é interface.
                    <span className="block pt-1 text-[11px] text-neutral-400">Representação baseada em {REFERENCE}. Para editar, volte ao Diagrama.</span>
                </div>

                {(structure.modules || []).length === 0 && (
                    <div className="py-16 text-center font-mono text-sm text-neutral-400">Modelo vazio: M = ∅</div>
                )}

                <div className="flex flex-wrap items-start gap-6">
                    {(structure.modules || []).map(m => (
                        <div key={m.id} className="flex min-w-[240px] flex-col gap-3 rounded-[3rem] border-2 border-dashed border-blue-400 dark:border-blue-600 bg-blue-50/50 dark:bg-blue-950/20 px-8 py-5">
                            <span className="flex items-center gap-1 text-xs font-semibold text-blue-800 dark:text-blue-200">
                                <NODE_ICON.module.icon size={13} color={NODE_ICON.module.color} />
                                {m.name}
                                <span className="font-mono font-normal text-blue-700/70 dark:text-blue-300/70">(M)</span>
                            </span>
                            {(m.packages || []).length === 0
                                ? <span className="font-mono text-[11px] text-neutral-400">∅</span>
                                : <div className="flex flex-wrap items-start gap-4">
                                    {(m.packages || []).map(p => <PackageSet key={p.id} pkg={p} superOf={superOf} pkgOfClass={pkgOfClass} classById={classById} ifacesOf={ifacesOf} />)}
                                </div>}
                        </div>
                    ))}
                </div>

                {others.some(o => o.pairs.length) && (
                    <div className="rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 p-3 space-y-1">
                        <div className="text-[11px] text-neutral-500 dark:text-neutral-400">
                            Associação e agregação não colocam uma classe dentro da outra. Elas são conjuntos de pares de classes (R ⊆ P × P):
                        </div>
                        {others.filter(o => o.pairs.length).map(o => (
                            <div key={o.type} className="font-mono text-[12px] text-neutral-800 dark:text-neutral-100">
                                <span className="font-semibold" style={{ color: RELATION_META[o.type].color }}>{RELATION_SYMBOL[o.type]}</span>
                                <span className="font-sans text-[10px] text-neutral-400"> ({RELATION_META[o.type].title.toLowerCase()})</span> = {setOf(o.pairs)}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
