# -*- coding: utf-8 -*-
"""
Juiz da Etapa 3 executado por subagentes do Claude Code (alternativa a juiz.py, sem ANTHROPIC_API_KEY).

  python juiz_subagentes.py preparar respostas.json casos.json enunciado.txt <pasta_trabalho>
      grava <pasta>/prompts/<id>.txt (prompt de sistema + prompt de usuário, SEM condição nem execução)
  python juiz_subagentes.py coletar respostas.json casos.json <pasta_trabalho> <modelo> [--saida vereditos_juiz.jsonl]
      valida <pasta>/saidas/<id>.json e grava as linhas no mesmo formato de juiz.py
      (as respostas inválidas ou ausentes são listadas; reexecute só essas)
O modelo é informado por você: grave o identificador que os subagentes relataram.
"""
import json, os, sys, time
from comum import apontamentos, carregar_json, sha256_gabarito, sha256_texto
import juiz


def preparar(registros, casos, enunciado, pasta):
    sistema = open(juiz.ARQ_PROMPT, encoding="utf-8").read()
    if juiz.MARCADOR in sistema:
        sys.exit("prompt_juiz_etapa3.txt sem o prompt do Apêndice I")
    os.makedirs(os.path.join(pasta, "prompts"), exist_ok=True)
    os.makedirs(os.path.join(pasta, "saidas"), exist_ok=True)
    n = 0
    for r in registros:
        if r.get("falha"):
            continue
        u = juiz.prompt_usuario(enunciado, casos[r["caso"]], r)
        with open(os.path.join(pasta, "prompts", r["id"] + ".txt"), "w", encoding="utf-8") as f:
            f.write("=== INSTRUÇÕES (prompt de sistema do juiz) ===\n%s\n\n=== ENTRADA (prompt de usuário) ===\n%s\n\n"
                    "=== SAÍDA ===\nResponda SOMENTE com o JSON pedido acima.\n" % (sistema.strip(), u))
        n += 1
    print("%d prompts em %s/prompts (prompt SHA-256 %s)" % (n, pasta, sha256_texto(sistema)))


def coletar(registros, casos, pasta, modelo, saida):
    sistema = open(juiz.ARQ_PROMPT, encoding="utf-8").read()
    ok, ruins = [], []
    for r in registros:
        if r.get("falha"):
            continue
        arq = os.path.join(pasta, "saidas", r["id"] + ".json")
        try:
            v = juiz.validar(open(arq, encoding="utf-8").read(), len(apontamentos(r)))
            ok.append({"id": r["id"], "caso": r["caso"], "modelo_juiz": modelo, "prompt_sha256": sha256_texto(sistema),
                       "gabarito_sha256": sha256_gabarito(casos[r["caso"]]), "veredito": v, "erro": None,
                       "tentativas": 1, "execucao": "subagente do Claude Code",
                       "data": time.strftime("%Y-%m-%dT%H:%M:%S%z")})
        except Exception as e:
            ruins.append((r["id"], str(e)[:120]))
    with open(saida, "w", encoding="utf-8") as f:
        for l in ok:
            f.write(json.dumps(l, ensure_ascii=False) + "\n")
    print("%d vereditos válidos em %s; %d inválidos ou ausentes" % (len(ok), saida, len(ruins)))
    for i, e in ruins:
        print("  ", i, e)


if __name__ == "__main__":
    cmd = sys.argv[1]
    regs = carregar_json(sys.argv[2]); casos = {c["caso"]: c for c in carregar_json(sys.argv[3])}
    if cmd == "preparar":
        preparar(regs, casos, open(sys.argv[4], encoding="utf-8").read(), sys.argv[5])
    else:
        s = sys.argv[sys.argv.index("--saida") + 1] if "--saida" in sys.argv else "vereditos_juiz.jsonl"
        coletar(regs, casos, sys.argv[4], sys.argv[5], s)
