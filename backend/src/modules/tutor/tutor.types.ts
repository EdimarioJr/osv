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

export interface AskRequestDTO {
  question: string;
  /** Estrutura da tela no momento da pergunta (inclui edições ainda não salvas). Opcional. */
  structure?: unknown;
}

/** Assunto da dúvida: os 4 da avaliação, mais abstração (só dúvida conceitual) e outro. */
export type QuestionTopic =
  | 'instanciacao'
  | 'heranca'
  | 'polimorfismo'
  | 'encapsulamento'
  | 'abstracao'
  | 'outro';

export interface AskResponseDTO {
  feedbackType: FeedbackType;
  questionCategory?: QuestionCategory;
  /** Tipo de ajuda que o estudante pediu (a PERGUNTA), diferente de feedbackType (a resposta). */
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

export interface ReviewResponseDTO {
  summary: string;
  findings: ReviewFinding[];
}
