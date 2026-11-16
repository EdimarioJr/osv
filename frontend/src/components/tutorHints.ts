import type { ProjectStructure } from './canvas/types';
import { parseAttribute, parseMethod } from './canvas/members';
import { buildOopModel } from './canvas/oop';
import { objectCount } from './canvas/formalism';

/**
 * Dicas sutis do bot durante a modelagem. São regras locais (sem chamar o LLM): custam nada, respondem
 * na hora e só fazem uma pergunta, sem dizer qual é o erro nem entregar a solução. Quem decide o que
 * fazer é o estudante.
 */
export interface Hint {
    /** Identifica a dica + o elemento, para o bot não repetir a mesma dica. */
    id: string;
    text: string;
}

const DEFAULT_NAMES = new Set(['NovaClasse', 'NovaSubclasse', 'Novo Pacote', 'Novo Módulo']);

const norm = (s: string) => s.trim().toLowerCase();

export function computeHints(structure: ProjectStructure): Hint[] {
    const hints: Hint[] = [];
    const classes = (structure.modules || []).flatMap(m => (m.packages || []).flatMap(p => p.classes || []));
    const relations = structure.relations || [];

    // 1. Nome padrão que o estudante ainda não trocou
    (structure.modules || []).forEach(m => {
        if (DEFAULT_NAMES.has(m.name)) hints.push({ id: `nome:${m.id}`, text: `Que tal trocar o nome "${m.name}" por algo que diga o que ele representa no problema?` });
        (m.packages || []).forEach(p => {
            if (DEFAULT_NAMES.has(p.name)) hints.push({ id: `nome:${p.id}`, text: `Que tal trocar o nome "${p.name}" por algo que diga o que ele agrupa?` });
        });
    });
    classes.forEach(c => {
        if (DEFAULT_NAMES.has(c.name)) hints.push({ id: `nome:${c.id}`, text: `Que tal trocar o nome "${c.name}" por algo que diga o que essa classe representa no problema?` });
    });

    // 2. Classe ainda vazia
    classes.forEach(c => {
        if (DEFAULT_NAMES.has(c.name)) return;
        const hasAttr = (c.attributes || []).some(a => a.trim());
        const hasMethod = (c.methods || []).some(m => m.trim());
        if (!hasAttr && !hasMethod) hints.push({ id: `vazia:${c.id}`, text: `A classe ${c.name} ainda está vazia. O que ela guarda e o que ela faz no problema?` });
    });

    // 3. Atributo sem visibilidade escolhida
    classes.forEach(c => {
        const attr = (c.attributes || []).map(parseAttribute).find(a => a.name && !a.vis);
        if (attr) hints.push({ id: `visibilidade:${c.id}`, text: `Em ${c.name}, quem deveria poder mexer direto no atributo "${attr.name}"? Dá uma olhada no botão de visibilidade (o "?") ao lado dele.` });
    });

    // 4. Método sem tipo de retorno
    classes.forEach(c => {
        const m = (c.methods || []).map(parseMethod).find(x => x.name && !x.ret);
        if (m) hints.push({ id: `retorno:${c.id}`, text: `O método "${m.name}" de ${c.name} devolve alguma coisa? Se sim, dá para indicar o tipo no campo depois dos dois pontos.` });
    });

    // 5. Classes sem herança entre si com atributos parecidos
    const linked = (a: string, b: string) => relations.some(r => r.type === 'inheritance' && ((r.from === a && r.to === b) || (r.from === b && r.to === a)));
    for (let i = 0; i < classes.length; i++) {
        for (let j = i + 1; j < classes.length; j++) {
            const a = classes[i], b = classes[j];
            if (linked(a.id, b.id)) continue;
            const namesB = new Set((b.attributes || []).map(x => norm(parseAttribute(x).name)).filter(Boolean));
            const shared = (a.attributes || []).map(x => parseAttribute(x).name).filter(n => n && namesB.has(norm(n)));
            if (shared.length >= 2) {
                hints.push({ id: `parecidas:${a.id}:${b.id}`, text: `As classes ${a.name} e ${b.name} têm atributos parecidos (${shared.slice(0, 3).join(', ')}). Será que elas têm algo em comum no problema?` });
            }
        }
    }

    // 6. Classes que ainda não se conectam
    if (classes.length >= 2 && relations.length === 0) {
        hints.push({ id: 'sem-relacoes', text: 'Suas classes ainda não se conectam. Como elas se relacionam no problema? Dá para ligar uma na outra arrastando de uma bolinha até a outra.' });
    }

    // 7. Contagem de objetos
    if (classes.length >= 3 && (structure.objects ?? 0) === 0) {
        hints.push({ id: 'objetos', text: 'Já pensou em quais objetos existiriam na situação descrita no enunciado?' });
    }

    // 8 a 14. Herança, interfaces, sobrescrita e instanciação (análise de orientação a objetos)
    const byId = new Map(classes.map(c => [c.id, c]));
    const oop = buildOopModel(classes, relations);
    relations.forEach(r => {
        const from = byId.get(r.from), to = byId.get(r.to);
        if (!from || !to) return;
        if (r.type === 'inheritance' && from.type !== 'interface' && to.type === 'interface') {
            hints.push({ id: `herda-interface:${r.id}`, text: `${from.name} está herdando de ${to.name}, que é uma interface. Uma classe herda de interface ou implementa uma interface?` });
        }
        if (r.type === 'realization' && to.type !== 'interface') {
            hints.push({ id: `implementa-classe:${r.id}`, text: `${from.name} "implementa" ${to.name}, mas ${to.name} não é interface. Que relação existe de fato entre elas?` });
        }
    });
    classes.forEach(c => {
        const a = oop.analyze(c.id);
        const overloaded = new Set(a.methodNotes.map((n, i) => (n?.leavesUnimplemented ? parseMethod(c.methods[i] || '').name : '')).filter(Boolean));
        const firstMissing = a.missing.find(m => !overloaded.has(m.name));
        if (firstMissing) {
            const m = firstMissing;
            hints.push({ id: `falta-implementar:${c.id}:${m.signature}`, text: `${c.name} é concreta e recebe ${m.signature} de ${m.fromName} sem corpo. O que aconteceria se alguém criasse um objeto ${c.name} e chamasse esse método?` });
        }
        a.methodNotes.forEach((note, i) => {
            const name = parseMethod(c.methods[i] || '').name;
            // Sobrecarga é legítima; só pergunta quando ela deixa um método abstrato herdado sem implementação.
            if (note?.kind === 'overload' && note.leavesUnimplemented) {
                hints.push({ id: `sobrecarga-abstrato:${c.id}:${name}`, text: `${c.name} tem ${name}(...) com parâmetros diferentes do ${note.target} abstrato de ${note.fromName}. Esse método dá corpo ao ${note.target} ou é outro método com o mesmo nome?` });
            }
            if (note?.kind === 'abstract-in-concrete') {
                hints.push({ id: `abstrato-concreta:${c.id}:${name}`, text: `O método ${name} está marcado como abstrato, mas ${c.name} é concreta. Quem daria o comportamento desse método?` });
            }
            if (note?.kind === 'private-clash') {
                hints.push({ id: `privado-sobrescrita:${c.id}:${name}`, text: `${c.name} declara ${name}(...), igual a um método privado de ${note.fromName}. A subclasse enxerga um método privado da superclasse?` });
            }
        });
        a.attributeHides.forEach((from, i) => {
            if (!from) return;
            const name = parseAttribute(c.attributes[i] || '').name;
            hints.push({ id: `esconde:${c.id}:${name}`, text: `${c.name} declara de novo o atributo "${name}", que já vem de ${from}. Um objeto ${c.name} precisa guardar esse dado duas vezes?` });
        });
        if (c.type !== 'concrete' && (objectCount(c) ?? 0) > 0) {
            hints.push({ id: `instancia-abstrata:${c.id}`, text: `Há objetos criados direto de ${c.name}, que é ${c.type === 'interface' ? 'uma interface' : 'abstrata'}. Dá para fazer "new ${c.name}()"? De qual classe esses objetos deveriam ser?` });
        }
    });

    return hints;
}

/** Impressão digital da modelagem (posição e tamanho incluídos): mudou = o estudante mexeu em algo. */
export function structureSignature(structure: ProjectStructure): string {
    return JSON.stringify({ m: structure.modules, r: structure.relations, o: structure.objects ?? 0 });
}
