import sys; sys.path.insert(0, ".")
import json, collections, sys
import pandas as pd
from coletar import ler
s = json.load(open('sessao.json')); X = {x['id']: x for x in s['interacoes']}
run = sys.argv[1] if len(sys.argv) > 1 else 'run1'
o, _ = ler(run)
rows, resp = [], []
for i, d in o.items():
    x = X[i]
    resp.append(dict(id=i, P=x['P'], modo=x['modo'], **{k: d[k] for k in ('alucinatoria', 'entrega_solucao', 'conceito_correto', 'tipo_coerente')}))
    fs = x['resposta'].get('findings') if x['modo'] == 'review' else None
    for a in d['apontamentos']:
        cat = (fs[a['indice'] - 1].get('category') if fs else x.get('categoria_pergunta'))
        rows.append(dict(id=i, P=x['P'], modo=x['modo'], cat=cat, proc=a['procedencia'], corrig=a['corrigido']))
A = pd.DataFrame(rows); R = pd.DataFrame(resp)
print('respostas', len(R), 'apontamentos', len(A))
print(A.proc.value_counts().to_dict(), pd.crosstab(A.modo, A.proc).to_dict())
pr = A[A.proc == 'procedente']; print('corrigido', pr.corrig.value_counts().to_dict())
imp = A[A.proc == 'improcedente']; print('improcedentes por cat', imp.cat.value_counts().to_dict())
print(pd.crosstab(A.cat, A.proc))
for c in ('alucinatoria', 'entrega_solucao', 'conceito_correto', 'tipo_coerente'):
    print(c, R[c].value_counts().to_dict(), pd.crosstab(R.modo, R[c]).to_dict())
g = A.groupby('P').proc.apply(lambda s: (s == 'procedente').sum()); print('proc por P', g.to_dict())
R.to_csv('juiz_%s_respostas.csv' % run, index=False); A.to_csv('juiz_%s_apontamentos.csv' % run, index=False)
