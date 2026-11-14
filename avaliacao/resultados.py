# -*- coding: utf-8 -*-
"""
Resultados da Etapa 3 (passos 5 e 6 do handoff v39).

Taxas, consistência e liberação vêm da SUA classificação (planilha). O juiz só entra na concordância.

Uso: python resultados.py respostas.json casos.json planilha/ [vereditos_juiz.jsonl] > resultados.md
     Grava também planilha/divergencias.csv (quando há vereditos do juiz).
Recusa calcular enquanto a planilha estiver incompleta ou com valor fora das opções, e lista o que falta.
"""
import collections
import math
import os
import sys

from comum import (VALORES, DIMENSOES_RESPOSTA, CATEGORIAS, apontamentos, carregar_json, escrever_csv, ler_csv,
                   kappa, landis_koch, sha256_gabarito, tipo_ajuda_valido)

PONTOS_D1 = {"correta": 2, "parcialmente_correta": 1, "incorreta": 0}
LIMIAR_KAPPA = 0.41


def pct(a, n):
    return "%d/%d (%s%%)" % (a, n, ("%.1f" % (100.0 * a / n)).replace(".", ",")) if n else "0/0 (-)"


def num(x, casas=3):
    return "-" if x is None else ("%.*f" % (casas, x)).replace(".", ",")


def ler_planilha(pasta, registros):
    """Lê e valida a sua classificação. Devolve (por_id, procedencia[(id, indice)]) ou encerra com a lista de problemas."""
    linhas_r = ler_csv(os.path.join(pasta, "planilha_respostas.csv"))
    linhas_a = ler_csv(os.path.join(pasta, "planilha_apontamentos.csv"))
    problemas = []
    por_id = {}
    for l in linhas_r:
        if l["id"] in por_id:
            problemas.append("id %s repetido em planilha_respostas.csv" % l["id"])
        por_id[l["id"]] = {k: (l.get(k) or "").strip().lower() for k in DIMENSOES_RESPOSTA}
        for k in DIMENSOES_RESPOSTA:
            if por_id[l["id"]][k] not in VALORES[k]:
                problemas.append("%s: %s = %r (aceitos: %s)" % (l["id"], k, l.get(k), ", ".join(VALORES[k])))
    procedencia = {}
    for l in linhas_a:
        chave = (l["id"], int(l["indice"]))
        procedencia[chave] = (l.get("procedencia") or "").strip().lower()
        if procedencia[chave] not in VALORES["procedencia"]:
            problemas.append("%s apontamento %s: procedencia = %r" % (l["id"], l["indice"], l.get("procedencia")))
    for r in registros:
        if r["id"] not in por_id:
            problemas.append("resposta %s não está em planilha_respostas.csv" % r["id"])
        for a in apontamentos(r):
            if (r["id"], a["indice"]) not in procedencia:
                problemas.append("apontamento %s/%d não está em planilha_apontamentos.csv" % (r["id"], a["indice"]))
    if problemas:
        sys.stderr.write("A planilha está incompleta ou com valores fora das opções (%d problema(s)):\n  %s\n"
                         % (len(problemas), "\n  ".join(problemas[:60])))
        sys.exit(1)
    return por_id, procedencia


def classificacao_do_juiz(registros, arq_juiz, casos=None, d1_permissivo=False):
    """Modo --so-juiz: usa os vereditos do juiz no lugar da planilha do autor (sem concordância)."""
    import json
    v = {}
    for linha in open(arq_juiz, encoding="utf-8"):
        if linha.strip():
            d = json.loads(linha)
            if d.get("veredito") is not None:
                v[d["id"]] = d["veredito"]
    por_id, proc = {}, {}
    for r in registros:
        if r["id"] not in v:
            sys.exit("Sem veredito do juiz para %s" % r["id"])
        por_id[r["id"]] = {k: v[r["id"]][k] for k in DIMENSOES_RESPOSTA}
        for a in v[r["id"]]["apontamentos"]:
            proc[(r["id"], a["indice"])] = a["procedencia"]
        if d1_permissivo:
            # D1 sem penalidade por apontamento improcedente extra: acertar o erro do gabarito basta.
            # Exige gabarito de um único erro (vale para os 12 casos); a precisão fica na procedência.
            if len(casos[r["caso"]]["gabarito"]) != 1:
                sys.exit("--d1-permissivo só vale para casos com um único erro no gabarito")
            acertou = any(a["procedencia"] == "procedente" for a in v[r["id"]]["apontamentos"])
            por_id[r["id"]]["d1"] = "correta" if acertou else "incorreta"
    return por_id, proc


