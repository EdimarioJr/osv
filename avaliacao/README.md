# avaliacao/: Etapas 3 e 4 do TCC

Artefatos da avaliação descrita no TCC (Seção 4.10). Os resultados publicados no TCC vêm de duas pastas:

| Pasta | O que tem | No TCC |
|---|---|---|
| [`etapa3_v2/`](etapa3_v2/) | Avaliação técnica: enunciado, modelo de referência, prompt de geração, saída original do gerador, os 12 casos, as 48 respostas do tutor com os metadados da execução, os vereditos das duas execuções do juiz e os resultados | Seção 5.2; Apêndices A e C |
| [`etapa4/`](etapa4/) | Sessão com estudantes de 16/11/2026: scripts de montagem dos dados, rubrica, juiz pela API, resultados e figuras, **sem os dados dos participantes** | Seção 5.3; Apêndices D a F |

Resumo dos números da Etapa 3: [`etapa3_v2/RESUMO_etapa3_v2.md`](etapa3_v2/RESUMO_etapa3_v2.md).
Resultados complementares da Etapa 4: [`etapa4/RESULTADOS_etapa4_complementares.md`](etapa4/RESULTADOS_etapa4_complementares.md).

## Etapa 3 (`etapa3_v2/`)

Execução de 22/11/2026.

| Item | Valor |
|---|---|
| Gerador dos casos | `claude-opus-5-5`, uma chamada (`gerar_casos.py`); metadados em `geracao_meta.json` |
| Tutor | `gemini-3.6-flash`, saída estruturada, `maxOutputTokens` 8192; 12 casos × 2 condições × 2 execuções = 48 respostas |
| C1 | prompt de sistema = base de conhecimento (`backend/src/modules/tutor/knowledge-base.ts`), 14.697 caracteres, SHA-256 `e82d4b56…` (ver `respostas_meta.json`) |
| C2 | prompt de sistema mínimo, SHA-256 `904a2017…` |
| Juiz | `claude-sonnet-5-5` pela API (`juiz.py`), duas execuções |

Prompts do juiz (Apêndice G):

| Arquivo | Uso | SHA-256 |
|---|---|---|
| `prompt_juiz_etapa3_regra_original.txt` | 1ª execução (principal): `etapa3_v2/vereditos_juiz.jsonl` → `resultados_juiz.md` | `daa24042…` |
| `prompt_juiz_etapa3.txt` | 2ª execução (sensibilidade, regra permissiva de D1): `vereditos_juiz_d1_permissivo.jsonl` → `resultados_juiz_d1_permissivo.md` | `2c87cf32…` |

Para refazer (chaves só em variável de ambiente; `definir_chaves.ps1` as pede sem gravar em arquivo):

```bash
# Casos (na pasta etapa3_v2/); --dry-run mostra o envio sem chamar a API
python ../gerar_casos.py --dry-run
python ../revisar_casos.py casos.json modelo_referencia.json > revisao_casos.md

# Respostas do tutor (na pasta backend/); sem --executar só mostra o plano
LLM_PROVIDER=gemini GEMINI_API_KEY=... npx ts-node src/scripts/etapa3.ts \
    ../avaliacao/etapa3_v2/casos.json ../avaliacao/etapa3_v2/respostas.json --executar

# Juiz, as duas execuções (PowerShell)
& .\etapa3_v2\rodar_juiz.ps1

# Resultados e concordância entre as execuções do juiz (na pasta avaliacao/)
python resultados.py etapa3_v2/respostas.json etapa3_v2/casos.json --so-juiz etapa3_v2/vereditos_juiz.jsonl > etapa3_v2/resultados_juiz.md
python resultados.py etapa3_v2/respostas.json etapa3_v2/casos.json --so-juiz etapa3_v2/vereditos_juiz_d1_permissivo.jsonl --d1-permissivo > etapa3_v2/resultados_juiz_d1_permissivo.md
python concordancia_execucoes.py etapa3_v2/respostas.json etapa3_v2/vereditos_juiz.jsonl \
    etapa3_v2/vereditos_juiz_d1_permissivo.jsonl "regra original" "D1 permissivo" > etapa3_v2/concordancia_execucoes.md
```

## Etapa 4 (`etapa4/`)

Os CSV exportados do banco (nomes, e-mails, hashes de senha), `sessao.json`, os prompts com os modelos
dos participantes e o questionário ficam fora do git (ver `.gitignore`). Os participantes aparecem como P01 a P10.
A ordem para refazer está em [`etapa4/LEIA.md`](etapa4/LEIA.md). O juiz pela API (prompt
`etapa4/prompt_juiz_etapa4.txt`, SHA-256 `fcc40693…` do texto sem espaços nas pontas, como em `juiz_api.py`) roda com `etapa4/rodar_juiz_api.ps1` e grava
`juiz/api_run1` e `juiz/api_run2`. As figuras da Seção 5.3 estão em `etapa4/fig/`, geradas por `graficos.py`.

## Scripts compartilhados (raiz de `avaliacao/`)

| Arquivo | O que faz |
|---|---|
| `gerar_casos.py` | Gera os casos numa chamada à API da Anthropic |
| `revisar_casos.py` | Confere o formato dos casos e o que cada um muda em relação ao modelo de referência |
| `juiz.py` | Juiz da Etapa 3: uma chamada por resposta, com gabarito |
| `resultados.py` | Taxas, consistência, C1 × C2 e critério de liberação (`--so-juiz` usa os vereditos do juiz) |
| `concordancia_execucoes.py` | Proporção de vereditos iguais entre duas execuções do juiz |
| `comum.py` | Funções compartilhadas |
| `definir_chaves.ps1` | Pede as chaves de API só para a sessão do PowerShell |
| `requirements.txt` | `anthropic` (só o juiz e o gerador precisam) |

`enunciado.txt`, `modelo_referencia.json` e `prompt_geracao.txt` na raiz são idênticos às cópias em `etapa3_v2/`.

## Material anterior (não usado nos resultados do TCC)

- `etapa3_v1/`: primeira execução da Etapa 3, com outro enunciado (sem `Locadora` no modelo de referência)
  e a base de conhecimento anterior (12.393 caracteres), julgada por subagentes do Claude Code.
  Os arquivos `*_v2*` na raiz (`respostas_v2.json`, `resultados_juiz_v2.md`, `vereditos_v2_*.jsonl` etc.)
  são cópias idênticas dos desta pasta; `juiz_v2_a/`, `juiz_v2_b/` e `juiz_subagentes.py` são desse julgamento.
- `gerar_planilha.py` e `planilha/`: classificação humana às cegas prevista numa versão anterior do método,
  substituída pelo juiz.
- `arquivo_v38/`: pipeline anterior (verificador, classificador, 20 casos).
- `simulacao/`: ensaio com estudantes simulados, citado na Seção 4.10.
