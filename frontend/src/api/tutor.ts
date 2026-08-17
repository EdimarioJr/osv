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

export interface AskTutorResponse {
  feedbackType: FeedbackType;
  answer: string;
}

export interface ReviewFinding {
  category: ErrorCategory;
  feedbackType: FeedbackType;
  location: string;
  description: string;
}

export interface ReviewProjectResponse {
  summary: string;
  findings: ReviewFinding[];
}

export async function askTutor(projectId: string, question: string): Promise<AskTutorResponse> {
  const response = await api.post(`/projects/${projectId}/tutor/ask`, { question });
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
  response: AskTutorResponse | ReviewProjectResponse;
  structureSnapshot: unknown;
  createdAt: string;
  user: { id: string; name: string; email: string };
}

export async function getTutorLogs(projectId: string): Promise<TutorLogEntry[]> {
  const response = await api.get(`/projects/${projectId}/tutor/logs`);
  return response.data;
}
