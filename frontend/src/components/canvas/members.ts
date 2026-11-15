/**
 * Atributos e métodos continuam guardados como texto (compatível com o tutor, o PDF e projetos já salvos):
 *   atributo: "- placa: String"            método: "+ calcularDiaria(dias:int): double"
 * O editor mostra cada parte em um campo separado; estas funções convertem nos dois sentidos.
 */

export type Visibility = '' | '+' | '-' | '#' | '~';

export const VISIBILITY_META: Record<Exclude<Visibility, ''>, { label: string; color: string }> = {
    '-': { label: 'privado', color: '#059669' },
    '#': { label: 'protegido', color: '#ca8a04' },
    '+': { label: 'público', color: '#dc2626' },
    '~': { label: 'pacote', color: '#2563eb' },
};

/** Ordem do botão de visibilidade ao clicar (começa em privado, o mais seguro). */
const VISIBILITY_CYCLE: Exclude<Visibility, ''>[] = ['-', '#', '+', '~'];

export function nextVisibility(v: Visibility): Exclude<Visibility, ''> {
    const i = VISIBILITY_CYCLE.indexOf(v as Exclude<Visibility, ''>);
    return VISIBILITY_CYCLE[(i + 1) % VISIBILITY_CYCLE.length];
}

const WORD_TO_SYMBOL: Record<string, Exclude<Visibility, ''>> = {
    public: '+', publico: '+', 'público': '+',
    private: '-', privado: '-',
    protected: '#', protegido: '#',
    package: '~', pacote: '~',
};

/** Separa o prefixo de visibilidade ("+", "-", "#", "~" ou a palavra) do resto do texto. */
function splitVisibility(text: string): { vis: Visibility; rest: string } {
    const sym = text.match(/^\s*([+\-#~])\s?(.*)$/s);
    if (sym) return { vis: sym[1] as Visibility, rest: sym[2] };
    const word = text.match(/^\s*(public|publico|público|private|privado|protected|protegido|package|pacote)\s+(.*)$/is);
    if (word) return { vis: WORD_TO_SYMBOL[word[1].toLowerCase()], rest: word[2] };
    return { vis: '', rest: text.replace(/^\s+/, '') };
}

export interface AttributeParts { vis: Visibility; name: string; type: string }
/** isAbstract: método sem corpo, guardado no texto com o sufixo da UML " {abstract}". */
export interface MethodParts { vis: Visibility; name: string; params: string; ret: string; isAbstract?: boolean }

const ABSTRACT_SUFFIX = /\s*\{\s*abstract\s*\}\s*$/i;
const ABSTRACT_PREFIX = /^\s*(abstract|abstrato)\s+/i;

export function parseAttribute(text: string): AttributeParts {
    const { vis, rest } = splitVisibility(text);
    const i = rest.indexOf(':');
    if (i < 0) return { vis, name: rest.trim(), type: '' };
    return { vis, name: rest.slice(0, i).trim(), type: rest.slice(i + 1).trim() };
}

export function composeAttribute(p: AttributeParts): string {
    const name = p.name.trim();
    const type = p.type.trim();
    if (!p.vis && !name && !type) return '';
    return `${p.vis ? p.vis + ' ' : ''}${name}${type ? `: ${type}` : ''}`;
}

export function parseMethod(text: string): MethodParts {
    const isAbstract = ABSTRACT_SUFFIX.test(text) || ABSTRACT_PREFIX.test(splitVisibility(text).rest);
    const { vis, rest: raw } = splitVisibility(text.replace(ABSTRACT_SUFFIX, ''));
    const rest = raw.replace(ABSTRACT_PREFIX, '');
    return { ...parseMethodBody(vis, rest), isAbstract };
}

function parseMethodBody(vis: Visibility, rest: string): MethodParts {
    const m = rest.match(/^([^(]*)\((.*)\)\s*(?::\s*(.*))?$/s);
    if (!m) {
        // Sem parênteses (texto livre ou legado): tudo vira nome, para não perder o que foi digitado.
        const colon = rest.indexOf(':');
        return colon < 0
            ? { vis, name: rest.trim(), params: '', ret: '' }
            : { vis, name: rest.slice(0, colon).trim(), params: '', ret: rest.slice(colon + 1).trim() };
    }
    return { vis, name: m[1].trim(), params: m[2].trim(), ret: (m[3] ?? '').trim() };
}

export function composeMethod(p: MethodParts): string {
    const name = p.name.trim();
    const params = p.params.trim();
    const ret = p.ret.trim();
    if (!p.vis && !name && !params && !ret) return '';
    return `${p.vis ? p.vis + ' ' : ''}${name}(${params})${ret ? `: ${ret}` : ''}${p.isAbstract ? ' {abstract}' : ''}`;
}

export interface Param { name: string; type: string }

/** Separa "dias:int, taxa:double" em parâmetros (vírgulas dentro de <> não separam: Map<String,int>). */
export function splitParams(text: string): Param[] {
    const out: string[] = [];
    let depth = 0;
    let cur = '';
    for (const ch of text) {
        if (ch === '<') depth++;
        if (ch === '>') depth = Math.max(0, depth - 1);
        if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
    }
    if (cur.trim() || out.length) out.push(cur);
    return out.filter(x => x.trim()).map(x => {
        const i = x.indexOf(':');
        return i < 0 ? { name: x.trim(), type: '' } : { name: x.slice(0, i).trim(), type: x.slice(i + 1).trim() };
    });
}

/** Monta "dias:int, taxa:double"; parâmetros totalmente vazios são ignorados. */
export function composeParams(list: Param[]): string {
    return list
        .filter(p => p.name.trim() || p.type.trim())
        .map(p => `${p.name.trim()}${p.type.trim() ? `:${p.type.trim()}` : ''}`)
        .join(', ');
}
