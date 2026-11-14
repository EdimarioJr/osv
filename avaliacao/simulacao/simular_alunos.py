# -*- coding: utf-8 -*-
"""
Simula alunos usando o OSV pela API, do mesmo jeito que o app: cria a conta, faz login, cria o projeto,
salva a modelagem aos poucos (cada salvamento vira uma versão) e faz perguntas ao tutor.
Só biblioteca padrão.

Dados marcados como sintéticos: e-mail @sim.osv.test e título começando com "[SIM]".
Para apagar tudo depois: limpar_simulacao.sql.

Uso:
  export OSV_API_URL="https://<seu-backend>.onrender.com"
  export OSV_SIM_SENHA="<uma senha forte só para as contas simuladas>"
  python3 simular_alunos.py --plano                 # só gera o plano, sem rede
  python3 simular_alunos.py --alunos 2              # ensaio pequeno
  python3 simular_alunos.py                         # 30 alunos, 5 perguntas cada

Nunca coloque a senha nem tokens neste arquivo nem no log: a senha vem só da variável de ambiente.
"""
import argparse
import json
import os
import random
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime

import modelos

AQUI = os.path.dirname(os.path.abspath(__file__))
SAIDA = os.path.join(AQUI, "saida")


class Api:
    def __init__(self, base, timeout=120):
        self.base = base.rstrip("/")
        self.timeout = timeout

    def chamar(self, metodo, caminho, corpo=None, token=None, tentativas=3):
        """Devolve (status, json). Repete em erro de rede, 429 e 5xx (exceto quando tentativas=1)."""
        dados = json.dumps(corpo).encode("utf-8") if corpo is not None else None
        cab = {"Content-Type": "application/json", "Accept": "application/json", "User-Agent": "osv-simulacao/1.0"}
        if token:
            cab["Authorization"] = "Bearer " + token
        espera = 5
        for t in range(tentativas):
            req = urllib.request.Request(self.base + caminho, data=dados, method=metodo, headers=cab)
            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as r:
                    texto = r.read().decode("utf-8")
                    return r.status, (json.loads(texto) if texto else None)
            except urllib.error.HTTPError as e:
                texto = e.read().decode("utf-8", "replace")
                try:
                    corpo_erro = json.loads(texto)
                except ValueError:
                    corpo_erro = {"erro": texto[:300]}
                if (e.code == 429 or e.code >= 500) and t < tentativas - 1:
                    time.sleep(espera)
                    espera *= 2
                    continue
                return e.code, corpo_erro
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                if t < tentativas - 1:
                    time.sleep(espera)
                    espera *= 2
                    continue
                return 0, {"erro": str(e)}
        return 0, {"erro": "sem resposta"}

    def acordar(self, limite_s=180):
        """O Render gratuito dorme: espera o /health responder."""
        inicio = time.time()
        while time.time() - inicio < limite_s:
            status, _ = self.chamar("GET", "/health", tentativas=1)
            if status == 200:
                return True
            time.sleep(5)
        return False


class Registro:
    """Log JSONL (uma linha por ação), seguro entre threads. Sem senha e sem token."""
    def __init__(self, caminho):
        self.caminho = caminho
        self.trava = threading.Lock()

    def __call__(self, **evento):
        evento["em"] = datetime.now().isoformat(timespec="seconds")
        with self.trava, open(self.caminho, "a", encoding="utf-8") as f:
            f.write(json.dumps(evento, ensure_ascii=False) + "\n")


class RitmoTutor:
    """Uma chamada ao tutor por vez, com intervalo mínimo entre elas (cota e limite do Gemini)."""
    def __init__(self, intervalo_s):
        self.intervalo = intervalo_s
        self.trava = threading.Lock()
        self.ultima = 0.0

    def __enter__(self):
        self.trava.acquire()
        falta = self.intervalo - (time.time() - self.ultima)
        if falta > 0:
            time.sleep(falta)

    def __exit__(self, *exc):
        self.ultima = time.time()
        self.trava.release()


def distribuir_perguntas(rnd, n_salvamentos, perguntas):
    """Em que salvamento (0 = criação) cada pergunta acontece, e se a tela tinha edições não salvas."""
    plano = []
    for q in perguntas:
        depois_de = rnd.randint(1, n_salvamentos - 1)   # depois de já ter algo modelado
        nao_salvo = depois_de < n_salvamentos - 1 and rnd.random() < 0.3
        plano.append({"pergunta": q, "depois_de": depois_de, "nao_salvo": nao_salvo})
    return sorted(plano, key=lambda p: p["depois_de"])