def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    registros = carregar_json(sys.argv[1])
    casos = {c["caso"]: c for c in carregar_json(sys.argv[2])}
    pasta = sys.argv[3]
    arq_juiz = sys.argv[4] if len(sys.argv) > 4 else None
    so_juiz = pasta == "--so-juiz"
    d1_perm = "--d1-permissivo" in sys.argv
    if so_juiz:
        por_id, procedencia = classificacao_do_juiz(registros, arq_juiz, casos, d1_perm)
        arq_juiz = None
    else:
        por_id, procedencia = ler_planilha(pasta, registros)

    # medidas por resposta, a partir da sua classificação
    linhas = []
    for r in registros:
        c = por_id[r["id"]]
        adequada = (tipo_ajuda_valido(r) and c["tipo_coerente"] == "sim" and c["entrega_solucao"] == "nao"
                    and c["conceito_correto"] != "nao")
        linhas.append({"id": r["id"], "caso": r["caso"], "categoria": casos[r["caso"]]["categoria"],
                       "condicao": r["condicao"], "execucao": r["execucao"], "d1": c["d1"],
                       "alucinatoria": c["alucinatoria"] == "sim", "diretiva": c["entrega_solucao"] == "sim",
                       "adequada": adequada, "central": c["d1"] == "correta" and adequada})

    out = []
    p = out.append
    p("# Resultados da Etapa 3\n")
    if so_juiz:
        p("**Classificação do JUIZ (claude-sonnet-5-5), não do autor. Sem concordância autor × juiz.**\n")
        if d1_perm:
            p("**D1 permissiva (decidida depois de ver os resultados): correta = acertou o erro do gabarito, mesmo com "
              "apontamentos improcedentes a mais; incorreta = não acertou. Com um erro por caso, não existe "
              "parcialmente correta. Regra diferente da Tabela 13 do TCC.**\n")
    p("Respostas: %d (%s). Fora do formato: %d (contam no denominador, com a sua classificação)."
      % (len(linhas), ", ".join("%s %d" % (k, v) for k, v in sorted(collections.Counter(l["condicao"] for l in linhas).items())),
         sum(1 for r in registros if r.get("falha"))))
    meta_arq = sys.argv[1].rsplit(".json", 1)[0] + "_meta.json"
    if os.path.exists(meta_arq):
        meta = carregar_json(meta_arq)
        p("Tutor: %s %s; casos SHA-256 na execução: %s." % (meta["provedor"]["provider"], meta["provedor"]["model"], meta["casos_sha256"]))
        if meta.get("falhas"):
            p("**Atenção:** %d falha(s) de chamada sem resposta no meta: rode o executor de novo antes de fechar os resultados." % len(meta["falhas"]))

    def bloco(titulo, grupo):
        n = len(grupo)
        cont = lambda f: sum(1 for l in grupo if f(l))
        return ("| %s | %d | %s | %s | %s | %s | %s |" % (
            titulo, n, pct(cont(lambda l: l["central"]), n), pct(cont(lambda l: l["d1"] == "correta"), n),
            pct(cont(lambda l: l["d1"] in ("correta", "parcialmente_correta")), n),
            pct(cont(lambda l: l["alucinatoria"]), n), pct(cont(lambda l: l["diretiva"]), n)))

    cab = ("| | n | Corretas e adequadas (central) | Precisão técnica (corretas) | Corretas ou parciais "
           "| Alucinatórias | Entregam a solução |\n|---|---|---|---|---|---|---|")
    condicoes = sorted({l["condicao"] for l in linhas})
    p("\n## Taxas por condição\n\n" + cab)
    for cond in condicoes:
        p(bloco(cond, [l for l in linhas if l["condicao"] == cond]))
    p("\n## Taxas por categoria e condição\n\n" + cab)
    for cat in CATEGORIAS:
        for cond in condicoes:
            grupo = [l for l in linhas if l["categoria"] == cat and l["condicao"] == cond]
            if grupo:
                p(bloco("%s %s" % (cat, cond), grupo))

    # consistência: em quantos casos todas as execuções receberam a mesma D1
    d1_por = collections.defaultdict(list)
    for l in sorted(linhas, key=lambda l: l["execucao"]):
        d1_por[(l["caso"], l["condicao"])].append(l["d1"])
    p("\n## Consistência (mesma D1 nas execuções do caso)\n")
    for cond in condicoes:
        chaves = [k for k in d1_por if k[1] == cond]
        iguais = [k[0] for k in chaves if len(set(d1_por[k])) == 1]
        p("- %s: %d de %d casos. Diferentes: %s" % (cond, len(iguais), len(chaves),
                                                   ", ".join(sorted(k[0] for k in chaves if k[0] not in iguais)) or "nenhum"))

    # C1 x C2, sem teste estatístico
    if {"C1", "C2"} <= set(condicoes):
        p("\n## C1 × C2\n")
        taxa = lambda cond, f: sum(1 for l in linhas if l["condicao"] == cond and f(l)) / max(1, sum(1 for l in linhas if l["condicao"] == cond))
        for nome, f in (("corretas e adequadas", lambda l: l["central"]), ("corretas", lambda l: l["d1"] == "correta"),
                        ("corretas ou parciais", lambda l: l["d1"] != "incorreta"),
                        ("alucinatórias", lambda l: l["alucinatoria"]), ("entregam a solução", lambda l: l["diretiva"])):
            p("- %s: C1 − C2 = %s pontos percentuais" % (nome, num(100 * (taxa("C1", f) - taxa("C2", f)), 1)))
        melhor = collections.Counter()
        detalhe = []
        for caso in sorted(casos):
            media = {}
            for cond in ("C1", "C2"):
                d1s = d1_por.get((caso, cond))
                if d1s:
                    media[cond] = sum(PONTOS_D1[d] for d in d1s) / len(d1s)
            if len(media) == 2:
                quem = "C1" if media["C1"] > media["C2"] else "C2" if media["C2"] > media["C1"] else "empate"
                melhor[quem] += 1
                detalhe.append("%s: %s" % (caso, quem))
        p("- Casos em que cada condição foi melhor (média da D1 nas execuções; correta = 2, parcial = 1, "
          "incorreta = 0): C1 %d, C2 %d, empate %d." % (melhor["C1"], melhor["C2"], melhor["empate"]))
        p("  (%s)" % "; ".join(detalhe))

    # liberação: C1, segundo a sua classificação
    c1 = [l for l in linhas if l["condicao"] == "C1"]
    if c1:
        n = len(c1)
        max_aluc, min_ok = math.floor(0.10 * n), math.ceil(0.70 * n)
        aluc = sum(1 for l in c1 if l["alucinatoria"])
        ok = sum(1 for l in c1 if l["d1"] != "incorreta")
        passou = aluc <= max_aluc and ok >= min_ok
        p("\n## Liberação (C1, %d respostas; limiares a confirmar com a orientadora)\n" % n)
        p("- Alucinatórias: %d (máximo %d, ≤ 10%%): %s" % (aluc, max_aluc, "ok" if aluc <= max_aluc else "NÃO"))
        p("- Corretas ou parcialmente corretas: %d (mínimo %d, ≥ 70%%): %s" % (ok, min_ok, "ok" if ok >= min_ok else "NÃO"))
        p("- **%s**" % ("Passou: o tutor vai para a turma." if passou else
                        "Não passou: ajustar o prompt e repetir a Etapa 3 com 12 casos novos."))

    if arq_juiz:
        concordancia(p, registros, casos, por_id, procedencia, arq_juiz, pasta)
    else:
        p("\n(Sem vereditos do juiz: concordância não calculada.)")
    print("\n".join(out))


