import api from './axios';

export type FeedbackType =
  | 'corretivo'
  | 'explicacao_conceitual'
  | 'sugestao_arquitetural'
  | 'alerta_conjuntista';

export type ErrorCategory =
  | 'instanciacao'
  | 'heranca'
  | 'polimorfismo'
  | 'encapsulamento'
  | 'outro';

export type QuestionCategory =
  | 'duvida_instanciacao'
  | 'duvida_heranca'
  | 'duvida_polimorfismo'
  | 'duvida_encapsulamento'
  | 'duvida_abstracao'
  | 'duvida_associacao'
  | 'duvida_agregacao'
  | 'validacao_estrutura'
  | 'outro';

export interface AskTutorResponse {
  feedbackType: FeedbackType;
  questionCategory?: QuestionCategory;
  requestedHelpType?: FeedbackType | 'outro';
  affectedClassIds?: string[];
  answer: string;
}

export interface ReviewFinding {
  category: ErrorCategory;
  feedbackType: FeedbackType;
  affectedClassIds: string[];
  description: string;
  /** Pista de como corrigir, sem entregar a resposta (ausente em avaliações antigas). */
  hint?: string;
}

export interface ReviewProjectResponse {
  summary: string;
  findings: ReviewFinding[];
}

export async function askTutor(projectId: string, question: string, structure?: unknown): Promise<AskTutorResponse> {
  const response = await api.post(`/projects/${projectId}/tutor/ask`, { question, structure });
  return response.data;
}

export async function reviewProject(projectId: string): Promise<ReviewProjectResponse> {
  const response = await api.post(`/projects/${projectId}/tutor/review`, {});
  return response.data;
}

export interface TutorLogEntry {
  id: string;
  mode: 'ASK' | 'REVIEW';
  question: string | null;
  questionCategory?: QuestionCategory;
  response: AskTutorResponse | ReviewProjectResponse;
  affectedClassIds?: string[];
  structureSnapshot: unknown;
  /** Tipo de ajuda que o estudante PEDIU; feedbackType é o tipo dado na resposta. */
  requestedHelpType?: FeedbackType | 'outro' | null;
  feedbackType?: FeedbackType | null;
  /** Assunto da PERGUNTA do estudante. */
  topic?: 'instanciacao' | 'heranca' | 'polimorfismo' | 'encapsulamento' | 'abstracao' | 'outro' | null;
  structureSource?: 'client' | 'saved' | null;
  unsavedChanges?: boolean | null;
  projectVersionId?: string | null;
  createdAt: string;
  user: { id: string; name: string; email: string };
}

export async function getTutorLogs(projectId: string): Promise<TutorLogEntry[]> {
  const response = await api.get(`/projects/${projectId}/tutor/logs`);
  return response.data;
}
