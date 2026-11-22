# Etapa 4 — sessão de 16/11/2026

Coloque esta pasta em `avaliacao/etapa4/`. Nada aqui tem nome ou e-mail: os participantes são P01 a P10.
Os CSV exportados do banco (com nomes, e-mails e hashes de senha) NÃO vão para o repositório; ponha-os em `dados/` só na sua máquina.

Ordem para refazer:
1. `EXCLUIR_EMAILS=seu@email python3 montar.py` — lê `dados/*.csv`, filtra 16/11, tira simulados e o autor, grava `sessao.json`.
2. `python3 rubrica.py` — confere os modelos finais contra o modelo de referência.
3. `python3 preparar_juiz.py` — grava `juiz/prompts/<id>.txt` (prompt da Etapa 4, SHA-256 fcc40693…).
4. Juiz: claude-sonnet-5-5, duas execuções (`juiz/run1`, `juiz/run2`), já feitas.
5. `python3 resultados_juiz.py run1` e `run2` — tabelas e concordância.
6. `python3 graficos.py` — figuras da Seção 5.6 (fig/) e estatisticas.json (IC de Wilson, bootstrap da SUS, alfa, Wilcoxon, Fisher, Spearman).
