# avaliacao/ — scripts de avaliação do tutor (TCC v38)

| Arquivo | O que é | No TCC |
|---|---|---|
| `verificador_modelos.py`, `config_locadora.json` | Verificador objetivo (regras R-INS/R-HER/R-POL/R-ENC; R-OUT informativas) e parâmetros da tarefa | Apêndice B |
| `verificador.py` | Interface `verificar(estrutura) -> [{"regra","categoria","classes"}]` usada pelos scripts (só regras que contam; `classes` = nomes) | Seção do verificador |
| `testes_verificador.py` | 42 testes sintéticos (gabarito por construção) | Apêndice B |
| `testar_adaptador.py` | Testes do adaptador `de_osv()` com o formato real de `Project.structure` do OSV | Seção do verificador |
| `avaliar_logs.py`, `avaliar_pasta.py` | Scripts antigos do pacote do verificador (avaliar_logs ainda tem D2/D3 por regras) | Apêndice C (a atualizar) |
| `classificar_respostas.py` | Classificador v2: procedência por apontamento, D1, alucinação por IDs | Apêndice C |
| `juiz.py`, `prompt_juiz.txt` | Juiz LLM (Claude) — procedência, entrega da solução, conceito, tipo de ajuda | Apêndice I |
| `concordancia.py` | Juiz × verificador: 2×2, concordância, kappa, divergências; D2/D3 por resposta | Seção do juiz |
| `enunciado.txt` | Enunciado da Locadora | Apêndice A |
| `casos_etapa3.json`, `casos_etapa3.sha256` | Os 20 casos da Etapa 3: **fixos**, escritos uma vez e congelados por SHA-256 (5 por categoria; isolado, combinado e limite; cada um é o modelo correto com 1 erro plantado; erros esperados escritos à mão). Não há gerador. | Apêndice D |
| `modelo_base_correto.json` | O modelo correto da locadora de que os casos derivam (0 erros no verificador) | Apêndice D |
| `apendice_d_casos.tex` | Linhas da tabela e texto do Apêndice D, produzidos uma vez a partir dos casos congelados | Apêndice D |
| `conferir_casos.py` | Verifica o hash dos casos e que o verificador acha exatamente os erros esperados de cada um | Apêndice D |
| `../backend/src/scripts/etapa3.ts` | Executor da Etapa 3 (C1 e C2 × 3 execuções) sobre a mesma camada do tutor; gera `respostas.json` e `respostas_meta.json` | Seção da Etapa 3 |
| `testar_classificador.py` | Testes do classificador com o verificador real e os casos | — |
| `exemplo/` | Verificador de mentira, respostas e vereditos de mentira para o teste rápido | — |
| `testar_exemplo.py` | Teste rápido da seção 7 do handoff (saída esperada: kappa 0,500) | — |

Verificador, classificador e concordância usam só a biblioteca padrão (Python 3.9+).
O juiz precisa de `pip install -r requirements.txt` e de `ANTHROPIC_API_KEY` no ambiente
(nunca em arquivo versionado).

## Testes
```bash
python testes_verificador.py      # 42 testes -> "0 teste(s) com falha"
python testar_adaptador.py        # formato do OSV -> "0 teste(s) com falha"
python testar_exemplo.py          # seção 7 do handoff -> 5 linhas OK
python testar_classificador.py    # classificador com o verificador real -> "0 teste(s) com falha"
python conferir_casos.py          # 20 casos x verificador -> "0 verificação(ões) com falha"
python juiz.py exemplo/respostas.json enunciado.txt --dry-run   # prompt do juiz, sem gastar API
```
O teste rápido não usa `PYTHONPATH=exemplo`: com o verificador real nesta pasta, o Python
importaria o real (a pasta do script vem antes do PYTHONPATH). `testar_exemplo.py` carrega o
de mentira explicitamente.

## Etapa 3, passo a passo
```bash
# 1. conferência dos casos (hash congelado + verificador): precisa terminar com "0 verificação(ões) com falha"
python conferir_casos.py

# 2. plano, sem custo (nenhuma chamada à API): mostra modelo, hashes dos prompts e um prompt de exemplo
cd ../backend
npx ts-node src/scripts/etapa3.ts ../avaliacao/casos_etapa3.json ../avaliacao/respostas.json

# 3. rodar as 120 respostas (20 casos x 3 execuções x C1 e C2); a chave vem do ambiente, nunca de arquivo
LLM_PROVIDER=gemini GEMINI_API_KEY=... npx ts-node src/scripts/etapa3.ts \
    ../avaliacao/casos_etapa3.json ../avaliacao/respostas.json --executar
```
O executor recusa `--executar` se o SHA-256 de `casos_etapa3.json` não for o de `casos_etapa3.sha256`: os casos
não podem mudar entre o TCC e a execução. O executor grava a cada chamada e retoma de onde parou. Falha de chamada (rede, limite) é refeita ao rodar de
novo; **JSON inválido ou formato errado não é refeito**: conta como resultado do tutor e fica em
`respostas_meta.json` (campo `falhas`), que também registra modelo, parâmetros, data e SHA-256 dos prompts
e dos casos. Respostas com falha não entram em `respostas.json`: some-las ao denominador ao relatar as taxas.
Sem `LLM_PROVIDER=gemini` o executor recusa (o TCC descreve o Gemini).

