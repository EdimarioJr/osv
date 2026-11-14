# -*- coding: utf-8 -*-
"""
Teste rápido da seção 7 do handoff de código v38: classificador + concordância com o
verificador DE MENTIRA de exemplo/ e vereditos de mentira do juiz.

Equivale a
    PYTHONPATH=exemplo python classificar_respostas.py exemplo/respostas.json > classificacao.csv
    python concordancia.py classificacao.csv exemplo/vereditos_juiz.jsonl
mas carrega exemplo/verificador.py explicitamente: com o verificador real nesta pasta, o
PYTHONPATH não basta (o Python procura primeiro na pasta do script).

Uso: python testar_exemplo.py      (termina com código 0 se a saída for a esperada)
"""
import csv, importlib.util, json, os, subprocess, sys, tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
EXEMPLO = os.path.join(AQUI, "exemplo")

spec = importlib.util.spec_from_file_location("verificador", os.path.join(EXEMPLO, "verificador.py"))
falso = importlib.util.module_from_spec(spec)
spec.loader.exec_module(falso)
sys.modules["verificador"] = falso
sys.path.insert(0, AQUI)
import classificar_respostas as C  # noqa: E402  (usa o verificador de mentira)

ESPERADO = [
    "verificador: procede               2                   0",
    "verificador: não                   1                   1",
    "N = 4 | concordância = 0.750",
    "kappa de Cohen = 0.500 (moderada, Landis e Koch 1977)",
    "- [juiz sim, verificador não] HER-1/C2/exec1/#1 encapsulamento em Cliente:",
]

with tempfile.TemporaryDirectory() as tmp:
    regs = json.load(open(os.path.join(EXEMPLO, "respostas.json"), encoding="utf-8"))
    linhas = [l for r in regs for l in C.classificar(r)]
    caminho_csv = os.path.join(tmp, "classificacao.csv")
    with open(caminho_csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(linhas[0].keys()))
        w.writeheader(); w.writerows(linhas)
    saida = subprocess.run([sys.executable, os.path.join(AQUI, "concordancia.py"), caminho_csv,
                            os.path.join(EXEMPLO, "vereditos_juiz.jsonl")],
                           cwd=tmp, capture_output=True, text=True, check=True).stdout
    finais = open(os.path.join(tmp, "respostas_finais.csv"), encoding="utf-8").read()

print(saida)
print(finais)
faltando = [e for e in ESPERADO if e not in saida]
for e in ESPERADO:
    print(("OK    " if e not in faltando else "FALHA ") + e)
sys.exit(1 if faltando else 0)
