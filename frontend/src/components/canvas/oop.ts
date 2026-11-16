/**
 * Análise de orientação a objetos do modelo (funções puras, usadas pelo canvas, pelas dicas e pelo painel):
 *   - herança (uma superclasse) e implementação de interfaces (várias);
 *   - sobrescrita (mesma assinatura que um método herdado), implementação de método abstrato e sobrecarga
 *     (mesmo nome, parâmetros diferentes; legítima, só vira alerta se deixa um abstrato herdado sem corpo);
 *   - atributo redeclarado na subclasse (esconde o da superclasse: atributo não se sobrescreve);
 *   - métodos abstratos que uma classe concreta ainda não implementou;
 *   - objetos: os de uma superclasse/interface incluem os das subclasses (Sub ⊂ Super).
 */
import type { ClassKind, ObjectModel, RelationKind } from './types';
import { parseAttribute, parseMethod, splitParams } from './members';

export interface OopClass {
    id: string;
    name: string;
    type: ClassKind;
    attributes: string[];
    methods: string[];
    instances?: ObjectModel[];
}
export interface OopRelation { type?: RelationKind; from: string; to: string }

export interface ParsedMethod {
    text: string;
    name: string;
    /** Tipos dos parâmetros normalizados ('' = não informado, casa com qualquer tipo). */
    paramTypes: string[];
    isAbstract: boolean;
    isPrivate: boolean;
}

const normType = (t: string) => t.replace(/\s+/g, '').toLowerCase();

export function parseMethodSig(text: string, implicitAbstract = false): ParsedMethod | null {
    const p = parseMethod(text);
    if (!p.name.trim()) return null;
    return {
        text,
        name: p.name.trim(),
        paramTypes: splitParams(p.params).map(x => normType(x.type)),
        isAbstract: implicitAbstract || !!p.isAbstract,
        isPrivate: p.vis === '-',
    };
}

/** Mesma assinatura: mesmo nome e mesmos tipos de parâmetro (tipo não informado casa com qualquer um). */
export function sameSignature(a: ParsedMethod, b: ParsedMethod): boolean {
    if (a.name !== b.name || a.paramTypes.length !== b.paramTypes.length) return false;
    return a.paramTypes.every((t, i) => !t || !b.paramTypes[i] || t === b.paramTypes[i]);
}

/** Assinatura legível: calcular(int, double). */
export const signatureLabel = (m: ParsedMethod) => `${m.name}(${m.paramTypes.map(t => t || '?').join(', ')})`;

export type MethodNoteKind = 'override' | 'implements' | 'overload' | 'private-clash' | 'abstract-in-concrete';
export interface MethodNote {
    kind: MethodNoteKind;
    /** Classe/interface de onde vem o método relacionado. */
    fromName?: string;
    /** Assinatura do método relacionado (ex.: calcular(int)). */
    target?: string;
    /**
     * Sobrecarga de um método abstrato herdado que esta classe concreta ainda não implementou:
     * aí sim há problema (provavelmente era para ser sobrescrita). Sobrecarga sozinha é legítima.
     */
    leavesUnimplemented?: boolean;
}

export interface InheritedMethod {
    text: string;
    isAbstract: boolean;
    isPrivate: boolean;
    /** Classe (esta ou intermediária) cuja versão vale para os objetos desta classe; undefined = a original. */
    overriddenIn?: string;
    overriddenHere: boolean;
}
export interface InheritedAttribute {
    text: string;
    isPrivate: boolean;
    /** Esta classe (ou uma intermediária) declarou um atributo de mesmo nome, que esconde este. */
    hiddenIn?: string;
}
export interface InheritedGroup {
    fromId: string;
    fromName: string;
    kind: 'superclass' | 'interface';
    attributes: InheritedAttribute[];
    methods: InheritedMethod[];
}

export interface MissingMethod { fromName: string; text: string; signature: string; name: string }

