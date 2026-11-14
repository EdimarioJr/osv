/**
 * Prompts e interpretação das respostas do tutor, sem dependência de banco de dados.
 * Compartilhado pelo TutorService (produção) e pelo executor da Etapa 3 (src/scripts/etapa3.ts),
 * para que a avaliação use exatamente a mesma camada do tutor.
 */

export const ASK_RESPONSE_FORMAT = `
Responda EXCLUSIVAMENTE com um objeto JSON válido (sem markdown, sem texto fora do JSON), no
formato:
{
  "feedbackType": "corretivo" | "explicacao_conceitual" | "sugestao_arquitetural" | "alerta_conjuntista",
  "questionCategory": "duvida_instanciacao" | "duvida_heranca" | "duvida_polimorfismo" | "duvida_encapsulamento" | "duvida_abstracao" | "duvida_associacao" | "duvida_agregacao" | "validacao_estrutura" | "outro",
  "requestedHelpType": "corretivo" | "explicacao_conceitual" | "sugestao_arquitetural" | "alerta_conjuntista" | "outro",
  "affectedClassIds": ["id1", "id2", ...],
  "answer": "resposta em português, em texto corrido, dirigida diretamente ao estudante"
}
"questionCategory" e "requestedHelpType" classificam a PERGUNTA do estudante (o assunto e o tipo de ajuda
que ele pediu), não a sua resposta: "corretivo" se ele quer saber se está certo ou onde está o erro;
"explicacao_conceitual" se quer entender um conceito; "sugestao_arquitetural" se quer orientação de como
organizar o modelo; "alerta_conjuntista" se quer verificar a organização em conjuntos; "outro" nos demais
casos. "feedbackType" é o tipo de ajuda que você dá na resposta, que pode ser diferente do que ele pediu.
Inclua "affectedClassIds" como um array vazio [] se nenhuma classe específica for mencionada.
`.trim();

export const REVIEW_RESPONSE_FORMAT = `
Responda EXCLUSIVAMENTE com um objeto JSON válido (sem markdown, sem texto fora do JSON), no
formato:
{
  "summary": "um parágrafo curto resumindo o estado geral da modelagem",
  "findings": [
    {
      "category": "instanciacao" | "heranca" | "polimorfismo" | "encapsulamento" | "outro",
      "feedbackType": "corretivo" | "explicacao_conceitual" | "sugestao_arquitetural" | "alerta_conjuntista",
      "affectedClassIds": ["id_da_classe_1", "id_da_classe_2", ...],
      "description": "explicação do problema encontrado e orientação para o estudante"
    }
  ]
}
Inclua "affectedClassIds" como um array vazio [] se nenhuma classe específica for afetada.
Cada item de "findings" deve descrever um PROBLEMA que você identificou na modelagem. Não inclua em
"findings" pontos positivos, confirmações de que algo está correto, nem observações sobre o que não
é possível verificar: coloque-os no "summary".
Se a modelagem não apresentar nenhum problema identificável dentro do escopo desta base de
conhecimento, devolva "findings": [] e um "summary" reconhecendo os pontos positivos.
Liste no máximo 10 achados, priorizando os mais relevantes pedagogicamente.
`.trim();

export function safeParseJson<T>(raw: string): T {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenced ? fenced[1] : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error('Resposta do modelo de linguagem não pôde ser interpretada como JSON.');
  }
}

/**
 * Montagem dos prompts de usuário, compartilhada pelo TutorService e pelo executor da Etapa 3
 * (src/scripts/etapa3.ts), para que a avaliação use exatamente a mesma camada do tutor.
 */
export function buildAskPrompt(structure: unknown, question: string): string {
  return [
    'Estrutura JSON atual do projeto do estudante:',
    JSON.stringify(structure, null, 2),
    '',
    `Pergunta do estudante: "${question}"`,
    '',
    ASK_RESPONSE_FORMAT,
  ].join('\n');
}

/**
 * `withKnowledgeBase: false` serve à condição C2 da Etapa 3 (prompt de sistema mínimo, sem a base
 * de conhecimento): omite a referência às Seções 1 a 3 da base, que nessa condição não existe.
 * O restante do prompt e o formato de saída são idênticos.
 */
export function buildReviewPrompt(structure: unknown, withKnowledgeBase = true): string {
  const instruction = withKnowledgeBase
    ? [
        'Realize uma revisão geral (avaliação diagnóstica completa) da estrutura JSON abaixo,',
        'aplicando os critérios de corretude das Seções 1 a 3 da base de conhecimento fornecida',
        '(pilares de POO, formalismo de conjuntos e catálogo de erros recorrentes) a todos os',
        'módulos, pacotes, classes e relações do projeto.',
      ]
    : [
        'Realize uma revisão geral (avaliação diagnóstica completa) da estrutura JSON abaixo,',
        'a todos os módulos, pacotes, classes e relações do projeto.',
      ];
  return [
    ...instruction,
    '',
    'Estrutura JSON do projeto:',
    JSON.stringify(structure, null, 2),
    '',
    REVIEW_RESPONSE_FORMAT,
  ].join('\n');
}

/**
 * Prompt de sistema da condição C2 (linha de base da Etapa 3): mínimo e genérico, sem a base de
 * conhecimento. O TCC não fixa o texto; o que for usado é gravado (com SHA-256) nos metadados
 * dos resultados. Alterar este texto exige registrar a mudança no TCC.
 */
export const TUTOR_BASELINE_SYSTEM_PROMPT =
  'Você é um tutor de Programação Orientada a Objetos. Analise a estrutura do projeto e aponte erros conceituais.';

/** Tipos de ajuda que o estudante pode pedir (campo requestedHelpType da resposta do ask). */
export const REQUESTED_HELP_TYPES = ['corretivo', 'explicacao_conceitual', 'sugestao_arquitetural', 'alerta_conjuntista', 'outro'] as const;

/** Valor fora das opções vira null: não se inventa categoria. */
export function normalizeRequestedHelpType(v: unknown): string | null {
  return typeof v === 'string' && (REQUESTED_HELP_TYPES as readonly string[]).includes(v) ? v : null;
}

/** Assunto da PERGUNTA (4 da avaliação + abstração + outro), derivado da questionCategory do modo ask. */
export function topicFromQuestionCategory(category?: string | null): string {
  switch (category) {
    case 'duvida_instanciacao': return 'instanciacao';
    case 'duvida_heranca': return 'heranca';
    case 'duvida_polimorfismo': return 'polimorfismo';
    case 'duvida_encapsulamento': return 'encapsulamento';
    case 'duvida_abstracao': return 'abstracao';
    default: return 'outro';
  }
}

/** Só o conteúdo da modelagem, com chaves ordenadas: compara a tela com o último salvamento. */
export function structureFingerprint(structure: any): string {
  const norm = (v: any): any => Array.isArray(v) ? v.map(norm)
    : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o: any, k) => { o[k] = norm(v[k]); return o; }, {})
    : v;
  return JSON.stringify(norm({
    name: structure?.name, modules: structure?.modules, relations: structure?.relations, objects: structure?.objects ?? 0,
  }));
}

/** Aceita a estrutura enviada pela tela só se tiver a forma mínima de um projeto do OSV. */
export function isStructureLike(s: any): boolean {
  return !!s && typeof s === 'object' && Array.isArray(s.modules) && Array.isArray(s.relations);
}
