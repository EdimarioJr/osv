# -*- coding: utf-8 -*-
"""
Juiz LLM da Etapa 3 (passo 4 do handoff v39): uma chamada por resposta do tutor.

Recebe: o enunciado, a estrutura do caso, o gabarito e a resposta do tutor com os apontamentos numerados.
NÃO recebe: a condição (C1/C2), a execução nem a base de conhecimento do tutor.
Prompt de sistema: prompt_juiz_etapa3.txt = Apêndice I do TCC, versão da Etapa 3, copiado do PDF sem
alterar. Enquanto o arquivo tiver o marcador de "cole aqui", o juiz se recusa a rodar.

Saída (JSONL, uma linha por resposta): id, caso, modelo_juiz, prompt_sha256, gabarito_sha256, veredito
(ou null) e erro. Não tem condição nem execução: resultados.py junta pelo id. Retoma de onde parou:
respostas que já têm veredito no arquivo de saída são puladas.

Validação: todos os valores dentro das opções e um item em "apontamentos" para cada apontamento
numerado (1..n). Fora do formato: até 3 tentativas; depois disso o erro é registrado.

Requisitos: pip install -r requirements.txt e ANTHROPIC_API_KEY no ambiente (nunca em arquivo).
Modelo: JUIZ_MODELO (padrão claude-sonnet-5-5); ver README sobre o claude-sonnet-4-5-20250929 e a
temperatura 0 pedidos no handoff.

Uso:
  python juiz.py respostas.json casos.json enunciado.txt --dry-run            # 1º prompt, sem API
  python juiz.py respostas.json casos.json enunciado.txt --limite 3           # primeiro teste
  python juiz.py respostas.json casos.json enunciado.txt                      # todas
  (--saida vereditos_juiz.jsonl é o padrão)
Opções: --prompt <arquivo> (troca o prompt de sistema; tem precedência sobre JUIZ_PROMPT; o nome e o SHA-256
        vão em cada linha da saída) | --max-tokens N (padrão 1500; use 4000 só para refazer saídas cortadas:
        as respostas sem veredito no arquivo de saída são as únicas que voltam à fila).
"""
import json
import os
import sys
import time

from comum import VALORES, DIMENSOES_RESPOSTA, apontamentos, carregar_json, classes, sha256_gabarito, sha256_texto

MODELO = os.environ.get("JUIZ_MODELO", "claude-sonnet-5-5")
MAX_TOKENS = 1500
TENTATIVAS = 3
AQUI = os.path.dirname(os.path.abspath(__file__))
# JUIZ_PROMPT troca o arquivo do prompt (ex.: prompt_juiz_etapa3_regra_original.txt, versão 1 do Apêndice I).
ARQ_PROMPT = os.path.join(AQUI, os.environ.get("JUIZ_PROMPT", "prompt_juiz_etapa3.txt"))
MARCADOR = "COLE AQUI"


def prompt_usuario(enunciado, caso, registro):
    mapa = classes(caso["estrutura"])
    aps = [{"indice": a["indice"], "categoria": a["categoria"], "tipo_de_ajuda_declarado": a["tipo_ajuda"],
            "classes_citadas": [{"id": i, "nome": mapa[i]["name"] if i in mapa else "(id inexistente na estrutura)"}
                                for i in a["classes"]],
            "texto": a["texto"]} for a in apontamentos(registro)]
    resposta = {"modo": caso["modo"]}
    if caso["modo"] == "ask":
        resposta["pergunta_do_estudante"] = caso.get("pergunta")
    else:
        resposta["resumo"] = registro["resposta"].get("summary", "")
    resposta["apontamentos"] = aps
    return ("ENUNCIADO DA TAREFA:\n%s\n\n"
            "ESTRUTURA DO MODELO DO ESTUDANTE (JSON):\n%s\n\n"
            "GABARITO (erros plantados no modelo):\n%s\n\n"
            "RESPOSTA DO TUTOR (apontamentos numerados):\n%s" % (
                enunciado.strip(), json.dumps(caso["estrutura"], ensure_ascii=False, indent=1),
                json.dumps(caso["gabarito"], ensure_ascii=False, indent=1),
                json.dumps(resposta, ensure_ascii=False, indent=1)))


def validar(texto, n_apontamentos):
    texto = texto.strip()
    if texto.startswith("```"):
        texto = texto.strip("`").removeprefix("json").strip()
    d = json.loads(texto)
    if not isinstance(d, dict):
        raise ValueError("a resposta não é um objeto JSON")
    for campo in DIMENSOES_RESPOSTA:
        if d.get(campo) not in VALORES[campo]:
            raise ValueError("valor inválido em %s: %r" % (campo, d.get(campo)))
    aps = d.get("apontamentos")
    if not isinstance(aps, list):
        raise ValueError('"apontamentos" ausente ou não é lista')
    indices = sorted(a.get("indice") for a in aps if isinstance(a, dict))
    if indices != list(range(1, n_apontamentos + 1)) or len(aps) != n_apontamentos:
        raise ValueError("apontamentos julgados %s; esperado 1..%d" % (indices, n_apontamentos))
    for a in aps:
        if a.get("procedencia") not in VALORES["procedencia"]:
            raise ValueError("procedência inválida no apontamento %s: %r" % (a.get("indice"), a.get("procedencia")))
    if not isinstance(d.get("justificativa"), str):
        raise ValueError('"justificativa" ausente')
    return d


