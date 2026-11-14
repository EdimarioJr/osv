/**
 * Formalismo de Poornima e Suma (2013) aplicado à modelagem: cada elemento do canvas é um conjunto.
 *   M = {p1, p2, ...}     módulo = conjunto de pacotes
 *   P = {c1, c2, ...}     pacote = conjunto de classes
 *   C = {D, F}            classe (nível estático) = par (dados, funções)
 *   C = {o1, o2, ...}     classe (nível dinâmico) = conjunto dos objetos
 *   R ⊆ P × P             relação = conjunto de pares ordenados de classes
 * Aqui ficam só funções puras: o canvas, o painel de formalização e o diagrama de conjuntos usam as mesmas.
 */
import type { ClassModel, ProjectStructure, RelationKind } from './types';
import { parseAttribute, parseMethod } from './members';

export const REFERENCE = 'Poornima e Suma (2013)';

/** Símbolo de cada relação, igual ao da aba "Notação de Conjuntos". */
export const RELATION_SYMBOL: Record<RelationKind, string> = {
    inheritance: 'R_I',
    association: 'R_AS',
    aggregation: 'R_AG',
};

type Prop = { value: boolean; plain: string };
/** Propriedades algébricas de cada relação (tabela de Poornima e Suma), com a leitura em linguagem comum. */
export const RELATION_PROPERTIES: Record<RelationKind, { reflexive: Prop; symmetric: Prop; transitive: Prop }> = {
    inheritance: {
        reflexive: { value: false, plain: 'Uma classe não herda de si mesma.' },
        symmetric: { value: false, plain: 'Se Carro herda de Veiculo, Veiculo não herda de Carro.' },
        transitive: { value: true, plain: 'Se Carro herda de Veiculo e Veiculo de Objeto, Carro também é um Objeto.' },
    },
    association: {
        reflexive: { value: false, plain: 'Uma classe não se associa a si mesma.' },
        symmetric: { value: true, plain: 'Se A se liga a B, B também se liga a A (por isso a linha não tem seta).' },
        transitive: { value: false, plain: 'A ligada a B e B ligada a C não quer dizer que A está ligada a C.' },
    },
    aggregation: {
        reflexive: { value: false, plain: 'Uma classe não é parte de si mesma.' },
        symmetric: { value: false, plain: 'Se a Roda é parte do Carro, o Carro não é parte da Roda.' },
        transitive: { value: false, plain: 'Ser parte de algo não passa automaticamente para o todo do todo.' },
    },
};

export const PROPERTY_LABEL = { reflexive: 'reflexiva', symmetric: 'simétrica', transitive: 'transitiva' } as const;

/** Nome pronto para a notação (sem espaços), ou ∅-safe. */
export const setName = (s: string | undefined) => (s || '').trim().replace(/\s+/g, '_') || '?';

/** {a, b, c} ou ∅ quando vazio. */
export const setOf = (items: string[]) => (items.length ? `{${items.join(', ')}}` : '∅');

export const attributeNames = (attrs: string[]) => attrs.map(a => parseAttribute(a).name.trim()).filter(Boolean);
export const methodNames = (methods: string[]) => methods.map(m => parseMethod(m).name.trim()).filter(Boolean).map(n => `${n}()`);

export const allClasses = (s: ProjectStructure): ClassModel[] =>
    (s.modules || []).flatMap(m => (m.packages || []).flatMap(p => p.classes || []));

/** Superclasse direta de cada classe (herança: from = subclasse, to = superclasse). */
export function superclassMap(s: ProjectStructure): Map<string, string> {
    const map = new Map<string, string>();
    (s.relations || []).forEach(r => { if (r.type === 'inheritance') map.set(r.from, r.to); });
    return map;
}

/** Cadeia de superclasses, da mais próxima à mais distante (para quando houver ciclo). */
export function ancestorsOf(id: string, superOf: Map<string, string>): string[] {
    const out: string[] = [];
    const seen = new Set([id]);
    let cur = superOf.get(id);
    while (cur && !seen.has(cur)) { out.push(cur); seen.add(cur); cur = superOf.get(cur); }
    return out;
}

/** Pares que entram em R_I só por transitividade (não foram desenhados, mas valem). */
export function derivedInheritancePairs(s: ProjectStructure): [string, string][] {
    const superOf = superclassMap(s);
    const pairs: [string, string][] = [];
    superOf.forEach((_, id) => ancestorsOf(id, superOf).slice(1).forEach(a => pairs.push([id, a])));
    return pairs;
}

/** Objetos de uma classe no nível dinâmico. Indefinido = o estudante ainda não contou. */
export const objectCount = (c: ClassModel) => (typeof c.objects === 'number' ? c.objects : undefined);

/** Total de objetos: soma por classe quando o estudante contou por classe; senão a contagem geral antiga. */
export function totalObjects(s: ProjectStructure): number {
    const classes = allClasses(s);
    if (classes.some(c => typeof c.objects === 'number')) return classes.reduce((a, c) => a + (c.objects ?? 0), 0);
    return s.objects ?? 0;
}
