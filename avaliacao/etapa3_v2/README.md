# Etapa 3, segunda execução (v2): enunciado do Apêndice A

Data de criação da pasta: 2026-11-22.

Insumos copiados da raiz de `avaliacao/`. O SHA-256 é do conteúdo com quebras de linha LF (o mesmo que o git guarda).

| Arquivo | SHA-256 |
|---|---|
| `enunciado.txt` | `2ba38adf7649cc02bae79eb1b44f0de9ecf7e6a2fcc617cd35678f422737b28a` |
| `modelo_referencia.json` | `4569ee483e16718629b58a20fff61d014843d04911797dd719bdc3d700efcd79` |
| `prompt_geracao.txt` | `2263369ea609e9cae022ac57f2b6c9805957e8096bdb30b28e9a6e69ddf28f4a` |

A execução anterior (enunciado sem `Locadora` no modelo de referência, 8 classes) está em `../etapa3_v1/`.

## Arquivos gerados

- `casos_gerados_bruto.json`, `casos.json`, `geracao_meta.json`: `python ../gerar_casos.py` (claude-opus-5-5).
- `revisao_casos.md`: `python ../revisar_casos.py casos.json modelo_referencia.json`.
- `respostas.json`, `respostas_meta.json`: `backend/src/scripts/etapa3.ts` (Gemini, 12 casos × 2 condições × 2 execuções).
- `vereditos_juiz.jsonl` (regra original de D1) e `vereditos_juiz_d1_permissivo.jsonl`: `../juiz.py`.
- `resultados_juiz*.md`, `concordancia_execucoes.md`, `RESUMO_etapa3_v2.md`.
