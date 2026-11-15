import { ProjectRepository } from '../project/project.repository';
import { getLLMProvider } from './llm-provider';
import { TUTOR_SYSTEM_KNOWLEDGE } from './knowledge-base';
import { TutorRepository } from './tutor.repository';
import {
  buildAskPrompt, buildReviewPrompt, safeParseJson, topicFromQuestionCategory, structureFingerprint, isStructureLike,
  normalizeRequestedHelpType, ASK_SCHEMA, REVIEW_SCHEMA, validarAsk, validarReview, semDadosPessoais,
} from './tutor.prompts';
import type { AskResponseDTO, ReviewResponseDTO } from './tutor.types';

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

  async ask(projectId: string, userId: string, question: string, clientStructure?: unknown): Promise<AskResponseDTO> {
    const saved = await this.getProjectStructure(projectId);
    // Estado em que o estudante pediu ajuda: a estrutura da tela (com edições não salvas), se enviada;
    // senão, o último salvamento.
    const fromClient = isStructureLike(clientStructure);
    const structure = fromClient ? clientStructure : saved;
    const unsavedChanges = fromClient ? structureFingerprint(clientStructure) !== structureFingerprint(saved) : false;
    // Guardrail de entrada: e-mail, CPF e telefone saem da pergunta antes de ir ao provedor (RNF-T03).
    const userPrompt = buildAskPrompt(structure, semDadosPessoais(question));
    const { resposta: result } = await this.gerarValidado<AskResponseDTO>(
      projectId, userId, 'ASK', userPrompt, ASK_SCHEMA, (r) => validarAsk(r, structure));

    await this.logSafely({
      projectId,
      userId,
      mode: 'ASK',
      question,
      requestedHelpType: normalizeRequestedHelpType(result.requestedHelpType),
      questionCategory: result.questionCategory,
      response: result,
      affectedClassIds: result.affectedClassIds,
      structureSnapshot: structure,
      feedbackType: result.feedbackType,
      topic: topicFromQuestionCategory(result.questionCategory),
      structureSource: fromClient ? 'client' : 'saved',
      unsavedChanges,
      projectVersionId: await this.repository.latestVersionId(projectId).catch(() => null),
    });

    return result;
  }

  async review(projectId: string, userId: string): Promise<ReviewResponseDTO> {
    const structure = await this.getProjectStructure(projectId);
    const userPrompt = buildReviewPrompt(structure);
    const { resposta: result } = await this.gerarValidado<ReviewResponseDTO>(
      projectId, userId, 'REVIEW', userPrompt, REVIEW_SCHEMA, (r) => validarReview(r, structure));

    // Agregar todos os IDs de classes afetadas dos findings
    const allAffectedIds = Array.from(new Set(
      (result.findings || []).flatMap(f => f.affectedClassIds || [])
    ));

    await this.logSafely({
      projectId,
      userId,
      mode: 'REVIEW',
      question: null,
      response: result,
      affectedClassIds: allAffectedIds,
      structureSnapshot: structure,
    });

    return result;
  }

  /**
   * Guardrail de saída: chama o LLM com o esquema de resposta, interpreta o JSON e valida as regras.
   * Se a resposta vier fora do formato ou das regras, tenta mais uma vez; se falhar de novo, registra a
   * falha (para os indicadores de viabilidade da Etapa 4) e lança erro (o controller responde 502).
   */
  private async gerarValidado<T>(
    projectId: string, userId: string, mode: 'ASK' | 'REVIEW', userPrompt: string, schema: object,
    validar: (r: unknown) => { resposta: any; idsRemovidos: string[] },
  ): Promise<{ resposta: T; idsRemovidos: string[] }> {
    const provider = getLLMProvider();
    let ultimoErro = '';
    for (let tentativa = 1; tentativa <= 2; tentativa++) {
      try {
        const raw = await provider.generate(TUTOR_SYSTEM_KNOWLEDGE, userPrompt, schema);
        const v = validar(safeParseJson<unknown>(raw));
        if (v.idsRemovidos.length) console.warn('[tutor] ids de classe inexistentes retirados:', v.idsRemovidos);
        return v as { resposta: T; idsRemovidos: string[] };
      } catch (error: any) {
        ultimoErro = String(error?.message ?? error);
      }
    }
    await this.tutorRepository.logFailure({ projectId, userId, mode, reason: ultimoErro.slice(0, 500) })
      .catch((e) => console.error('[tutor] Falha ao registrar falha:', e));
    throw new Error('Resposta do tutor fora do formato após duas tentativas: ' + ultimoErro);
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
    questionCategory?: string;
    response: unknown;
    affectedClassIds?: string[];
    structureSnapshot: unknown;
    requestedHelpType?: string | null;
    feedbackType?: string;
    topic?: string;
    structureSource?: string;
    unsavedChanges?: boolean;
    projectVersionId?: string | null;
  }) {
    try {
      await this.tutorRepository.logInteraction(entry);
    } catch (error) {
      console.error('[tutor] Falha ao registrar log de interação:', error);
    }
  }
}