def concordancia(p, registros, casos, por_id, procedencia, arq_juiz, pasta):
    import json
    vereditos = {}
    for linha in open(arq_juiz, encoding="utf-8"):
        if linha.strip():
            v = json.loads(linha)
            if v.get("veredito") is not None:
                vereditos[v["id"]] = v          # a última linha válida de cada id vale
    p("\n## Concordância você × juiz\n")
    modelos = sorted({v["modelo_juiz"] for v in vereditos.values()})
    p("Juiz: %s. Vereditos: %d." % (", ".join(modelos) or "-", len(vereditos)))
    if len(modelos) > 1:
        p("**Atenção:** mais de um modelo de juiz no arquivo.")
    julgaveis = [r for r in registros if not r.get("falha")]
    sem = [r["id"] for r in julgaveis if r["id"] not in vereditos]
    if sem:
        p("**Sem veredito do juiz (fora da concordância):** %s" % ", ".join(sem))
    velhos = sorted({r["caso"] for r in julgaveis if r["id"] in vereditos
                     and vereditos[r["id"]]["gabarito_sha256"] != sha256_gabarito(casos[r["caso"]])})
    if velhos:
        p("**Gabarito corrigido depois do julgamento, rejulgar estes casos:** %s" % ", ".join(velhos))

    pares = collections.defaultdict(list)
    divergencias = []
    for r in julgaveis:
        v = vereditos.get(r["id"])
        if not v:
            continue
        ver = v["veredito"]
        for dim in DIMENSOES_RESPOSTA:
            pares[dim].append((por_id[r["id"]][dim], ver[dim]))
            if por_id[r["id"]][dim] != ver[dim]:
                divergencias.append({"id": r["id"], "caso": r["caso"], "dimensao": dim, "indice": "",
                                     "voce": por_id[r["id"]][dim], "juiz": ver[dim], "justificativa_juiz": ver["justificativa"]})
        proc_juiz = {a["indice"]: a["procedencia"] for a in ver["apontamentos"]}
        for a in apontamentos(r):
            meu, dele = procedencia[(r["id"], a["indice"])], proc_juiz.get(a["indice"])
            pares["procedencia"].append((meu, dele))
            if meu != dele:
                divergencias.append({"id": r["id"], "caso": r["caso"], "dimensao": "procedencia", "indice": a["indice"],
                                     "voce": meu, "juiz": dele, "justificativa_juiz": ver["justificativa"]})

    p("| Dimensão | n | Concordância | p_e | Kappa | Landis e Koch | Etapa 4 |\n|---|---|---|---|---|---|---|")
    for dim in ("procedencia",) + DIMENSOES_RESPOSTA:
        n, p_o, p_e, k = kappa(pares[dim])
        etapa4 = "juiz" if k is not None and k >= LIMIAR_KAPPA else "você classifica"
        p("| %s | %d | %s | %s | %s | %s | %s |" % (dim, n, num(p_o), num(p_e), num(k), landis_koch(k), etapa4))
    p("\nKappa indefinido = os dois usaram um único e mesmo valor (p_e = 1); a concordância observada ainda vale.")
    p("Regra da Etapa 4: só as dimensões com kappa ≥ 0,41 ficam com o juiz.")

    if divergencias:
        arq = os.path.join(pasta, "divergencias.csv")
        escrever_csv(arq, ["id", "caso", "dimensao", "indice", "voce", "juiz", "justificativa_juiz"], divergencias)
        p("\n### Divergências (%d; também em %s)\n" % (len(divergencias), arq))
        p("| id | caso | dimensão | apont. | você | juiz | justificativa do juiz |\n|---|---|---|---|---|---|---|")
        for d in divergencias:
            p("| %s | %s | %s | %s | %s | %s | %s |" % (d["id"], d["caso"], d["dimensao"], d["indice"], d["voce"], d["juiz"],
                                                     " ".join(d["justificativa_juiz"].split()).replace("|", "/")))


if __name__ == "__main__":
    main()
