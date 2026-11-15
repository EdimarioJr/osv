/**
 * Executor da Etapa 3 (avaliação técnica do tutor, TCC v39).
 *
 * Para cada caso de avaliacao/casos.json (12 casos), roda o tutor N vezes (padrão 2) em duas condições:
 *   C1  tutor completo: prompt de sistema = base de conhecimento (knowledge-base.ts);
 *   C2  linha de base: mesmo modelo, mesma estrutura, mesmo formato JSON de saída, mas prompt de
 *       sistema mínimo (TUTOR_BASELINE_SYSTEM_PROMPT), sem a base de conhecimento.
 * Usa a mesma camada do tutor da produção (provedor de LLM, prompts de usuário, interpretação do JSON).
 *
 * Gera respostas.json (um registro por resposta, seção 2 do handoff v39) e <saida>_meta.json (modelo,
 * parâmetros, data, SHA-256 dos prompts e dos casos, falhas de chamada). Não grava nenhuma chave de API.
 *
 * Cada registro tem um "id" neutro e aleatório (ex.: "r3fa9c1"), sem condição nem execução no nome e
 * sem relação com a ordem das chamadas: é o que permite a classificação às cegas (gerar_planilha.py).
 * Resposta com JSON inválido ou fora do formato também vira registro (resposta = null, campo "falha"):
 * é resultado do tutor, entra na planilha e conta no denominador.
 *
 * Sem --executar só mostra o plano (nenhuma chamada à API, nenhum custo).
 *
 * Uso (na pasta backend/):
 *   npx ts-node src/scripts/etapa3.ts ../avaliacao/casos.json ../avaliacao/respostas.json
 *   LLM_PROVIDER=gemini GEMINI_API_KEY=... npx ts-node src/scripts/etapa3.ts \
 *       ../avaliacao/casos.json ../avaliacao/respostas.json --executar
 *
 * Opções: --execucoes N | --condicoes C1,C2 | --casos HER-1,INS-2 | --pausa-ms N |
 *         --permitir-outro-provedor (o TCC descreve o Gemini; sem isto, outro provedor é recusado)
 * Se o arquivo de saída já existe, as execuções já feitas são puladas (retoma de onde parou).
 */
import { createHash, randomBytes } from 'crypto';
import * as fs from 'fs';
import { getLLMProvider } from '../modules/tutor/llm-provider';
import { TUTOR_SYSTEM_KNOWLEDGE } from '../modules/tutor/knowledge-base';
import {
  ASK_RESPONSE_FORMAT,
  REVIEW_RESPONSE_FORMAT,
  TUTOR_BASELINE_SYSTEM_PROMPT,
  buildAskPrompt,
  buildReviewPrompt,
  safeParseJson,
  ASK_SCHEMA, REVIEW_SCHEMA, validarAsk, validarReview,
} from '../modules/tutor/tutor.prompts';

type Condicao = 'C1' | 'C2';

interface Caso {
  caso: string;
  modo: 'ask' | 'review';
  pergunta: string | null;
  estrutura: unknown;
}

interface Registro {
  id: string;
  caso: string;
  condicao: Condicao;
  execucao: number;
  modo: 'ask' | 'review';
  estrutura: unknown;
  resposta: unknown;            // null quando a resposta veio com JSON inválido ou fora do formato
  falha?: { motivo: 'json' | 'formato'; detalhe: string };
  ids_removidos?: string[];   // ids de classe inexistentes retirados pela validação (o que o estudante veria)
  bruta: string;
  detalhe_provedor?: Record<string, unknown> | null;   // finishReason e tokens, quando o provedor informa
  data: string;
}

/** Falha de chamada (rede, limite da API): não é resultado do tutor; é refeita ao rodar de novo. */
interface Falha {
  caso: string;
  condicao: Condicao;
  execucao: number;
  motivo: 'chamada';
  detalhe: string;
}

