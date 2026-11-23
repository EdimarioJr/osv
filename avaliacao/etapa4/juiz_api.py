# -*- coding: utf-8 -*-
"""
Juiz da Etapa 4 pela API da Anthropic (o canal descrito no método e no TCLE).

Para cada juiz/prompts/I###.txt (gerado por preparar_juiz.py):
- separa os blocos "=== INSTRUÇÕES ... ===" e "=== ENTRADA ... ===";
- chama JUIZ_MODELO (padrão claude-sonnet-5-5) com system = instruções e
  user = entrada + "Responda SOMENTE com o JSON pedido acima.";
- max_tokens 4000, temperatura padrão, sem raciocínio estendido (mesmos parâmetros do juiz da Etapa 3);
- grava o texto da resposta em juiz/<execucao>/saidas/<id>.json (fora do git) e retoma de onde parou;
- registra modelo informado na resposta, stop_reason, uso de tokens e data em juiz/<execucao>/meta.json.
Depois valida com coletar.ler(<execucao>), refaz as inválidas (até 2 tentativas a mais) e lista as que restarem.

Nunca imprime texto de estudante nem do juiz: só ids, contagens e status.

Uso (na pasta etapa4/ ou em qualquer outra):
  python juiz_api.py api_run1 --dry-run     # conta as chamadas e estima os tokens de entrada, sem API
  python juiz_api.py api_run1               # execução principal (paga)
  python juiz_api.py api_run2               # segunda execução, independente
Requer ANTHROPIC_API_KEY no ambiente (nunca em arquivo).
"""
import datetime
import glob
import hashlib
import json
import os
import sys
import time

AQUI = os.path.dirname(os.path.abspath(__file__))
os.chdir(AQUI)                       # coletar.py usa caminhos relativos a etapa4/
sys.path.insert(0, AQUI)
from coletar import ler              # noqa: E402

MODELO = os.environ.get("JUIZ_MODELO", "claude-sonnet-5-5")
MAX_TOKENS = 4000
RETENTATIVAS = 2
SUFIXO = "Responda SOMENTE com o JSON pedido acima."
INI_SIS = "=== INSTRUÇÕES (prompt de sistema do juiz) ==="
INI_ENT = "=== ENTRADA (prompt de usuário) ==="
INI_SAI = "=== SAÍDA ==="


def sha(t):
    return hashlib.sha256(t.encode("utf-8")).hexdigest()


def blocos(caminho):
    t = open(caminho, encoding="utf-8").read()
    i, j = t.index(INI_SIS), t.index(INI_ENT)
    k = t.find(INI_SAI, j)
    sistema = t[i + len(INI_SIS):j].strip()
    entrada = t[j + len(INI_ENT):k if k >= 0 else len(t)].strip()
    return sistema, entrada + "\n\n" + SUFIXO


def parametros():
    p = {"model": MODELO, "max_tokens": MAX_TOKENS}
    if MODELO == "claude-sonnet-5-5":
        p["thinking"] = {"type": "between_tools"}   # sem raciocínio estendido, como em avaliacao/juiz.py
    return p


def chamar(cliente, sistema, usuario):
    import anthropic
    for espera in (0, 5, 20):
        time.sleep(espera)
        try:
            return cliente.messages.create(**parametros(), system=sistema,
                                           messages=[{"role": "user", "content": usuario}])
        except anthropic.BadRequestError:
            raise
        except anthropic.APIError as e:             # o SDK já repete; aqui mais duas vezes com pausa
            erro = e
    raise erro


