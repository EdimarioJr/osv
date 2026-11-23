# -*- coding: utf-8 -*-
"""
Geração dos 12 casos da Etapa 3 (v2): uma única chamada à API da Anthropic.

- Modelo: claude-opus-5-5 (GERAR_MODELO troca), streaming, max_tokens 32000 (--max-tokens troca).
- Sem prompt de sistema. Mensagem do usuário: conteúdo integral de prompt_geracao.txt, seguido de
  "Responda somente com o JSON pedido.".
- Raciocínio e esforço: padrão do modelo (o Opus 5.5 sempre raciocina; esforço padrão "medium").
- Sem fallback de modelo: se o modelo recusar, o script para e registra, em vez de gerar com outro modelo.

Grava na pasta indicada (padrão: a pasta atual):
- casos_gerados_bruto.json: o texto da resposta sem edição; só cercas de código (```) são retiradas,
  e isso fica registrado em geracao_meta.json;
- casos.json: cópia idêntica;
- geracao_meta.json: modelo informado na resposta, data, stop_reason, uso de tokens, SHA-256 do prompt
  e dos arquivos gravados.

Se o stop_reason for max_tokens, nada é gravado como casos.json: aumente --max-tokens e gere de novo.

Uso (na pasta etapa3_v2/):
  python ../gerar_casos.py --dry-run        # mostra o que seria enviado, sem chamar a API
  python ../gerar_casos.py                  # a chamada (paga)
Requer ANTHROPIC_API_KEY no ambiente (nunca em arquivo).
"""
import datetime
import hashlib
import json
import os
import sys

MODELO = os.environ.get("GERAR_MODELO", "claude-opus-5-5")
SUFIXO = "Responda somente com o JSON pedido."


def opcao(nome, padrao):
    return sys.argv[sys.argv.index(nome) + 1] if nome in sys.argv else padrao


def sha(texto):
    return hashlib.sha256(texto.encode("utf-8")).hexdigest()


def tirar_cercas(texto):
    """Retira só uma cerca de código externa (```json ... ```). Devolve (texto, retirou?)."""
    t = texto.strip()
    if t.startswith("```") and t.endswith("```"):
        primeira = t.find("\n")
        return t[primeira + 1:-3].strip(), True
    return texto, False


def main():
    pasta = opcao("--pasta", ".")
    max_tokens = int(opcao("--max-tokens", "32000"))
    prompt = open(os.path.join(pasta, "prompt_geracao.txt"), encoding="utf-8").read()  # modo texto: CRLF vira LF
    mensagem = prompt.rstrip("\n") + "\n\n" + SUFIXO
    print("Modelo: %s | max_tokens: %d | streaming | sem prompt de sistema" % (MODELO, max_tokens), file=sys.stderr)
    print("prompt_geracao.txt SHA-256: %s | mensagem: %d caracteres | chamadas: 1" % (sha(prompt), len(mensagem)),
          file=sys.stderr)
    if "--dry-run" in sys.argv:
        print("--- fim da mensagem ---\n...%s" % mensagem[-300:], file=sys.stderr)
        return
    if os.path.exists(os.path.join(pasta, "casos.json")) and "--sobrescrever" not in sys.argv:
        sys.exit("casos.json já existe nesta pasta. Mova a tentativa anterior (ex.: tentativa1/) ou use --sobrescrever.")

    import anthropic
    cliente = anthropic.Anthropic()   # lê ANTHROPIC_API_KEY do ambiente
    inicio = datetime.datetime.now().astimezone()
    with cliente.messages.stream(model=MODELO, max_tokens=max_tokens,
                                 messages=[{"role": "user", "content": mensagem}]) as stream:
        r = stream.get_final_message()
    texto = "".join(b.text for b in r.content if b.type == "text")
    texto_final, cercas = tirar_cercas(texto)

    meta = {"modelo_pedido": MODELO, "modelo_resposta": r.model, "id_resposta": r.id,
            "data_inicio": inicio.isoformat(timespec="seconds"),
            "data_fim": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
            "stop_reason": r.stop_reason, "max_tokens": max_tokens, "streaming": True, "prompt_sistema": None,
            "sufixo_mensagem": SUFIXO, "prompt_geracao_sha256": sha(prompt), "mensagem_sha256": sha(mensagem),
            "uso": r.usage.to_dict() if hasattr(r.usage, "to_dict") else dict(r.usage),
            "cercas_de_codigo_retiradas": cercas}
    if r.stop_reason == "refusal":
        meta["stop_details"] = r.stop_details.to_dict() if r.stop_details else None

    ok = r.stop_reason == "end_turn"
    if ok:
        try:
            json.loads(texto_final)
            meta["json_valido"] = True
        except ValueError as e:
            meta["json_valido"] = False
            meta["erro_json"] = str(e)
            ok = False

    nome_bruto = "casos_gerados_bruto.json" if ok else "resposta_invalida_%s.txt" % inicio.strftime("%Y%m%d_%H%M%S")
    with open(os.path.join(pasta, nome_bruto), "w", encoding="utf-8", newline="\n") as f:
        f.write(texto_final)
    meta["arquivo_bruto"] = nome_bruto
    meta["arquivo_bruto_sha256"] = sha(texto_final)
    if ok:
        with open(os.path.join(pasta, "casos.json"), "w", encoding="utf-8", newline="\n") as f:
            f.write(texto_final)
        meta["casos_json_sha256"] = sha(texto_final)
    nome_meta = "geracao_meta.json" if ok else "geracao_meta_%s.json" % inicio.strftime("%Y%m%d_%H%M%S")
    json.dump(meta, open(os.path.join(pasta, nome_meta), "w", encoding="utf-8", newline="\n"),
              ensure_ascii=False, indent=2)
    print("stop_reason=%s | modelo=%s | uso=%s | cercas retiradas=%s" % (r.stop_reason, r.model, meta["uso"], cercas),
          file=sys.stderr)
    if not ok:
        sys.exit("Geração não aproveitável (%s). Resposta guardada em %s. Se foi max_tokens, aumente --max-tokens."
                 % (r.stop_reason if r.stop_reason != "end_turn" else "JSON inválido", nome_bruto))
    print("Gravados casos_gerados_bruto.json, casos.json e geracao_meta.json.", file=sys.stderr)


if __name__ == "__main__":
    main()
