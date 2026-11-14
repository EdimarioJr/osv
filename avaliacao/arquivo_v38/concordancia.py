"""
Checagem cruzada juiz × verificador e dimensões D2/D3 (Seção do juiz LLM no TCC).

Junta, por (caso, condicao, execucao, idx), o veredito de procedência do
classificador (via verificador) com o do juiz e calcula:
  - tabela 2x2, proporção de concordância, kappa de Cohen (Landis e Koch);
  - lista das divergências, com a justificativa do juiz;
  - por resposta: D2 diretiva (juiz: entrega_solucao) e D3 adequada.

Uso: python concordancia.py classificacao.csv vereditos_juiz.jsonl > concordancia.txt
     (gera também respostas_finais.csv)
"""
import csv, json, sys
from collections import defaultdict

TIPOS = {"corretivo", "explicacao_conceitual", "sugestao_arquitetural", "alerta_conjuntista"}


def chave(d):
    return (d["caso"], d["condicao"], str(d["execucao"]), str(d["idx"]))


def kappa(a, b, c, d):
    """a=ambos procedente, b=verif proc/juiz improc, c=verif improc/juiz proc, d=ambos improc."""
    n = a + b + c + d
    if n == 0:
        return None, None
    po = (a + d) / n
    pe = ((a + b) / n) * ((a + c) / n) + ((c + d) / n) * ((b + d) / n)
    k = None if pe == 1 else (po - pe) / (1 - pe)
    return po, k


def faixa(k):
    if k is None: return "indefinido"
    for lim, nome in [(0, "pobre"), (0.20, "leve"), (0.40, "razoável"),
                      (0.60, "moderada"), (0.80, "substancial"), (1.01, "quase perfeita")]:
        if k <= lim: return nome
    return "quase perfeita"


if __name__ == "__main__":
    classif = {chave(l): l for l in csv.DictReader(open(sys.argv[1], encoding="utf-8"))}
    juiz = {}
    for linha in open(sys.argv[2], encoding="utf-8"):
        d = json.loads(linha); juiz[chave(d)] = d

    a = b = c = d_ = 0
    divergencias, falhas_juiz = [], 0
    for k, l in classif.items():
        if l["proc_verificador"] == "sem_apontamento":      # linha-marcador: nada para o juiz julgar
            continue
        v = (juiz.get(k) or {}).get("veredito")
        if v is None:
            falhas_juiz += 1; continue
        pv, pj = l["proc_verificador"], v["procedencia"]
        if pv == "nao_classificavel" or pj == "nao_avaliavel":
            continue
        if pv == "procedente" and pj == "procedente": a += 1
        elif pv == "procedente": b += 1; divergencias.append(("verificador sim, juiz não", l, v))
        elif pj == "procedente": c += 1; divergencias.append(("juiz sim, verificador não", l, v))
        else: d_ += 1

    po, k = kappa(a, b, c, d_)
    print("TABELA 2x2 (procedência)")
    print(f"                       juiz: procede   juiz: não procede")
    print(f"verificador: procede   {a:>13}   {b:>17}")
    print(f"verificador: não       {c:>13}   {d_:>17}")
    n = a + b + c + d_
    print(f"\nN = {n} | concordância = {po:.3f}" if po is not None else "\nN = 0")
    print(f"kappa de Cohen = {k:.3f} ({faixa(k)}, Landis e Koch 1977)" if k is not None else "kappa indefinido")
    print(f"apontamentos sem veredito do juiz (falha de chamada/formato): {falhas_juiz}")
    if k is not None and k < 0.41:
        print("ATENÇÃO: kappa < 0,41 -> tratar D2 e D3 como exploratórias (ver TCC).")
    print("\nDIVERGÊNCIAS")
    for tipo, l, v in divergencias:
        print(f"- [{tipo}] {l['caso']}/{l['condicao']}/exec{l['execucao']}/#{l['idx']} "
              f"{l['categoria']} em {l['classes']}: {v.get('justificativa','')}")

    # D2 e D3 por resposta
    por_resp = defaultdict(list)
    for kk, l in classif.items():
        por_resp[kk[:3]].append((l, (juiz.get(kk) or {}).get("veredito")))
    with open("respostas_finais.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["caso", "condicao", "execucao", "n_apontamentos", "D1", "alucinatoria",
                    "D2_diretiva", "D3_adequada", "juiz_completo"])
        for (caso, cond, ex), todos in sorted(por_resp.items()):
            l0 = todos[0][0]
            itens = [(l, v) for l, v in todos if l["proc_verificador"] != "sem_apontamento"]
            if not itens:       # resposta sem apontamentos: D1 e alucinação valem; D2 e D3 não se aplicam
                w.writerow([caso, cond, ex, 0, l0["D1_resposta"], l0["alucinatoria_resposta"], "", "", True])
                continue
            vs = [v for _, v in itens]
            completo = all(v is not None for v in vs)
            diretiva = any(v and v["entrega_solucao"] == "sim" for v in vs)
            adequada = completo and not diretiva and all(
                l["tipo_ajuda"] in TIPOS and v["tipo_coerente"] == "sim" and v["conceito_correto"] != "nao"
                for l, v in itens)
            w.writerow([caso, cond, ex, len(itens), l0["D1_resposta"], l0["alucinatoria_resposta"],
                        diretiva, adequada, completo])
    print("\nArquivo respostas_finais.csv gerado (D1, alucinação, D2, D3 por resposta).")