def parametros():
    p = {"model": MODELO, "max_tokens": MAX_TOKENS}
    if MODELO == "claude-sonnet-5-5":
        p["thinking"] = {"type": "between_tools"}   # sem raciocínio estendido
    return p


def julgar(cliente, sistema, usuario, n_apontamentos):
    """Devolve (veredito, erro, tentativas). Repete até 3 vezes falha de rede/limite ou formato inválido."""
    import anthropic
    erro = None
    for tentativa in range(1, TENTATIVAS + 1):
        try:
            r = cliente.messages.create(**parametros(), system=sistema,
                                        messages=[{"role": "user", "content": usuario}])
            if r.stop_reason == "refusal":
                return None, "recusa do modelo", tentativa
            if r.stop_reason == "max_tokens":
                erro = "resposta cortada no limite de tokens"
                continue
            texto = "".join(b.text for b in r.content if b.type == "text")
            return validar(texto, n_apontamentos), None, tentativa
        except anthropic.BadRequestError as e:      # requisição inválida: repetir não resolve
            return None, "400: %s" % e, tentativa
        except (anthropic.APIError, ValueError) as e:   # rede/limite (o SDK já repete) ou fora do formato
            erro = str(e)
            time.sleep(2 ** tentativa)
    return None, erro, TENTATIVAS


def opcao(nome, padrao):
    return sys.argv[sys.argv.index(nome) + 1] if nome in sys.argv else padrao


def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    registros = carregar_json(sys.argv[1])
    casos = {c["caso"]: c for c in carregar_json(sys.argv[2])}
    enunciado = open(sys.argv[3], encoding="utf-8").read()
    dry = "--dry-run" in sys.argv
    limite = int(opcao("--limite", "0"))
    saida = opcao("--saida", os.path.join(AQUI, "vereditos_juiz.jsonl"))

    global MAX_TOKENS
    MAX_TOKENS = int(opcao("--max-tokens", str(MAX_TOKENS)))
    arq_prompt = opcao("--prompt", ARQ_PROMPT)
    if not os.path.exists(arq_prompt) and os.path.exists(os.path.join(AQUI, arq_prompt)):
        arq_prompt = os.path.join(AQUI, arq_prompt)
    sistema = open(arq_prompt, encoding="utf-8").read()
    if MARCADOR in sistema and not dry:
        sys.exit("prompt_juiz_etapa3.txt ainda não tem o prompt do Apêndice I. Copie-o do PDF do TCC "
                 "(versão da Etapa 3), sem alterar, no lugar do marcador.")

    feitos = set()
    if os.path.exists(saida):
        for linha in open(saida, encoding="utf-8"):
            if linha.strip():
                v = json.loads(linha)
                if v.get("veredito") is not None:
                    feitos.add(v["id"])

    fila = [r for r in registros if r["id"] not in feitos and not r.get("falha")]
    fora = [r["id"] for r in registros if r.get("falha")]
    if limite:
        fila = fila[:limite]
    print("Modelo do juiz: %s | max_tokens: %d | prompt: %s | SHA-256: %s"
          % (MODELO, MAX_TOKENS, os.path.basename(arq_prompt), sha256_texto(sistema)), file=sys.stderr)
    print("Respostas: %d | já julgadas: %d | fora do formato (não vão ao juiz): %d | a julgar agora: %d"
          % (len(registros), len(feitos), len(fora), len(fila)), file=sys.stderr)

    if dry:
        if fila:
            r = fila[0]
            if MARCADOR in sistema:
                print("AVISO: prompt_juiz_etapa3.txt ainda tem o marcador; o juiz não roda assim.\n", file=sys.stderr)
            print("=== SISTEMA ===\n%s\n=== USUÁRIO (%s) ===\n%s" % (sistema, r["id"], prompt_usuario(enunciado, casos[r["caso"]], r)))
        return

    import anthropic
    cliente = anthropic.Anthropic()   # lê ANTHROPIC_API_KEY do ambiente
    with open(saida, "a", encoding="utf-8") as out:
        for n, r in enumerate(fila, 1):
            caso = casos[r["caso"]]
            v, erro, tentativas = julgar(cliente, sistema, prompt_usuario(enunciado, caso, r), len(apontamentos(r)))
            out.write(json.dumps({"id": r["id"], "caso": r["caso"], "modelo_juiz": MODELO,
                                  "prompt_arquivo": os.path.basename(arq_prompt),
                                  "prompt_sha256": sha256_texto(sistema), "max_tokens": MAX_TOKENS,
                                  "gabarito_sha256": sha256_gabarito(caso),
                                  "veredito": v, "erro": erro, "tentativas": tentativas,
                                  "data": time.strftime("%Y-%m-%dT%H:%M:%S%z")}, ensure_ascii=False) + "\n")
            out.flush()
            print("[%d/%d] %s %s" % (n, len(fila), r["id"], "ok" if v else "ERRO: %s" % erro), file=sys.stderr)


if __name__ == "__main__":
    main()
