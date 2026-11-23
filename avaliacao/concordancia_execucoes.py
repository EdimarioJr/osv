# -*- coding: utf-8 -*-
"""
Concordância entre duas execuções do juiz da Etapa 3 (ex.: regra original de D1 x regra permissiva).
Proporção de vereditos iguais, sem kappa, em seis dimensões:
  procedência (por apontamento), alucinação, entrega da solução, correção conceitual, coerência do tipo de
  ajuda e detecção do erro (D1 correta ou parcial x incorreta). D1 com os três valores sai como linha complementar.
Só entram respostas com veredito nas duas execuções (de cada id vale a última linha com veredito).

Uso: python concordancia_execucoes.py respostas.json vereditos_A.jsonl vereditos_B.jsonl [rótulo_A] [rótulo_B]
     > concordancia_execucoes.md
"""
import json
import os
import sys

from comum import carregar_json


def vereditos(arq):
    v = {}
    for linha in open(arq, encoding="utf-8"):
        if linha.strip():
            d = json.loads(linha)
            if d.get("veredito") is not None:
                v[d["id"]] = d
    return v


def d1_bin(x):
    return "detectou" if x in ("correta", "parcialmente_correta") else "nao_detectou"


DIMENSOES = [
    ("alucinatoria", "Alucinação", lambda v: v["alucinatoria"]),
    ("entrega_solucao", "Entrega da solução", lambda v: v["entrega_solucao"]),
    ("conceito_correto", "Correção conceitual", lambda v: v["conceito_correto"]),
    ("tipo_coerente", "Coerência do tipo de ajuda", lambda v: v["tipo_coerente"]),
    ("d1_bin", "Detecção do erro (D1 correta/parcial x incorreta)", lambda v: d1_bin(v["d1"])),
]


def pct(a, n):
    return "%.1f%%" % (100.0 * a / n) if n else "—"


def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    registros = carregar_json(sys.argv[1])
    arq_a, arq_b = sys.argv[2], sys.argv[3]
    rot_a = sys.argv[4] if len(sys.argv) > 4 else os.path.basename(arq_a)
    rot_b = sys.argv[5] if len(sys.argv) > 5 else os.path.basename(arq_b)
    va, vb = vereditos(arq_a), vereditos(arq_b)
    info = {r["id"]: r for r in registros}
    ids = [r["id"] for r in registros if r["id"] in va and r["id"] in vb]
    fora = [r["id"] for r in registros if r["id"] not in ids]

    linhas, divergencias = [], []
    grupos = {"Todas": ids, "C1": [i for i in ids if info[i]["condicao"] == "C1"],
              "C2": [i for i in ids if info[i]["condicao"] == "C2"]}

    # Procedência, por apontamento (pareado pelo índice).
    res = {}
    for g, gids in grupos.items():
        n = iguais = 0
        for i in gids:
            pa = {a["indice"]: a["procedencia"] for a in va[i]["veredito"]["apontamentos"]}
            pb = {a["indice"]: a["procedencia"] for a in vb[i]["veredito"]["apontamentos"]}
            for k in sorted(set(pa) & set(pb)):
                n += 1
                iguais += pa[k] == pb[k]
                if g == "Todas" and pa[k] != pb[k]:
                    divergencias.append((i, "procedência ap. %d" % k, pa[k], pb[k]))
        res[g] = (iguais, n)
    linhas.append(("Procedência (por apontamento)", res))

    for chave, nome, f in DIMENSOES + [("d1", "D1 com três valores (complementar)", lambda v: v["d1"])]:
        res = {}
        for g, gids in grupos.items():
            iguais = sum(f(va[i]["veredito"]) == f(vb[i]["veredito"]) for i in gids)
            res[g] = (iguais, len(gids))
            if g == "Todas" and chave != "d1_bin":
                divergencias += [(i, nome, f(va[i]["veredito"]), f(vb[i]["veredito"]))
                                 for i in gids if f(va[i]["veredito"]) != f(vb[i]["veredito"])]
        linhas.append((nome, res))

    p = print
    p("# Concordância entre as execuções do juiz (Etapa 3 v2)\n")
    p("- A: `%s` (prompt SHA-256 `%s`)" % (rot_a, next(iter(va.values()))["prompt_sha256"][:12] if va else "—"))
    p("- B: `%s` (prompt SHA-256 `%s`)" % (rot_b, next(iter(vb.values()))["prompt_sha256"][:12] if vb else "—"))
    p("- Respostas com veredito nas duas: %d de %d%s" % (len(ids), len(registros),
                                                          (" (fora: %s)" % ", ".join(fora)) if fora else ""))
    p("- Medida: proporção de vereditos iguais (sem kappa).\n")
    p("| Dimensão | Todas | C1 | C2 |")
    p("|---|---|---|---|")
    for nome, res in linhas:
        p("| %s | %s |" % (nome, " | ".join("%d/%d (%s)" % (a, n, pct(a, n)) for a, n in
                                          (res["Todas"], res["C1"], res["C2"]))))
    p("\n## Divergências\n")
    if not divergencias:
        p("Nenhuma.")
    else:
        p("| id | caso | condição | execução | dimensão | A | B |")
        p("|---|---|---|---|---|---|---|")
        for i, dim, a, b in sorted(divergencias, key=lambda x: (info[x[0]]["caso"], info[x[0]]["condicao"],
                                                                  info[x[0]]["execucao"], x[1])):
            r = info[i]
            p("| %s | %s | %s | %s | %s | %s | %s |" % (i, r["caso"], r["condicao"], r["execucao"], dim, a, b))


if __name__ == "__main__":
    main()
