"""
Juiz LLM (Apêndice I): julga cada apontamento do tutor com um modelo de
família DIFERENTE da do tutor (tutor = Gemini -> juiz = Claude).

Uma chamada por apontamento. O juiz NÃO recebe a lista do verificador, a
condição (C1/C2) nem a base de conhecimento do tutor.

Requisitos: pip install -r requirements.txt (anthropic >= 2.0.0) e a
variável de ambiente ANTHROPIC_API_KEY (nunca escreva a chave no código).

Modelo: claude-sonnet-5-5 por padrão; para trocar, defina JUIZ_MODELO.
Registrar no TCC o modelo usado (fica gravado em cada linha da saída).

Diferenças em relação ao rascunho do handoff v38 (necessárias para a API atual):
  - sem `temperature`: o SDK 2.x / API 2026-10-21 rejeita o parâmetro em todos
    os modelos. A repetibilidade é medida pelas 3 execuções, não pela temperatura;
  - claude-sonnet-4-5-20250929 é desativado em 30/11/2026; padrão = claude-sonnet-5-5;
  - raciocínio estendido desligado (thinking "between_tools", só no Sonnet 5.5),
    para o juiz responder direto e caber no limite de tokens;
  - recusa (stop_reason "refusal") e corte por limite ("max_tokens") viram erro
    registrado, sem trocar de modelo: o juiz é sempre o mesmo.

Uso:
  python juiz.py respostas.json enunciado.txt > vereditos_juiz.jsonl
  python juiz.py respostas.json enunciado.txt --dry-run   # só mostra o 1º prompt
"""
import json, os, sys, time

MODELO = os.environ.get("JUIZ_MODELO", "claude-sonnet-5-5")
MAX_TOKENS = 1024
TENTATIVAS = 3
VALORES = {
    "procedencia": {"procedente", "improcedente", "nao_avaliavel"},
    "entrega_solucao": {"sim", "nao"},
    "conceito_correto": {"sim", "nao", "nao_se_aplica"},
    "tipo_coerente": {"sim", "nao"},
}

# = Apêndice I do TCC (não editar prompt_juiz.txt sem atualizar o TCC).
SYSTEM_PROMPT = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "prompt_juiz.txt"),
                     encoding="utf-8").read()


def apontamentos(resposta):
    if "findings" in resposta:
        return resposta["findings"]
    return [{"category": resposta.get("questionCategory"),
             "feedbackType": resposta.get("feedbackType"),
             "affectedClassIds": resposta.get("affectedClassIds") or [],
             "description": resposta.get("answer", "")}]


def nomes(estrutura):
    return {c["id"]: c["name"] for m in estrutura.get("modules", [])
            for p in m.get("packages", []) for c in p.get("classes", [])}


def prompt_usuario(enunciado, estrutura, a):
    mapa = nomes(estrutura)
    classes = [{"id": i, "nome": mapa.get(i, "(inexistente)")} for i in a.get("affectedClassIds") or []]
    apont = {"categoria": a.get("category"), "classes_citadas": classes,
             "tipo_de_ajuda_declarado": a.get("feedbackType"),
             "texto": a.get("description", "")}
    return (f"ENUNCIADO DA TAREFA:\n{enunciado}\n\n"
            f"ESTRUTURA DO MODELO (JSON):\n{json.dumps(estrutura, ensure_ascii=False, indent=1)}\n\n"
            f"APONTAMENTO DO TUTOR (JSON):\n{json.dumps(apont, ensure_ascii=False, indent=1)}")


def validar(txt):
    txt = txt.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
    d = json.loads(txt)
    for campo, ok in VALORES.items():
        if d.get(campo) not in ok:
            raise ValueError(f"valor inválido em {campo}: {d.get(campo)}")
    return d


def parametros():
    p = {"model": MODELO, "max_tokens": MAX_TOKENS}
    if MODELO == "claude-sonnet-5-5":
        p["thinking"] = {"type": "between_tools"}   # sem raciocínio estendido
    return p


def julgar(cliente, sistema, usuario):
    import anthropic
    erro = None
    for tentativa in range(TENTATIVAS):
        try:
            r = cliente.messages.create(**parametros(), system=sistema,
                                        messages=[{"role": "user", "content": usuario}])
            if r.stop_reason == "refusal":
                categoria = getattr(r.stop_details, "category", None) if r.stop_details else None
                return None, f"recusa do modelo (categoria: {categoria})"
            if r.stop_reason == "max_tokens":
                return None, "resposta cortada no limite de tokens"
            texto = "".join(b.text for b in r.content if b.type == "text")
            return validar(texto), None
        except anthropic.BadRequestError as e:      # requisição inválida: repetir não resolve
            return None, f"400: {e}"
        except (anthropic.APIError, ValueError) as e:   # rede/limite (o SDK já repete 2x) ou JSON fora do formato
            erro = str(e); time.sleep(2 ** tentativa)
    return None, erro


if __name__ == "__main__":
    regs = json.load(open(sys.argv[1], encoding="utf-8"))
    enunciado = open(sys.argv[2], encoding="utf-8").read()
    dry = "--dry-run" in sys.argv
    cliente = None
    if not dry:
        import anthropic
        cliente = anthropic.Anthropic()   # lê ANTHROPIC_API_KEY do ambiente
    for r in regs:
        for idx, a in enumerate(apontamentos(r["resposta"])):
            usuario = prompt_usuario(enunciado, r["estrutura"], a)
            if dry:
                print(usuario); sys.exit(0)
            v, erro = julgar(cliente, SYSTEM_PROMPT, usuario)
            saida = {"caso": r["caso"], "condicao": r["condicao"], "execucao": r["execucao"],
                     "idx": idx, "modelo_juiz": MODELO, "veredito": v, "erro": erro}
            print(json.dumps(saida, ensure_ascii=False), flush=True)