export interface ClassAnalysis {
    superId?: string;
    interfaceIds: string[];
    /** Superclasses, da mais próxima à mais distante. */
    ancestorIds: string[];
    inherited: InheritedGroup[];
    /** Uma nota (ou null) por método próprio, na mesma ordem de `methods`. */
    methodNotes: (MethodNote | null)[];
    /** Para cada método próprio: subclasses que o sobrescrevem (polimorfismo). */
    overriddenBy: string[][];
    /** Uma nota por atributo próprio: nome da classe cujo atributo de mesmo nome ele esconde. */
    attributeHides: (string | null)[];
    /** Métodos abstratos (de superclasse ou interface) que esta classe concreta não implementa. */
    missing: MissingMethod[];
    /** Objetos criados diretamente desta classe. */
    ownObjects: ObjectModel[];
    /** Objetos das subclasses / classes que implementam (também pertencem a este conjunto). */
    subObjects: { className: string; objects: ObjectModel[] }[];
    /** Todos os atributos que um objeto desta classe tem (herdados + próprios, sem os escondidos). */
    objectAttributes: { name: string; type: string; fromName: string }[];
}

export interface OopModel {
    byId: Map<string, OopClass>;
    superOf: Map<string, string>;
    interfacesOf: Map<string, string[]>;
    analyze: (id: string) => ClassAnalysis;
    /** Superclasses, da mais próxima à mais distante (barato, sem a análise completa). */
    ancestorsOf: (id: string) => string[];
}

