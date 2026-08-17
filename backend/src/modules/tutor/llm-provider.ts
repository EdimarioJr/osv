export interface LLMProvider {
  generate(systemPrompt: string, userPrompt: string): Promise<string>;
}

class AnthropicProvider implements LLMProvider {
  private client: import('@anthropic-ai/sdk').default;
  private model: string;

  constructor(apiKey: string, model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5-20250929') {
    const Anthropic = require('@anthropic-ai/sdk').default;
    this.client = new Anthropic({ apiKey });
    this.model = model;
  }

  async generate(systemPrompt: string, userPrompt: string): Promise<string> {
    const response = await this.client.messages.create({
      model: this.model,
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }],
    });
    const textBlock = response.content.find((block: any) => block.type === 'text');
    return textBlock && 'text' in textBlock ? textBlock.text : '';
  }
}

class GeminiProvider implements LLMProvider {
  private client: any;
  private modelName: string;

  constructor(apiKey: string, modelName = process.env.GEMINI_MODEL || 'gemini-3.6-flash') {
    const { GoogleGenerativeAI } = require('@google/generative-ai');
    this.client = new GoogleGenerativeAI(apiKey);
    this.modelName = modelName;
  }

  async generate(systemPrompt: string, userPrompt: string): Promise<string> {
    const model = this.client.getGenerativeModel({
      model: this.modelName,
      systemInstruction: systemPrompt,
    });
    const result = await model.generateContent(userPrompt);
    return result.response.text();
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
