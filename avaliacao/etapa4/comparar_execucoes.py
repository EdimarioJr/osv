# -*- coding: utf-8 -*-
"""
Concordância entre execuções do juiz da Etapa 4: proporção de vereditos iguais (sem kappa).
Dimensões: procedência e corrigido (por apontamento); alucinação, entrega da solução, conceito e tipo (por resposta).
Só entram interações válidas nas duas execuções (coletar.ler). Sai só id, código P, modo e categorias.

Uso: python comparar_execucoes.py [A:B ...] > comparacao_execucoes.md
     (padrão: api_run1:api_run2 e api_run1:run1, esta à parte, para ver se o canal API x subagentes mudou algo)
"""
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
os.chdir(AQUI)
sys.path.insert(0, AQUI)
from coletar import ler  # noqa: E402

POR_APONTAMENTO = [("procedencia", "Procedência"), ("corrigido", "Corrigido")]
POR_RESPOSTA = [("alucinatoria", "Alucinação"), ("entrega_solucao", "Entrega da solução"),
                ("conceito_correto", "Conceito"), ("tipo_coerente", "Tipo de ajuda")]


def pct(a, n):
    return "%.1f%%" % (100.0 * a / n) if n else "—"


def comparar(a, b, sessao):
    oa, ra = ler(a)
    ob, rb = ler(b)
    ids = sorted(set(oa) & set(ob))
    modo = {x["id"]: x["modo"] for x in sessao["interacoes"]}
    P = {x["id"]: x["P"] for x in sessao["interacoes"]}
    grupos = {"Todas": ids, "ask": [i for i in ids if modo[i] == "ask"], "review": [i for i in ids if modo[i] == "review"]}
    linhas, div = [], []
    for chave, nome in POR_APONTAMENTO:
        res = {}
        for g, gids in grupos.items():
            n = iguais = 0
            for i in gids:
                for xa, xb in zip(oa[i]["apontamentos"], ob[i]["apontamentos"]):
                    n += 1
                    iguais += xa[chave] == xb[chave]
                    if g == "Todas" and xa[chave] != xb[chave]:
                        div.append((i, "%s ap. %d" % (nome, xa["indice"]), xa[chave], xb[chave]))
            res[g] = (iguais, n)
        linhas.append((nome + " (por apontamento)", res))
    for chave, nome in POR_RESPOSTA:
        res = {}
        for g, gids in grupos.items():
            res[g] = (sum(oa[i][chave] == ob[i][chave] for i in gids), len(gids))
        div += [(i, nome, oa[i][chave], ob[i][chave]) for i in ids if oa[i][chave] != ob[i][chave]]
        linhas.append((nome, res))

    p = print
    p("## %s × %s\n" % (a, b))
    p("- Interações válidas nas duas: %d (inválidas em %s: %s; em %s: %s)\n"
      % (len(ids), a, [i for i, _ in ra] or "nenhuma", b, [i for i, _ in rb] or "nenhuma"))
    p("| Dimensão | Todas | Pontual (ask) | Avaliação (review) |")
    p("|---|---|---|---|")
    for nome, res in linhas:
        p("| %s | %s |" % (nome, " | ".join("%d/%d (%s)" % (x, n, pct(x, n)) for x, n in
                                          (res["Todas"], res["ask"], res["review"]))))
    p("\n### Divergências (%d)\n" % len(div))
    if div:
        p("| id | P | modo | dimensão | %s | %s |" % (a, b))
        p("|---|---|---|---|---|---|")
        for i, d, va, vb in sorted(div):
            p("| %s | %s | %s | %s | %s | %s |" % (i, P[i], modo[i], d, va, vb))
    else:
        p("Nenhuma.")
    p("")


def main():
    pares = [x.split(":") for x in sys.argv[1:]] or [["api_run1", "api_run2"], ["api_run1", "run1"]]
    sessao = json.load(open("sessao.json", encoding="utf-8"))
    print("# Etapa 4: concordância entre execuções do juiz\n")
    print("Medida: proporção de vereditos iguais (sem kappa). run1/run2 = execuções antigas por subagentes do "
          "Claude Code; api_run1/api_run2 = API da Anthropic.\n")
    for a, b in pares:
        comparar(a, b, sessao)


if __name__ == "__main__":
    main()