export function buildOopModel(classes: OopClass[], relations: OopRelation[]): OopModel {
    const byId = new Map(classes.map(c => [c.id, c]));
    const superOf = new Map<string, string>();
    const interfacesOf = new Map<string, string[]>();
    relations.forEach(r => {
        if (!byId.has(r.from) || !byId.has(r.to)) return;
        if (r.type === 'inheritance') superOf.set(r.from, r.to);
        if (r.type === 'realization') interfacesOf.set(r.from, [...(interfacesOf.get(r.from) || []), r.to]);
    });
    const nameOf = (id: string) => byId.get(id)?.name || '?';

    const ancestorsOf = (id: string) => {
        const out: string[] = [];
        const seen = new Set([id]);
        let cur = superOf.get(id);
        while (cur && !seen.has(cur)) { out.push(cur); seen.add(cur); cur = superOf.get(cur); }
        return out;
    };

    /** Interfaces de uma classe: as que ela e as superclasses implementam, mais as que essas interfaces estendem. */
    const allInterfaces = (id: string, ancestors: string[]) => {
        const out: string[] = [];
        const add = (iid: string) => {
            if (out.includes(iid) || iid === id) return;
            out.push(iid);
            ancestorsOf(iid).forEach(add);
            (interfacesOf.get(iid) || []).forEach(add);
        };
        [id, ...ancestors].forEach(c => (interfacesOf.get(c) || []).forEach(add));
        return out;
    };

    const methodsOf = (id: string) => {
        const c = byId.get(id);
        if (!c) return [];
        return (c.methods || []).map(m => parseMethodSig(m, c.type === 'interface'));
    };

    // filhos diretos (herança + implementação), para descendentes e polimorfismo
    const childrenOf = new Map<string, string[]>();
    const addChild = (parent: string, child: string) => childrenOf.set(parent, [...(childrenOf.get(parent) || []), child]);
    superOf.forEach((sup, sub) => addChild(sup, sub));
    interfacesOf.forEach((ifs, cls) => ifs.forEach(i => addChild(i, cls)));
    const descendantsOf = (id: string) => {
        const out: string[] = [];
        const stack = [...(childrenOf.get(id) || [])];
        while (stack.length) {
            const cur = stack.shift()!;
            if (cur === id || out.includes(cur)) continue;
            out.push(cur);
            stack.push(...(childrenOf.get(cur) || []));
        }
        return out;
    };

    const analyze = (id: string): ClassAnalysis => {
        const cls = byId.get(id)!;
        const ancestors = ancestorsOf(id);
        const interfaces = cls.type === 'interface' ? [] : allInterfaces(id, ancestors);
        // Interface que estende interface: os "ancestrais" dela também são interfaces.
        const own = methodsOf(id);
        /** Caminho de quem pode sobrescrever: esta classe e as superclasses abaixo de `ancestorIdx`. */
        const pathBelow = (ancestorIdx: number) => [id, ...ancestors.slice(0, ancestorIdx)];
        const concreteImpl = (path: string[], m: ParsedMethod) =>
            path.find(c => methodsOf(c).some(x => x && !x.isAbstract && !x.isPrivate && sameSignature(x, m)));
        const anyImpl = (path: string[], m: ParsedMethod) =>
            path.find(c => methodsOf(c).some(x => x && !x.isPrivate && sameSignature(x, m)));

        const inherited: InheritedGroup[] = [];
        ancestors.forEach((aid, idx) => {
            const a = byId.get(aid)!;
            const path = pathBelow(idx);
            const ownAttrNamesOnPath = (c: string) => (byId.get(c)?.attributes || []).map(t => parseAttribute(t).name.trim()).filter(Boolean);
            inherited.push({
                fromId: aid,
                fromName: a.name,
                kind: a.type === 'interface' ? 'interface' : 'superclass',
                attributes: (a.attributes || []).filter(t => t.trim()).map(t => {
                    const p = parseAttribute(t);
                    const hider = path.find(c => ownAttrNamesOnPath(c).includes(p.name.trim()));
                    return { text: t, isPrivate: p.vis === '-', hiddenIn: hider ? nameOf(hider) : undefined };
                }),
                methods: (a.methods || []).filter(t => t.trim()).map(t => {
                    const m = parseMethodSig(t, a.type === 'interface');
                    const by = m && !m.isPrivate ? anyImpl(path, m) : undefined;
                    return {
                        text: t,
                        isAbstract: !!m?.isAbstract,
                        isPrivate: !!m?.isPrivate,
                        overriddenIn: by ? nameOf(by) : undefined,
                        overriddenHere: by === id,
                    };
                }),
            });
        });
        const fullPath = [id, ...ancestors];
        interfaces.forEach(iid => {
            const i = byId.get(iid)!;
            inherited.push({
                fromId: iid,
                fromName: i.name,
                kind: 'interface',
                attributes: (i.attributes || []).filter(t => t.trim()).map(t => ({ text: t, isPrivate: false })),
                methods: (i.methods || []).filter(t => t.trim()).map(t => {
                    const m = parseMethodSig(t, true);
                    const by = m ? concreteImpl(fullPath, m) ?? anyImpl(fullPath, m) : undefined;
                    return { text: t, isAbstract: true, isPrivate: false, overriddenIn: by ? nameOf(by) : undefined, overriddenHere: by === id };
                }),
            });
        });

        // Notas dos métodos próprios
        const inheritedSigs: { m: ParsedMethod; fromName: string; viaInterface: boolean }[] = [];
        ancestors.forEach(aid => methodsOf(aid).forEach(m => m && inheritedSigs.push({ m, fromName: nameOf(aid), viaInterface: byId.get(aid)?.type === 'interface' })));
        interfaces.forEach(iid => methodsOf(iid).forEach(m => m && inheritedSigs.push({ m, fromName: nameOf(iid), viaInterface: true })));

        const methodNotes: (MethodNote | null)[] = own.map((m, i) => {
            if (!m) return null;
            if (m.isAbstract && cls.type === 'concrete') return { kind: 'abstract-in-concrete' };
            const match = inheritedSigs.find(s => sameSignature(s.m, m));
            if (match) {
                if (match.m.isPrivate) return { kind: 'private-clash', fromName: match.fromName, target: signatureLabel(match.m) };
                if (match.viaInterface || match.m.isAbstract) return { kind: 'implements', fromName: match.fromName, target: signatureLabel(match.m) };
                return { kind: 'override', fromName: match.fromName, target: signatureLabel(match.m) };
            }
            const sameNameInherited = inheritedSigs.find(s => s.m.name === m.name && !s.m.isPrivate);
            if (sameNameInherited) return { kind: 'overload', fromName: sameNameInherited.fromName, target: signatureLabel(sameNameInherited.m) };
            const sameNameOwn = own.find((o, j) => j !== i && o && o.name === m.name && !sameSignature(o, m));
            if (sameNameOwn) return { kind: 'overload', fromName: cls.name, target: signatureLabel(sameNameOwn) };
            return null;
        });

        // Polimorfismo: quais descendentes sobrescrevem cada método próprio
        const descendants = descendantsOf(id);
        const overriddenBy = own.map(m => {
            if (!m || m.isPrivate) return [];
            return descendants.filter(d => byId.get(d)?.type !== 'interface' && methodsOf(d).some(x => x && !x.isAbstract && sameSignature(x, m))).map(nameOf);
        });

        // Atributos próprios que escondem um herdado
        const attributeHides = (cls.attributes || []).map(t => {
            const n = parseAttribute(t).name.trim();
            if (!n) return null;
            const from = ancestors.find(aid => (byId.get(aid)?.attributes || []).some(x => parseAttribute(x).name.trim() === n));
            return from ? nameOf(from) : null;
        });

        // Métodos abstratos sem implementação (só cobra de classe concreta)
        const missing: MissingMethod[] = [];
        if (cls.type === 'concrete') {
            const seen: ParsedMethod[] = [];
            const check = (m: ParsedMethod, path: string[], fromName: string) => {
                if (seen.some(s => sameSignature(s, m))) return;
                seen.push(m);
                if (!concreteImpl(path, m)) missing.push({ fromName, text: m.text, signature: signatureLabel(m), name: m.name });
            };
            ancestors.forEach((aid, idx) => methodsOf(aid).forEach(m => m?.isAbstract && check(m, pathBelow(idx), nameOf(aid))));
            interfaces.forEach(iid => methodsOf(iid).forEach(m => m && check(m, fullPath, nameOf(iid))));
        }

        // Sobrecarga que deixa um abstrato herdado sem corpo: provável confusão com sobrescrita
        methodNotes.forEach((note, i) => {
            const m = own[i];
            if (note?.kind === 'overload' && m && note.fromName !== cls.name && missing.some(x => x.name === m.name)) note.leavesUnimplemented = true;
        });

        // Objetos
        const ownObjects = cls.instances || [];
        const subObjects = descendants
            .map(d => ({ className: nameOf(d), objects: byId.get(d)?.instances || [] }))
            .filter(g => g.objects.length);

        // Atributos de um objeto desta classe: dos ancestrais mais distantes aos próprios, sem repetir nome
        const objectAttributes: ClassAnalysis['objectAttributes'] = [];
        [...ancestors].reverse().concat(id).forEach(cid => {
            const c = byId.get(cid);
            if (!c || c.type === 'interface') return;
            (c.attributes || []).forEach(t => {
                const p = parseAttribute(t);
                const n = p.name.trim();
                if (!n) return;
                const i = objectAttributes.findIndex(a => a.name === n);
                const entry = { name: n, type: p.type, fromName: c.name };
                if (i >= 0) objectAttributes[i] = entry; else objectAttributes.push(entry);
            });
        });

        return {
            superId: superOf.get(id),
            interfaceIds: interfacesOf.get(id) || [],
            ancestorIds: ancestors,
            inherited,
            methodNotes,
            overriddenBy,
            attributeHides,
            missing,
            ownObjects,
            subObjects,
            objectAttributes,
        };
    };

    return { byId, superOf, interfacesOf, analyze, ancestorsOf };
}

/** Nome sugerido para um novo objeto: carro1, carro2, ... (primeiro número livre). */
export function suggestObjectName(className: string, existing: ObjectModel[]): string {
    const base = (className || 'obj').trim().replace(/\s+/g, '');
    const stem = base.charAt(0).toLowerCase() + base.slice(1);
    const used = new Set(existing.map(o => o.name));
    let n = existing.length + 1;
    while (used.has(`${stem}${n}`)) n++;
    return `${stem}${n}`;
}