## Fluxo da avaliação
```bash
python classificar_respostas.py respostas.json > classificacao.csv
python juiz.py respostas.json enunciado.txt > vereditos_juiz.jsonl      # requer ANTHROPIC_API_KEY
python concordancia.py classificacao.csv vereditos_juiz.jsonl > concordancia.txt   # gera respostas_finais.csv
```
Formato de `respostas.json`: seção 5.1 do handoff de código v38 (na Etapa 4: `caso` = código do
participante, `condicao` = "E4", `execucao` = nº sequencial da interação).

## Classificador: o que mudou em relação ao rascunho do handoff
- **Resposta sem nenhum apontamento** (o tutor "não achou erro") gera uma linha-marcador
  (`proc_verificador = sem_apontamento`, `idx` vazio). Sem ela a resposta sumia do CSV e, num caso com erro
  plantado, a pior resposta possível ficava fora da conta do critério de liberação. `concordancia.py` ignora
  a marcadora no 2x2 e escreve D2/D3 em branco nessas respostas (`n_apontamentos = 0`).
- **Erro sem classe** (R-INS-01, contador de objetos errado): basta a categoria bater, qualquer que seja a
  classe citada pelo tutor. Antes, citar qualquer classe tornava o apontamento improcedente.

## Condição C2
O prompt de sistema é `TUTOR_BASELINE_SYSTEM_PROMPT` (`tutor.prompts.ts`), com o texto sugerido no guia. No
modo `review`, o prompt de usuário de C2 omite a frase que manda aplicar "as Seções 1 a 3 da base de
conhecimento fornecida" (C2 não tem base); o restante e o formato de saída são idênticos aos de C1.

## Juiz: o que mudou em relação ao rascunho do handoff
- **Sem `temperature`.** O SDK `anthropic` 2.x (API 2026-10-21) não aceita o parâmetro em nenhum
  modelo; com ele, toda chamada falharia e todos os vereditos sairiam vazios.
- **Modelo padrão `claude-sonnet-5-5`** (trocável por `JUIZ_MODELO`). O `claude-sonnet-4-5-20250929`
  do rascunho é desativado em 30/11/2026. O modelo usado fica gravado em cada linha da saída.
- Raciocínio estendido desligado (`thinking: between_tools`, só no Sonnet 5.5); `max_tokens` 1024.
- Recusa ou resposta cortada viram `erro` registrado; o juiz nunca troca de modelo no meio.

## Congelamento (antes da Etapa 3)
Depois do commit, registrar no TCC o hash e o commit:
```bash
shasum -a 256 verificador_modelos.py config_locadora.json verificador.py
git log -1 --format=%H -- verificador_modelos.py config_locadora.json verificador.py
```
Hashes em 12/11/2026 (iguais aos do pacote do CEP):
- `verificador_modelos.py` 325a0cd7e8b0f8b3fb42372cb15474855292ec9c4c964d185f2e424c3ea38c1f
- `config_locadora.json`  5e5f00297b031ac87a3db1d01e2da111bfe01459423f1247343811bd2b4b870e

## Pendências
- Conferir o adaptador com uma **exportação real** do OSV (contagens = contadores do OSV).
- Visibilidade: o editor visual grava atributos como texto livre `nome:Tipo`, sem campo de
  visibilidade. Sem prefixo digitado (`-`, `+`, `#`, `~`, `private`...), as regras R-ENC ficam
  "não avaliáveis". O formato `nome:Tipo:private` também não é lido como visibilidade.
- `exportar_etapa4.py` (seção 6 do handoff) ainda não existe.
- Os 20 casos estão congelados (SHA-256 em `casos_etapa3.sha256`, repetido em `apendice_d_casos.tex`). Se
  a revisão da orientadora mudar algum, isso só pode acontecer **antes da primeira execução**: reescrever o
  JSON, refazer `shasum -a 256 casos_etapa3.json > casos_etapa3.sha256`, rodar `conferir_casos.py` e refazer o
  `apendice_d_casos.tex`. `ajuda_esperada` e `erro_plantado` ficam no JSON para o Apêndice D, mas nenhum script
  os usa na pontuação.
- Em casos `ask`, o D1 é calculado contra todos os erros do verificador na estrutura (os casos têm 1 erro,
  ou 2 em HER-2 e 3 em ENC-3, ambos cobertos por 1 apontamento da categoria).
