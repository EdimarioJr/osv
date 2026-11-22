export interface LLMProvider {
  /**
   * `schema` (opcional): esquema JSON da resposta. No Gemini, ativa a saída estruturada
   * (responseMimeType application/json + responseSchema). Provedores sem esse recurso o ignoram;
   * em todos os casos a resposta é validada depois (validarAsk/validarReview).
   */
  generate(systemPrompt: string, userPrompt: string, schema?: object): Promise<string>;
  /** Identificação do provedor e dos parâmetros, para registrar nos resultados da Etapa 3. */
  describe(): { provider: string; model: string; maxOutputTokens: number; structuredOutput?: boolean };
  /** Detalhes da última chamada (motivo de término e uso de tokens), quando o provedor informa. */
  ultimoDetalhe?(): Record<string, unknown> | null;
}

// Limite de tokens de saída: 8192 nos dois provedores. O Gemini gasta parte do limite com raciocínio interno
// e, com 2048, as respostas saíam cortadas (JSON inválido). GEMINI_MAX_OUTPUT_TOKENS troca o valor do Gemini;
// o valor efetivo é gravado no meta da Etapa 3 e consta na tabela de parâmetros do TCC.
const MAX_OUTPUT_TOKENS = 8192;
const GEMINI_MAX_OUTPUT_TOKENS = Number(process.env.GEMINI_MAX_OUTPUT_TOKENS) || 8192;

class AnthropicProvider implements LLMProvider {
  private client: import('@anthropic-ai/sdk').default;
  private model: string;

  constructor(apiKey: string, model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5-20250929') {
    const Anthropic = require('@anthropic-ai/sdk').default;
    this.client = new Anthropic({ apiKey });
    this.model = model;
  }

  async generate(systemPrompt: string, userPrompt: string, _schema?: object): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: MAX_OUTPUT_TOKENS,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });
    const textBlock = response.content.find((block: any) => block.type === 'text');
    return textBlock && 'text' in textBlock ? textBlock.text : '';
  }

  describe() {
    return { provider: 'anthropic', model: this.model, maxOutputTokens: MAX_OUTPUT_TOKENS, structuredOutput: false };
  }
}

class GeminiProvider implements LLMProvider {
  private client: any;
  private modelName: string;
  private detalhe: Record<string, unknown> | null = null;

  constructor(apiKey: string, modelName = process.env.GEMINI_MODEL || 'gemini-3.6-flash') {
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    this.client = new GoogleGenerativeAI(apiKey);
    this.modelName = modelName;
  }

  async generate(systemPrompt: string, userPrompt: string, schema?: object): Promise<string> {
    const model = this.client.getGenerativeModel({
      model: this.modelName,
      systemInstruction: systemPrompt,
      generationConfig: {
        maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
        ...(schema ? { responseMimeType: 'application/json', responseSchema: schema as any } : {}),
      },
    });
    const result = await model.generateContent(userPrompt);
    this.detalhe = {
      finishReason: result.response.candidates?.[0]?.finishReason ?? null,
      usage: result.response.usageMetadata ?? null,
    };
    return result.response.text();
  }

  ultimoDetalhe() {
    return this.detalhe;
  }

  describe() {
    return { provider: 'gemini', model: this.modelName, maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS, structuredOutput: true };
  }
}

let cachedProvider: LLMProvider | null = null;

/**
 * Fábrica do provedor de LLM (camada de abstração descrita na Seção 4.3.1 do TCC).
 * Escolhe o provedor com base nas variáveis de ambiente disponíveis, o que permite trocar
 * de Claude para Gemini (ou vice-versa) sem alterar a lógica do tutor.
 */
export function getLLMProvider(): LLMProvider {
  if (cachedProvider) return cachedProvider;

  const configured = (process.env.LLM_PROVIDER || '').toLowerCase();
  const useGemini = configured === 'gemini' || (!configured && !process.env.ANTHROPIC_API_KEY && !!process.env.GEMINI_API_KEY);

  if (useGemini) {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('GEMINI_API_KEY não configurada. Defina-a no .env do backend.');
    }
    cachedProvider = new GeminiProvider(process.env.GEMINI_API_KEY);
    return cachedProvider;
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      'Nenhuma API key de LLM configurada. Defina ANTHROPIC_API_KEY (padrão) ou GEMINI_API_KEY ' +
      '(com LLM_PROVIDER=gemini) no .env do backend.'
    );
  }
  cachedProvider = new AnthropicProvider(process.env.ANTHROPIC_API_KEY);
  return cachedProvider;
}

/** Exposto para testes — permite resetar o provedor cacheado entre execuções. */
export function resetLLMProviderCache() {
  cachedProvider = null;
}
