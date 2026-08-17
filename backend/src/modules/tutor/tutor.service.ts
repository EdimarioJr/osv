import { ProjectRepository } from '../project/project.repository';
import { getLLMProvider } from './llm-provider';
import { TUTOR_SYSTEM_KNOWLEDGE } from './knowledge-base';
import { TutorRepository } from './tutor.repository';
import type { AskResponseDTO, ReviewResponseDTO } from './tutor.types';

const ASK_RESPONSE_FORMAT = `
Responda EXCLUSIVAMENTE com um objeto JSON válido (sem markdown, sem texto fora do JSON), no
formato:
{
  "feedbackType": "corretivo" | "explicacao_conceitual" | "sugestao_arquitetural" | "alerta_conjuntista",
  "answer": "resposta em português, em texto corrido, dirigida diretamente ao estudante"
}
`.trim();

const REVIEW_RESPONSE_FORMAT = `
Responda EXCLUSIVAMENTE com um objeto JSON válido (sem markdown, sem texto fora do JSON), no
formato:
{
  "summary": "um parágrafo curto resumindo o estado geral da modelagem",
  "findings": [
    {
      "category": "instanciacao" | "heranca" | "polimorfismo" | "encapsulamento" | "outro",
      "feedbackType": "corretivo" | "explicacao_conceitual" | "sugestao_arquitetural" | "alerta_conjuntista",
      "location": "identificação do elemento afetado, ex.: 'Módulo Livraria > Pacote Estante > Classe Usuario > atributo senha'",
      "description": "explicação do problema encontrado e orientação para o estudante"
    }
  ]
}
Se a modelagem não apresentar nenhum problema identificável dentro do escopo desta base de
conhecimento, devolva "findings": [] e um "summary" reconhecendo os pontos positivos.
Liste no máximo 10 achados, priorizando os mais relevantes pedagogicamente.
`.trim();

function safeParseJson<T>(raw: string): T {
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

export class TutorService {
  private readonly tutorRepository: TutorRepository;

  constructor(private readonly repository: ProjectRepository) {
    this.tutorRepository = new TutorRepository();
  }

  private async getProjectStructure(projectId: string) {
    const project = await this.repository.findById(projectId);
    if (!project) {
      throw new Error('Projeto não encontrado');
    }
    return project.structure;
  }

  async ask(projectId: string, userId: string, question: string): Promise<AskResponseDTO> {
    const structure = await this.getProjectStructure(projectId);
    const provider = getLLMProvider();

    const userPrompt = [
      'Estrutura JSON atual do projeto do estudante:',
      JSON.stringify(structure, null, 2),
      '',
      `Pergunta do estudante: "${question}"`,
      '',
      ASK_RESPONSE_FORMAT,
    ].join('\n');

    const raw = await provider.generate(TUTOR_SYSTEM_KNOWLEDGE, userPrompt);
    const result = safeParseJson<AskResponseDTO>(raw);

    await this.logSafely({
      projectId,
      userId,
      mode: 'ASK',
      question,
      response: result,
      structureSnapshot: structure,
    });

    return result;
  }

  async review(projectId: string, userId: string): Promise<ReviewResponseDTO> {
    const structure = await this.getProjectStructure(projectId);
    const provider = getLLMProvider();

    const userPrompt = [
      'Realize uma revisão geral (avaliação diagnóstica completa) da estrutura JSON abaixo,',
      'aplicando os critérios de corretude das Seções 1 a 3 da base de conhecimento fornecida',
      '(pilares de POO, formalismo de conjuntos e catálogo de erros recorrentes) a todos os',
      'módulos, pacotes, classes e relações do projeto.',
      '',
      'Estrutura JSON do projeto:',
      JSON.stringify(structure, null, 2),
      '',
      REVIEW_RESPONSE_FORMAT,
    ].join('\n');

    const raw = await provider.generate(TUTOR_SYSTEM_KNOWLEDGE, userPrompt);
    const result = safeParseJson<ReviewResponseDTO>(raw);

    await this.logSafely({
      projectId,
      userId,
      mode: 'REVIEW',
      question: null,
      response: result,
      structureSnapshot: structure,
    });

    return result;
  }

  async listLogs(projectId: string) {
    return this.tutorRepository.listByProject(projectId);
  }

  /**
   * Registra a interação para os instrumentos de coleta da Etapa 2 (Seção 4.6.3 do TCC).
   * Falha de log não deve derrubar a resposta já gerada para o estudante.
   */
  private async logSafely(entry: {
    projectId: string;
    userId: string;
    mode: 'ASK' | 'REVIEW';
    question: string | null;
    response: unknown;
    structureSnapshot: unknown;
  }) {
    try {
      await this.tutorRepository.logInteraction(entry);
    } catch (error) {
      console.error('[tutor] Falha ao registrar log de interação:', error);
    }
  }
}