const sha256 = (texto: string) => createHash('sha256').update(texto, 'utf-8').digest('hex');
const dormir = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function argumentos(argv: string[]) {
  const posicionais: string[] = [];
  const opcoes: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) {
      const nome = argv[i].slice(2);
      const proximo = argv[i + 1];
      if (proximo !== undefined && !proximo.startsWith('--') && ['execucoes', 'condicoes', 'casos', 'pausa-ms'].includes(nome)) {
        opcoes[nome] = proximo;
        i++;
      } else {
        opcoes[nome] = true;
      }
    } else {
      posicionais.push(argv[i]);
    }
  }
  return { posicionais, opcoes };
}

function gravar(caminho: string, dados: unknown) {
  const tmp = `${caminho}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(dados, null, 1) + '\n', 'utf-8');
  fs.renameSync(tmp, caminho);
}

async function main() {
  const { posicionais, opcoes } = argumentos(process.argv.slice(2));
  if (posicionais.length < 2) {
    console.error('Uso: etapa3.ts <casos.json> <respostas.json> [--executar] [--execucoes N] [--condicoes C1,C2] [--casos A,B]');
    process.exit(2);
  }
  const [caminhoCasos, caminhoSaida] = posicionais;
  const caminhoMeta = caminhoSaida.replace(/\.json$/, '') + '_meta.json';
  const executar = opcoes['executar'] === true;
  const execucoes = Number(opcoes['execucoes'] ?? 2);
  const pausa = Number(opcoes['pausa-ms'] ?? 0);
  const condicoes = String(opcoes['condicoes'] ?? 'C1,C2').split(',') as Condicao[];
  if (!Number.isInteger(execucoes) || execucoes < 1 || condicoes.some(c => c !== 'C1' && c !== 'C2')) {
    console.error('--execucoes deve ser inteiro >= 1 e --condicoes só aceita C1 e C2.');
    process.exit(2);
  }

  const textoCasos = fs.readFileSync(caminhoCasos, 'utf-8');
  // O hash dos casos é só registro (vai para o meta): não há congelamento obrigatório.
  const hashCasos = sha256(textoCasos);
  console.log(`SHA-256 dos casos: ${hashCasos}`);
  let casos: Caso[] = JSON.parse(textoCasos);
  if (opcoes['casos']) {
    const escolhidos = new Set(String(opcoes['casos']).split(','));
    casos = casos.filter(c => escolhidos.has(c.caso));
  }

  const registros: Registro[] = fs.existsSync(caminhoSaida) ? JSON.parse(fs.readFileSync(caminhoSaida, 'utf-8')) : [];
  const feitos = new Set(registros.map(r => `${r.caso}|${r.condicao}|${r.execucao}`));
  const idsUsados = new Set(registros.map(r => r.id));
  // JSON inválido e formato errado já estão em registros (resultado do tutor, não se repetem).
  // Só a falha de chamada (rede, limite da API) fica no meta e é refeita na retomada.
  const falhasAnteriores: Falha[] = (fs.existsSync(caminhoMeta) ? JSON.parse(fs.readFileSync(caminhoMeta, 'utf-8')).falhas ?? [] : [])
    .filter((f: Falha) => !feitos.has(`${f.caso}|${f.condicao}|${f.execucao}`));
  const novoId = () => {
    let id: string;
    do id = 'r' + randomBytes(3).toString('hex'); while (idsUsados.has(id));
    idsUsados.add(id);
    return id;
  };

  const fila: Array<{ caso: Caso; condicao: Condicao; execucao: number }> = [];
  for (let execucao = 1; execucao <= execucoes; execucao++)
    for (const caso of casos)
      for (const condicao of condicoes)
        if (!feitos.has(`${caso.caso}|${condicao}|${execucao}`)) fila.push({ caso, condicao, execucao });

  let info = { provider: '(não configurado)', model: '(não configurado)', maxOutputTokens: 0 };
  let provedor: ReturnType<typeof getLLMProvider> | null = null;
  try {
    provedor = getLLMProvider();
    info = provedor.describe();
  } catch (e: any) {
    if (executar) {
      console.error(`Provedor de LLM indisponível: ${e.message}`);
      process.exit(1);
    }
  }

  const prompts = {
    C1: { sistema_sha256: sha256(TUTOR_SYSTEM_KNOWLEDGE), sistema_caracteres: TUTOR_SYSTEM_KNOWLEDGE.length },
    C2: { sistema_sha256: sha256(TUTOR_BASELINE_SYSTEM_PROMPT), sistema_texto: TUTOR_BASELINE_SYSTEM_PROMPT },
    // formato de saída pedido no prompt de usuário (igual em C1 e C2)
    formato_ask_sha256: sha256(ASK_RESPONSE_FORMAT),
    formato_review_sha256: sha256(REVIEW_RESPONSE_FORMAT),
    esquema_ask_sha256: sha256(JSON.stringify(ASK_SCHEMA)),
    esquema_review_sha256: sha256(JSON.stringify(REVIEW_SCHEMA)),
  };

  console.log(`Casos: ${casos.length} | execuções por condição: ${execucoes} | condições: ${condicoes.join(', ')}`);
  console.log(`Total previsto: ${casos.length * execucoes * condicoes.length} | já feitos: ${registros.length} | a fazer: ${fila.length}`);
  if (fila.length === 0) console.log('Nada a fazer: todas as execuções pedidas já constam no arquivo de saída.');
  console.log(`Provedor: ${info.provider} | modelo: ${info.model} | maxOutputTokens: ${info.maxOutputTokens}`);
  console.log(`Prompt de sistema C1 (knowledge-base.ts) SHA-256: ${prompts.C1.sistema_sha256}`);
  console.log(`Prompt de sistema C2 SHA-256: ${prompts.C2.sistema_sha256}\n  "${TUTOR_BASELINE_SYSTEM_PROMPT}"`);
  console.log(`Formato de saída SHA-256: ask ${prompts.formato_ask_sha256} | review ${prompts.formato_review_sha256}`);

  if (!executar) {
    const amostra = fila[0];
    if (amostra) {
      const usuario = amostra.caso.modo === 'ask'
        ? buildAskPrompt(amostra.caso.estrutura, amostra.caso.pergunta ?? '')
        : buildReviewPrompt(amostra.caso.estrutura, amostra.condicao === 'C1');
      console.log(`\n--- Prompt de usuário de ${amostra.caso.caso}/${amostra.condicao} (modo ${amostra.caso.modo}) ---`);
      console.log(usuario.length > 2500 ? usuario.slice(0, 1200) + '\n[...]\n' + usuario.slice(-1200) : usuario);
    }
    console.log('\nPlano apenas: nenhuma chamada foi feita. Acrescente --executar para rodar (consome a API do provedor).');
    return;
  }

  if (info.provider !== 'gemini' && opcoes['permitir-outro-provedor'] !== true) {
    console.error(`O TCC descreve o Gemini, mas o provedor ativo é "${info.provider}". Defina LLM_PROVIDER=gemini ` +
      'ou acrescente --permitir-outro-provedor (e registre a mudança no TCC).');
    process.exit(1);
  }

  const meta = {
    etapa: 3,
    data_inicio: new Date().toISOString(),
    provedor: info,
    parametros_adicionais: 'temperatura e demais parâmetros de amostragem: padrão do provedor (o tutor de produção não os define)',
    prompts,
    casos_arquivo: caminhoCasos,
    casos_sha256: hashCasos,
    casos_congelados: false,
    casos_filtrados: opcoes['casos'] ? String(opcoes['casos']) : null,
    execucoes_por_condicao: execucoes,
    condicoes,
    total_previsto: casos.length * execucoes * condicoes.length,
    falhas: falhasAnteriores,
    total_registros: registros.length,
    respostas_fora_do_formato: registros.filter(r => r.falha).length,
    data_fim: null as string | null,
  };

  let n = 0;
  for (const item of fila) {
    n++;
    const rotulo = `[${n}/${fila.length}] ${item.caso.caso} ${item.condicao} exec ${item.execucao}`;
    const sistema = item.condicao === 'C1' ? TUTOR_SYSTEM_KNOWLEDGE : TUTOR_BASELINE_SYSTEM_PROMPT;
    const usuario = item.caso.modo === 'ask'
      ? buildAskPrompt(item.caso.estrutura, item.caso.pergunta ?? '')
      : buildReviewPrompt(item.caso.estrutura, item.condicao === 'C1');
    const semFalhaDeChamada = () => {
      meta.falhas = meta.falhas.filter(f => !(f.caso === item.caso.caso && f.condicao === item.condicao && f.execucao === item.execucao));
    };
    const registrar = (resposta: unknown, bruta: string, falha?: Registro['falha'], idsRemovidos: string[] = []) => {
      semFalhaDeChamada();
      registros.push({
        id: novoId(), caso: item.caso.caso, condicao: item.condicao, execucao: item.execucao, modo: item.caso.modo,
        estrutura: item.caso.estrutura, resposta, ...(falha ? { falha } : {}),
        ...(idsRemovidos.length ? { ids_removidos: idsRemovidos } : {}), bruta,
        detalhe_provedor: provedor!.ultimoDetalhe?.() ?? null, data: new Date().toISOString(),
      });
      const fr = (provedor!.ultimoDetalhe?.() as any)?.finishReason;
      console.log(`${rotulo}: ${falha ? `fora do formato (${falha.motivo}): ${falha.detalhe}` : 'ok'}${fr ? ` [finishReason ${fr}]` : ''}`);
    };

    // Só falha de transporte/limite é repetida; JSON inválido NÃO é repetido, para a taxa de
    // falha de formato do tutor aparecer nos resultados em vez de ser escondida por tentativas.
    let bruta: string | null = null;
    let erroChamada = '';
    for (let tentativa = 0; tentativa < 3 && bruta === null; tentativa++) {
      try {
        bruta = await provedor!.generate(sistema, usuario, item.caso.modo === 'ask' ? ASK_SCHEMA : REVIEW_SCHEMA);
      } catch (e: any) {
        erroChamada = String(e?.message ?? e);
        await dormir(2000 * 2 ** tentativa);
      }
    }
    if (bruta === null) {
      semFalhaDeChamada();
      meta.falhas.push({ caso: item.caso.caso, condicao: item.condicao, execucao: item.execucao, motivo: 'chamada', detalhe: erroChamada });
      console.log(`${rotulo}: FALHA de chamada (será refeita ao rodar de novo) ${erroChamada}`);
    } else {
      let resposta: unknown = null;
      let erroJson = '';
      try {
        resposta = safeParseJson<unknown>(bruta);
      } catch (e: any) {
        erroJson = String(e?.message ?? e);
      }
      // Mesma validação da produção (validarAsk/validarReview), mas SEM nova tentativa: a taxa de
      // respostas fora do formato aparece nos resultados (a produção tenta uma segunda vez).
      if (erroJson) {
        registrar(null, bruta, { motivo: 'json', detalhe: erroJson });
      } else {
        try {
          const v = item.caso.modo === 'ask' ? validarAsk(resposta, item.caso.estrutura) : validarReview(resposta, item.caso.estrutura);
          registrar(v.resposta, bruta, undefined, v.idsRemovidos);
        } catch (e: any) {
          registrar(null, bruta, { motivo: 'formato', detalhe: String(e?.message ?? e) });
        }
      }
    }
    meta.total_registros = registros.length;
    meta.respostas_fora_do_formato = registros.filter(r => r.falha).length;
    gravar(caminhoSaida, registros);     // grava a cada chamada: nada se perde se o processo cair
    gravar(caminhoMeta, meta);
    if (pausa > 0) await dormir(pausa);
  }

  meta.data_fim = new Date().toISOString();
  gravar(caminhoMeta, meta);
  console.log(`\nConcluído: ${registros.length}/${meta.total_previsto} respostas em ${caminhoSaida} ` +
    `(${meta.respostas_fora_do_formato} fora do formato, que contam como resultado do tutor).`);
  if (meta.falhas.length) console.log(`${meta.falhas.length} falha(s) de chamada em ${caminhoMeta}: rode de novo para refazê-las.`);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
