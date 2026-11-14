# avaliacao/ — teste do tutor (TCC v39)

Não há verificador. O gabarito de cada caso vem da geração e da sua revisão; quem classifica as respostas
é você (planilha às cegas) e o juiz (Claude), e a concordância entre os dois é calculada.

| Arquivo | O que é | No TCC |
|---|---|---|
| `modelo_referencia.json` | Modelo correto da locadora no formato do OSV; todos os casos partem dele | Apêndice B |
| `enunciado.txt` | Enunciado da Locadora | Apêndice A |
| `prompt_geracao.txt` | Prompt exato de geração dos casos (instruções + enunciado + modelo de referência) | Apêndice B |
| `casos_gerados_bruto.json` | Saída original do gerador, sem nenhuma edição (registro) | Apêndice B |
| `casos.json` | Os 12 casos usados: começa igual ao bruto; recebe as correções da sua revisão | Apêndice D |
| `revisar_casos.py` → `revisao_casos.md` | Apoio à revisão: formato e o que mudou em cada caso em relação ao modelo de referência | — |
| `../backend/src/scripts/etapa3.ts` | Executor: 12 casos × C1/C2 × 2 execuções = 48 respostas, na mesma camada do tutor | Seção 4.11 |
| `gerar_planilha.py` | Planilha embaralhada (semente 2026) sem condição nem execução | Seção 5 |
| `juiz.py`, `prompt_juiz_etapa3.txt` | Juiz: uma chamada por resposta, com gabarito; o prompt é o do Apêndice I (a colar) | Apêndice I |
| `resultados.py` | Taxas, consistência, C1 × C2, liberação (sua classificação) e concordância você × juiz | Seção 5 |
| `comum.py` | Funções compartilhadas (valores aceitos, kappa, textos da planilha) | — |
| `arquivo_v38/` | Pipeline anterior (verificador, classificador, 20 casos, ensaio). Não é usado na v39 | — |

Só `juiz.py` precisa de pacote externo (`pip install -r requirements.txt`) e de `ANTHROPIC_API_KEY` no
ambiente. Chaves só em variável de ambiente, nunca em arquivo nem em commit.

## Passo a passo da Etapa 3

```bash
# 1. Revisar os 12 casos (você). Corrija ou descarte em casos.json e anote a decisão de cada um.
python revisar_casos.py > revisao_casos.md

# 2. Plano, sem custo; depois as 48 respostas (na pasta backend/)
npx ts-node src/scripts/etapa3.ts ../avaliacao/casos.json ../avaliacao/respostas.json
LLM_PROVIDER=gemini GEMINI_API_KEY=... npx ts-node src/scripts/etapa3.ts \
    ../avaliacao/casos.json ../avaliacao/respostas.json --executar

# 3. Sua classificação às cegas: preencha planilha/planilha_respostas.csv e planilha/planilha_apontamentos.csv
python gerar_planilha.py respostas.json casos.json enunciado.txt        # regras em planilha/LEIA_planilha.md

# 4. Juiz (cole antes o prompt do Apêndice I em prompt_juiz_etapa3.txt). Não abra a saída antes de terminar o passo 4.
python juiz.py respostas.json casos.json enunciado.txt --dry-run        # confere o prompt, sem API
python juiz.py respostas.json casos.json enunciado.txt --limite 3       # primeiro teste: confira o formato
python juiz.py respostas.json casos.json enunciado.txt                  # as demais (retoma de onde parou)

# 5. Resultados e decisão de liberação
python resultados.py respostas.json casos.json planilha vereditos_juiz.jsonl > resultados.md
```

## Decisões de implementação (para conferir)

- **id neutro**: cada resposta recebe um id aleatório (`r` + 6 hexadecimais), sem relação com a ordem das
  chamadas. Um id sequencial (r001, r002...) revelaria a condição pela ordem do laço.
- **Resposta fora do formato** (JSON inválido ou sem `findings`/`answer`) não é repetida: vira registro com
  `resposta = null`, entra na planilha para você classificar e conta no denominador. Não vai ao juiz e fica
  fora da concordância. Só a falha de chamada (rede, limite) é repetida.
- **Modo ask**: a resposta inteira é o apontamento 1 (categoria = `questionCategory`). Confira se é assim
  que o Apêndice I trata o modo ask.
- **Procedência** é por apontamento: vai numa segunda planilha (uma linha por apontamento), e o kappa da
  procedência é calculado sobre os pares de apontamentos.
- **Adequada (D3)** é calculada: tipo de ajuda entre os 4 do TCC, `tipo_coerente = sim`,
  `entrega_solucao = nao` e `conceito_correto` diferente de `nao`. Taxa central = D1 correta e adequada.
- **"Condição melhor por caso"** (C1 × C2): média da D1 nas 2 execuções (correta 2, parcial 1, incorreta 0).
- **Liberação**: alucinatórias ≤ piso(10% de n) e corretas ou parciais ≥ teto(70% de n); com n = 24, 2 e 17.
- **Correção de gabarito** depois da execução: edite `casos.json` e anote em `correcoes_gabarito.md`.
  Cada veredito guarda o hash
  do gabarito, e `resultados.py` lista os casos que precisam ser rejulgados.
- **Juiz**: o handoff pede `claude-sonnet-4-5-20250929` com temperatura 0. Dois problemas: esse modelo é
  desativado em 30/11/2026, e a Etapa 4 precisa do mesmo juiz cuja concordância foi medida; e a API atual
  (SDK `anthropic` 2.x) não aceita `temperature`. Por isso o padrão é `claude-sonnet-5-5`, sem temperatura,
  trocável por `JUIZ_MODELO`. O modelo fica gravado em cada veredito. Precisa ser registrado no TCC.

## Para o TCC

**Apêndice B (geração dos casos)**
- Prompt: `prompt_geracao.txt`, SHA-256 `46e5eab382ff36d4a20d470ecc1a6625ad9ff0a7903dbbe5a1477abdbecc7819`.
- Modelo de referência: `modelo_referencia.json`, SHA-256 `dbd36e4ef86c6df99533c5dd539687375205fc4344f2bec00b80212d4ccdd8c0`.
- Gerador: `claude-opus-5-5`, em 13/11/2026, rodando como subagente do Claude Code. O prompt foi passado por
  um invólucro de três frases: ler o arquivo, gravar só o JSON e informar o modelo. Temperatura: padrão da
  plataforma, não configurável no Claude Code (não é 0).
- Saída original: `casos_gerados_bruto.json`, SHA-256 `5a7818b9ecd177b0a6a3c97f647e968dbf4dbc0d03a9dd9535e36fd77a3df262`.

**Apêndice D**: a tabela dos 12 casos (modo, gabarito, ajuda esperada), depois da sua revisão.

**Seção 4.11**: prompt de C2 = `TUTOR_BASELINE_SYSTEM_PROMPT` em `backend/src/modules/tutor/tutor.prompts.ts`
("Você é um tutor de Programação Orientada a Objetos. Analise a estrutura do projeto e aponte erros
conceituais."). No modo review, o prompt de usuário de C2 omite a frase sobre "as Seções 1 a 3 da base
de conhecimento". Registre também o identificador do juiz efetivamente usado.

## Pendências

- Sua revisão dos 12 casos (sem congelamento obrigatório: o executor só grava o SHA-256 dos casos no meta).
- Colar o prompt do Apêndice I (Etapa 3) em `prompt_juiz_etapa3.txt`.
- Etapa 4: exportação, juiz sem gabarito (Apêndice I, seção 2) com "corrigido", amostra de 30. Ainda não
  implementada.
