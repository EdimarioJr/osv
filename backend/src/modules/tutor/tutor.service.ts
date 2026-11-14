import { ProjectRepository } from '../project/project.repository';
import { getLLMProvider } from './llm-provider';
import { TUTOR_SYSTEM_KNOWLEDGE } from './knowledge-base';
import { TutorRepository } from './tutor.repository';
import {
  buildAskPrompt, buildReviewPrompt, safeParseJson, topicFromQuestionCategory, structureFingerprint, isStructureLike,
  normalizeRequestedHelpType,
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
    const provider = getLLMProvider();

    const userPrompt = buildAskPrompt(structure, question);

    const raw = await provider.generate(TUTOR_SYSTEM_KNOWLEDGE, userPrompt);
    const result = safeParseJson<AskResponseDTO>(raw);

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
    const provider = getLLMProvider();

    const userPrompt = buildReviewPrompt(structure);

    const raw = await provider.generate(TUTOR_SYSTEM_KNOWLEDGE, userPrompt);
    const result = safeParseJson<ReviewResponseDTO>(raw);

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
