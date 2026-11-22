"""Monta o conjunto da sessão de 16/11/2026 (sem simulados, sem o autor), anonimizado por código."""
import sys, json, re, datetime as dt
sys.path.insert(0, '.')
exec(open('load.py').read())
D = dt.date(2026, 11, 16)
sim = users.email.str.endswith('@sim.osv.test'); import os; autor = users.email.str.lower().isin([e.strip().lower() for e in os.environ.get('EXCLUIR_EMAILS', '').split(',') if e.strip()])
part_ids = set(users[~sim & ~autor].id)
v = ver[ver.createdAt.dt.date.eq(D) & ver.user_id.isin(part_ids)].sort_values('createdAt')
t = ti[ti.createdAt.dt.date.eq(D) & ti.user_id.isin(part_ids)].sort_values('createdAt')
ev = pd.concat([v[['user_id', 'createdAt']], t[['user_id', 'createdAt']]])
ordem = ev.groupby('user_id').createdAt.min().sort_values().index.tolist()
cod = {u: 'P%02d' % (i + 1) for i, u in enumerate(ordem)}
def classes(e):
    return {c['id']: c for m in e.get('modules', []) for p in m.get('packages', []) for c in p.get('classes', [])}
# projeto da tarefa: o projeto do participante com mais classes no fim (os outros são exercício de ambientação)
proj_tarefa = {}
for u in ordem:
    ps = v[v.user_id == u].project_id.unique()
    proj_tarefa[u] = max(ps, key=lambda p: (len(classes(json.loads(v[v.project_id == p].structure.iloc[-1]))), v[v.project_id == p].createdAt.max()))
PII = re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+|\d{3}\.?\d{3}\.?\d{3}-?\d{2}|\(?\d{2}\)?\s?9?\d{4}-?\d{4}')
inter = []
for i, (_, r) in enumerate(t.iterrows()):
    vs = v[v.project_id == r.project_id]
    depois = vs[vs.createdAt > r.createdAt]
    final = json.loads(vs.structure.iloc[-1]) if len(vs) else None
    inter.append(dict(id='I%03d' % (i + 1), P=cod[r.user_id], tarefa=bool(r.project_id == proj_tarefa[r.user_id]),
                      hora=r.createdAt.strftime('%H:%M:%S'), modo=r.modo.lower(), pergunta=r.question,
                      pii_na_pergunta=bool(PII.search(r.question or '')),
                      resposta=json.loads(r.response), estrutura=json.loads(r.snapshot),
                      versao_seguinte=json.loads(depois.structure.iloc[0]) if len(depois) else None,
                      modelo_final=final if len(depois) else None,
                      pedido=r.requestedHelpType or None, oferecido=r.feedbackType or None, assunto=r.topic or None,
                      categoria_pergunta=r.questionCategory or None, origem=r.structureSource or None,
                      nao_salva=None if r.unsavedChanges == '' else r.unsavedChanges == 'true'))
part = []
for u in ordem:
    vu, tu = v[v.user_id == u], t[t.user_id == u]
    e = pd.concat([vu.createdAt, tu.createdAt])
    vt = v[v.project_id == proj_tarefa[u]]
    part.append(dict(P=cod[u], projetos=int(vu.project_id.nunique()), versoes=len(vu), versoes_tarefa=len(vt),
                     inicio=e.min().strftime('%H:%M'), fim=e.max().strftime('%H:%M'),
                     duracao_min=round((e.max() - e.min()).total_seconds() / 60, 1),
                     ask=int((tu.modo == 'ASK').sum()), review=int((tu.modo == 'REVIEW').sum()),
                     convite_bot_ativo=bool(users.set_index('id').botTips[u] == 'true'),
                     modelo_final=json.loads(vt.structure.iloc[-1])))
json.dump(dict(interacoes=inter, participantes=part), open('sessao.json', 'w'), ensure_ascii=False, indent=1)
print(len(part), len(inter), sum(x['pii_na_pergunta'] for x in inter), [p['P'] + ':' + str(p['ask']) + '/' + str(p['review']) for p in part])
