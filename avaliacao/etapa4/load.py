import glob, os
import pandas as pd, json
# Exportações do DataGrip em dados/ (sem cabeçalho, na ordem das colunas do banco). O prefixo do nome muda a cada
# exportação, então cada tabela é localizada pelo sufixo.
A = os.path.join(os.path.dirname(os.path.abspath(__file__)), "dados")
def achar(sufixo, obrigatorio=True):
    fs = sorted(f for f in glob.glob(os.path.join(A, "*" + sufixo))
                if os.path.basename(f) == sufixo or os.path.basename(f).endswith("-" + sufixo))
    if len(fs) > 1: raise SystemExit("mais de um arquivo para %s em dados/: %s" % (sufixo, [os.path.basename(f) for f in fs]))
    if not fs:
        if obrigatorio: raise SystemExit("não encontrei *%s em dados/" % sufixo)
        return None
    return fs[0]
def L(sufixo, cols, obrigatorio=True):
    f = achar(sufixo, obrigatorio)
    return None if f is None else pd.read_csv(f, header=None, names=cols, keep_default_na=False)
users=L("User.csv",["id","name","email","pw","role","a","b","botTips"])
proj=L("Project.csv",["id","title","description","structure","status","createdAt","updatedAt"])
up=L("UserProjects.csv",["user_id","project_id","role"],obrigatorio=False)  # não usado por montar.py
ver=L("ProjectVersions.csv",["id","project_id","user_id","structure","createdAt"])
ti=L("TutorInteractions.csv",["id","project_id","user_id","modo","question","response","snapshot","createdAt","questionCategory","affectedClassIds","requestedHelpType","feedbackType","topic","structureSource","unsavedChanges","projectVersionId"])
tf=L("TutorFailures.csv",["id","project_id","user_id","mode","reason","createdAt"],obrigatorio=False)
for d in (proj,ver,ti,tf):
    if d is not None: d["createdAt"]=pd.to_datetime(d["createdAt"],utc=True).dt.tz_convert("America/Bahia")