def simular(aluno, api, senha, args, log, ritmo):
    rnd = random.Random("ritmo-%s-%d" % (args.semente, aluno["indice"]))
    quem = {"aluno": aluno["indice"], "email": aluno["email"]}
    pausa = lambda: time.sleep(args.pausa * rnd.uniform(0.5, 1.5)) if args.pausa else None

    # 1. conta (já existe = aluno simulado de uma execução anterior: pula, a não ser com --refazer)
    status, corpo = api.chamar("POST", "/register", {"name": aluno["nome"], "email": aluno["email"], "password": senha}, tentativas=1)
    nova = status == 201
    log(acao="cadastro", ok=nova, status=status, **quem, detalhe=None if nova else corpo)
    status, corpo = api.chamar("POST", "/login", {"email": aluno["email"], "password": senha})
    if status != 200 or not (corpo or {}).get("token"):
        log(acao="login", ok=False, status=status, **quem, detalhe=corpo)
        return {"aluno": aluno["indice"], "ok": False, "motivo": "login falhou (%s)" % status}
    token = corpo["token"]
    log(acao="login", ok=True, status=status, **quem)
    if not nova and not args.refazer:
        log(acao="pulado", ok=True, **quem, detalhe="conta já existia (use --refazer para criar outro projeto)")
        return {"aluno": aluno["indice"], "ok": True, "motivo": "já existia"}

    salvamentos = aluno["salvamentos"]
    perguntas = distribuir_perguntas(rnd, len(salvamentos), aluno["perguntas"][:args.perguntas]) if not args.sem_tutor else []

    # 2. projeto (a criação já grava a primeira versão)
    status, corpo = api.chamar("POST", "/projects", {
        "title": aluno["titulo"], "description": aluno["descricao"], "status": "EM_ANDAMENTO", "structure": salvamentos[0],
    }, token)
    if status != 201:
        log(acao="criar_projeto", ok=False, status=status, **quem, detalhe=corpo)
        return {"aluno": aluno["indice"], "ok": False, "motivo": "criar projeto falhou (%s)" % status}
    projeto = corpo["id"]
    log(acao="criar_projeto", ok=True, status=status, projeto=projeto, salvamento=0, **quem)

    respostas = 0

    def perguntar(p, estrutura, salvo_em):
        nonlocal respostas
        inicio = time.time()
        with ritmo:
            st, resp = api.chamar("POST", "/projects/%s/tutor/ask" % projeto, {"question": p["pergunta"], "structure": estrutura}, token)
        ok = st == 200 and isinstance(resp, dict) and "answer" in resp
        respostas += ok
        log(acao="pergunta", ok=ok, status=st, projeto=projeto, salvamento=salvo_em, nao_salvo=p["nao_salvo"],
            pergunta=p["pergunta"], duracao_s=round(time.time() - inicio, 1), **quem,
            resposta=({k: resp.get(k) for k in ("feedbackType", "questionCategory", "requestedHelpType", "affectedClassIds", "answer")} if ok else resp))

    # 3. salvamentos, com as perguntas no meio
    for i in range(len(salvamentos)):
        if i > 0:
            pausa()
            corpo_put = {"title": aluno["titulo"], "description": aluno["descricao"], "structure": salvamentos[i]}
            if i == len(salvamentos) - 1:
                corpo_put["status"] = "CONCLUIDO" if aluno["concluido"] else "EM_ANDAMENTO"
            st, resp = api.chamar("PUT", "/projects/%s" % projeto, corpo_put, token)
            log(acao="salvar", ok=st == 200, status=st, projeto=projeto, salvamento=i, **quem, detalhe=None if st == 200 else resp)
        for p in [p for p in perguntas if p["depois_de"] == i]:
            pausa()
            # edição não salva: o aluno já mexeu (estado do próximo salvamento) e pergunta antes de salvar
            estrutura = salvamentos[i + 1] if p["nao_salvo"] else salvamentos[i]
            perguntar(p, estrutura, i)

    return {"aluno": aluno["indice"], "ok": True, "projeto": projeto, "salvamentos": len(salvamentos),
            "perguntas": len(perguntas), "respostas_ok": respostas}


