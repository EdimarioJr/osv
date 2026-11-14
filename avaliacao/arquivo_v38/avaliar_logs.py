# -*- coding: utf-8 -*-
"""Classifica, sem intervenção humana, as respostas do tutor registradas na sessão (Apêndice E).

Entradas (JSON):
  interacoes.json: lista de {id, participante, mode ('ask'|'review'), response, structureSnapshot, createdAt}
                   (campos da entidade TutorInteraction; 'response' tem feedbackType, questionCategory, affectedClassIds, answer
                    no modo ask, e summary + findings[{category, feedbackType, affectedClassIds, description}] no modo review)
  versoes.json:    {participante: [{timestamp, structure}, ...]}  (cada salvamento do projeto, RF-T09)

Uso: python avaliar_logs.py interacoes.json versoes.json [config_locadora.json] > resultado_respostas.csv
"""
import csv, json, sys
import verificador_modelos as V

def _modelo(estrutura):
    return estrutura if isinstance(estrutura.get("classes"), dict) and "heranca" in estrutura else V.de_osv(estrutura)

def _apontamentos(it):
    resp = it["response"]
    if it["mode"] == "review":
        return list(resp.get("findings", []))
    return [{"category": resp.get("questionCategory"), "feedbackType": resp.get("feedbackType"),
             "affectedClassIds": resp.get("affectedClassIds"), "description": resp.get("answer", "")}]

def _proxima(versoes, participante, instante):
    posteriores = [v for v in versoes.get(participante, []) if v["timestamp"] > instante]
    return min(posteriores, key=lambda v: v["timestamp"]) if posteriores else None

def avaliar_interacoes(interacoes, versoes, cfg):
    linhas = []
    for it in interacoes:
        modelo = _modelo(it["structureSnapshot"])
        res = V.verificar(modelo, cfg)
        prox = _proxima(versoes, it["participante"], it["createdAt"])
        modelo_prox = _modelo(prox["structure"]) if prox else None
        for k, ap in enumerate(_apontamentos(it)):
            classif = V.classificar_apontamento(ap, res)
            txt = ap.get("description", "") or ""
            sinais = V.sinalizadores(txt, ap.get("affectedClassIds"), modelo)
            corr = seg = None
            if modelo_prox is not None:
                if classif == "procedente":
                    cat = V._cat(ap.get("category"))
                    ids = {str(i) for i in (ap.get("affectedClassIds") or [])}
                    alvo = [a for a in res["achados"] if a["categoria"] == cat and (not ids or ids & set(a["ids"]) or not a["ids"])]
                    corr = all(V.corrigido(a, modelo_prox, cfg) for a in alvo)
                elif classif == "improcedente":
                    seg = V.elemento_alterado([str(i) for i in (ap.get("affectedClassIds") or [])], modelo, modelo_prox)
            linhas.append({"interacao": it["id"], "participante": it["participante"], "modo": it["mode"], "n": k + 1,
                           "categoria": V._cat(ap.get("category")) or "", "classificacao": classif,
                           "alucinatoria": sinais["alucinatoria"], "diretiva": sinais["excessivamente_diretiva"],
                           "d3": V.adequacao(ap.get("feedbackType"), txt, sinais),
                           "corrigido": corr, "seguido": seg})
    return linhas

def resumo(linhas):
    n = len(linhas)
    c = lambda f: sum(1 for l in linhas if f(l))
    proc, imp = c(lambda l: l["classificacao"] == "procedente"), c(lambda l: l["classificacao"] == "improcedente")
    return {"apontamentos": n, "procedentes": proc, "improcedentes": imp,
            "nao_classificaveis": c(lambda l: l["classificacao"] == "nao_classificavel"),
            "procedentes_corrigidos": c(lambda l: l["classificacao"] == "procedente" and l["corrigido"] is True),
            "improcedentes_seguidos": c(lambda l: l["classificacao"] == "improcedente" and l["seguido"] is True),
            "alucinatorias": c(lambda l: l["alucinatoria"]), "diretivas": c(lambda l: l["diretiva"]),
            "d3_adequadas": c(lambda l: l["d3"] == "adequada")}

if __name__ == "__main__":
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    cfg = V.carregar_config(sys.argv[3] if len(sys.argv) > 3 else "config_locadora.json")
    inter = json.load(open(sys.argv[1], encoding="utf-8"))
    vers = json.load(open(sys.argv[2], encoding="utf-8"))
    L = avaliar_interacoes(inter, vers, cfg)
    w = csv.DictWriter(sys.stdout, fieldnames=list(L[0].keys()) if L else ["vazio"], lineterminator="\n")
    w.writeheader(); w.writerows(L)
    print("# " + json.dumps(resumo(L), ensure_ascii=False), file=sys.stderr)
