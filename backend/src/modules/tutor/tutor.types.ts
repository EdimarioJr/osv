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

export interface AskRequestDTO {
  question: string;
}

export interface AskResponseDTO {
  feedbackType: FeedbackType;
  answer: string;
}

export interface ReviewFinding {
  category: ErrorCategory;
  feedbackType: FeedbackType;
  location: string;
  description: string;
}

export interface ReviewResponseDTO {
  summary: string;
  findings: ReviewFinding[];
}