def main():
    if len(sys.argv) < 2 or sys.argv[1].startswith("-"):
        sys.exit(__doc__)
    run = sys.argv[1]
    if run in ("run1", "run2"):
        sys.exit("run1 e run2 são as execuções antigas por subagentes; use outro nome (ex.: api_run1).")
    arquivos = sorted(glob.glob(os.path.join("juiz", "prompts", "I*.txt")))
    if not arquivos:
        sys.exit("Sem juiz/prompts/I*.txt: rode antes python preparar_juiz.py.")
    n_ap = json.load(open(os.path.join("juiz", "n_apontamentos.json"), encoding="utf-8"))
    ids = [os.path.splitext(os.path.basename(a))[0] for a in arquivos]
    faltam_no_n = sorted(set(n_ap) ^ set(ids))
    if faltam_no_n:
        sys.exit("juiz/prompts/ e juiz/n_apontamentos.json não batem: %s" % faltam_no_n)

    pasta = os.path.join("juiz", run, "saidas")
    arq_meta = os.path.join("juiz", run, "meta.json")
    feitos = {i for i in ids if os.path.exists(os.path.join(pasta, i + ".json"))}
    fila = [(i, a) for i, a in zip(ids, arquivos) if i not in feitos]
    sistemas = {sha(blocos(a)[0]) for a in arquivos}
    caracteres = sum(len(s) + len(u) for s, u in (blocos(a) for _, a in fila))
    print("Execução: %s | modelo: %s | max_tokens: %d" % (run, MODELO, MAX_TOKENS), file=sys.stderr)
    print("Prompts: %d | já feitos: %d | chamadas agora: %d (+ até %d refeitas por inválida)"
          % (len(ids), len(feitos), len(fila), RETENTATIVAS), file=sys.stderr)
    print("Prompt de sistema: %d versão(ões), SHA-256 %s" % (len(sistemas), ", ".join(s[:12] for s in sistemas)),
          file=sys.stderr)
    print("Entrada estimada: %d caracteres ~ %d mil tokens (estimativa de 3,5 caracteres por token)"
          % (caracteres, round(caracteres / 3.5 / 1000)), file=sys.stderr)
    if "--dry-run" in sys.argv:
        return

    import anthropic
    cliente = anthropic.Anthropic()      # lê ANTHROPIC_API_KEY do ambiente
    os.makedirs(pasta, exist_ok=True)
    meta = json.load(open(arq_meta, encoding="utf-8")) if os.path.exists(arq_meta) else {
        "execucao": run, "modelo_pedido": MODELO, "max_tokens": MAX_TOKENS, "temperatura": "padrão",
        "thinking": parametros().get("thinking"), "sufixo_usuario": SUFIXO,
        "prompt_sistema_sha256": sorted(sistemas), "chamadas": {}}

    def uma(i, a, tentativa):
        sistema, usuario = blocos(a)
        r = chamar(cliente, sistema, usuario)
        texto = "".join(b.text for b in r.content if b.type == "text")
        with open(os.path.join(pasta, i + ".json"), "w", encoding="utf-8", newline="\n") as f:
            f.write(texto)
        meta["chamadas"].setdefault(i, []).append({
            "tentativa": tentativa, "modelo_resposta": r.model, "id_resposta": r.id, "stop_reason": r.stop_reason,
            "uso": r.usage.to_dict() if hasattr(r.usage, "to_dict") else dict(r.usage),
            "entrada_sha256": sha(sistema + "\n" + usuario),
            "data": datetime.datetime.now().astimezone().isoformat(timespec="seconds")})
        json.dump(meta, open(arq_meta, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=1)
        return r.stop_reason

    for n, (i, a) in enumerate(fila, 1):
        print("[%d/%d] %s %s" % (n, len(fila), i, uma(i, a, 1)), file=sys.stderr)

    por_id = dict(zip(ids, arquivos))
    for rodada in range(1, RETENTATIVAS + 1):
        _, ruins = ler(run)
        if not ruins:
            break
        print("Inválidas (%d): %s; refazendo (tentativa extra %d)" % (len(ruins), [i for i, _ in ruins], rodada),
              file=sys.stderr)
        for i, _ in ruins:
            os.replace(os.path.join(pasta, i + ".json"), os.path.join(pasta, "%s.invalida%d.json" % (i, rodada)))
            print("  %s %s" % (i, uma(i, por_id[i], rodada + 1)), file=sys.stderr)

    ok, ruins = ler(run)
    meta["validas"] = len(ok)
    meta["invalidas_restantes"] = [i for i, _ in ruins]
    json.dump(meta, open(arq_meta, "w", encoding="utf-8", newline="\n"), ensure_ascii=False, indent=1)
    print("Válidas: %d de %d | inválidas que restaram: %s" % (len(ok), len(ids), [i for i, _ in ruins] or "nenhuma"),
          file=sys.stderr)


if __name__ == "__main__":
    main()