def main():
    ap = argparse.ArgumentParser(description="Simula alunos usando o OSV (dados sintéticos).")
    ap.add_argument("--alunos", type=int, default=30)
    ap.add_argument("--inicio", type=int, default=1, help="índice do primeiro aluno (para continuar uma execução)")
    ap.add_argument("--perguntas", type=int, default=5, help="perguntas ao tutor por aluno (máx. 5)")
    ap.add_argument("--sem-tutor", action="store_true", help="não chama o tutor (sem custo de LLM)")
    ap.add_argument("--concorrencia", type=int, default=3, help="alunos ao mesmo tempo")
    ap.add_argument("--intervalo-tutor", type=float, default=8.0, help="segundos mínimos entre duas chamadas ao tutor")
    ap.add_argument("--pausa", type=float, default=2.0, help="pausa média (s) entre as ações de um aluno")
    ap.add_argument("--semente", default="tcc", help="mesma semente = mesmos modelos e perguntas")
    ap.add_argument("--refazer", action="store_true", help="aluno já cadastrado ganha um projeto novo")
    ap.add_argument("--plano", action="store_true", help="só grava o plano (modelos, erros, perguntas), sem rede")
    ap.add_argument("--sim", action="store_true", help="não pede confirmação")
    args = ap.parse_args()
    args.perguntas = max(0, min(5, args.perguntas))

    os.makedirs(SAIDA, exist_ok=True)
    carimbo = datetime.now().strftime("%Y%m%d-%H%M%S")
    alunos = [modelos.montar_aluno(i, args.semente) for i in range(args.inicio, args.inicio + args.alunos)]

    # Plano = gabarito da simulação: quais erros cada aluno recebeu de propósito.
    caminho_plano = os.path.join(SAIDA, "plano_%s.json" % carimbo)
    with open(caminho_plano, "w", encoding="utf-8") as f:
        json.dump({"semente": args.semente, "alunos": alunos}, f, ensure_ascii=False, indent=1)
    total_salv = sum(len(a["salvamentos"]) for a in alunos)
    total_perg = 0 if args.sem_tutor else args.perguntas * len(alunos)
    print("Plano: %d alunos, %d salvamentos, %d perguntas ao tutor -> %s" % (len(alunos), total_salv, total_perg, caminho_plano))
    if args.plano:
        return 0

    base = os.environ.get("OSV_API_URL", "").strip()
    senha = os.environ.get("OSV_SIM_SENHA", "")
    if not base or not senha:
        print("Defina OSV_API_URL e OSV_SIM_SENHA (variáveis de ambiente).", file=sys.stderr)
        return 2
    if len(senha) < 8:
        print("OSV_SIM_SENHA precisa de pelo menos 8 caracteres.", file=sys.stderr)
        return 2
    host = urllib.parse.urlparse(base).netloc or base
    minutos = total_perg * args.intervalo_tutor / 60
    print("Destino: %s\nVai criar até %d contas @sim.osv.test e gravar no banco desse servidor." % (host, len(alunos)))
    if total_perg:
        print("Tutor: %d chamadas ao LLM (gastam cota), uma a cada %.0f s ou mais: pelo menos %.0f min." % (total_perg, args.intervalo_tutor, minutos))
    if not args.sim and input("Digite SIM para continuar: ").strip() != "SIM":
        print("Cancelado.")
        return 1

    api = Api(base)
    print("Acordando o servidor...")
    if not api.acordar():
        print("O servidor não respondeu /health em 3 minutos.", file=sys.stderr)
        return 3

    caminho_log = os.path.join(SAIDA, "execucao_%s.jsonl" % carimbo)
    log = Registro(caminho_log)
    ritmo = RitmoTutor(args.intervalo_tutor)
    log(acao="inicio", destino=host, alunos=len(alunos), perguntas_por_aluno=0 if args.sem_tutor else args.perguntas, semente=args.semente, plano=os.path.basename(caminho_plano))
    print("Log: %s" % caminho_log)

    resultados = []
    try:
        with ThreadPoolExecutor(max_workers=max(1, args.concorrencia)) as pool:
            futuros = {pool.submit(simular, a, api, senha, args, log, ritmo): a for a in alunos}
            for fut in as_completed(futuros):
                a = futuros[fut]
                try:
                    r = fut.result()
                except Exception as e:  # um aluno com problema não derruba os outros
                    r = {"aluno": a["indice"], "ok": False, "motivo": repr(e)}
                    log(acao="excecao", ok=False, aluno=a["indice"], email=a["email"], detalhe=repr(e))
                resultados.append(r)
                print("  aluno %02d: %s" % (r["aluno"], "ok" if r["ok"] else "FALHOU") + (" (%s)" % r["motivo"] if r.get("motivo") else "")
                      + (" | %d salv., %d/%d respostas" % (r["salvamentos"], r["respostas_ok"], r["perguntas"]) if "salvamentos" in r else ""))
    except KeyboardInterrupt:
        print("\nInterrompido. O que já foi feito está no log; continue com --inicio.", file=sys.stderr)
        return 130

    ok = sum(1 for r in resultados if r["ok"])
    log(acao="fim", ok_alunos=ok, total=len(resultados))
    print("Concluído: %d/%d alunos ok." % (ok, len(resultados)))
    return 0 if ok == len(resultados) else 4


if __name__ == "__main__":
    sys.exit(main())
