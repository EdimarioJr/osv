# -*- coding: utf-8 -*-
"""
Etapa 4, 2.4: falhas do tutor (tabela TutorFailures) dos participantes em 16/11, por modo e por motivo, e
conferência de que todas as interações de sessao.json têm resposta. Só contagens e códigos P.

Janela: do primeiro ao último registro (versão ou interação) de cada participante; à parte, o dia inteiro.
Uso: python falhas_tutor.py > falhas_tutor.md
"""
import datetime as dt
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
os.chdir(AQUI)
sys.path.insert(0, AQUI)
import pandas as pd  # noqa: E402

exec(open('load.py', encoding='utf-8').read())
D = dt.date(2026, 11, 16)
_lista = os.environ.get('EXCLUIR_EMAILS', '').split(',')
if os.path.exists(os.path.join(A, 'excluir_emails.txt')):
    _lista += open(os.path.join(A, 'excluir_emails.txt'), encoding='utf-8').read().replace(',', ' ').split()
_excluir = {e.strip().lower() for e in _lista if e.strip()}
sim = users.email.str.endswith('@sim.osv.test'); autor = users.email.str.lower().isin(_excluir)
part_ids = set(users[~sim & ~autor].id)
v = ver[ver.createdAt.dt.date.eq(D) & ver.user_id.isin(part_ids)]
t = ti[ti.createdAt.dt.date.eq(D) & ti.user_id.isin(part_ids)]
ev = pd.concat([v[['user_id', 'createdAt']], t[['user_id', 'createdAt']]])
ordem = ev.groupby('user_id').createdAt.min().sort_values().index.tolist()
cod = {u: 'P%02d' % (i + 1) for i, u in enumerate(ordem)}
ini = ev.groupby('user_id').createdAt.min(); fim = ev.groupby('user_id').createdAt.max()

p = print
p('# Etapa 4: falhas do tutor\n')
if tf is None:
    p('Sem exportação de TutorFailures em dados/.')
else:
    dia = tf[tf.createdAt.dt.date.eq(D) & tf.user_id.isin(set(cod))].copy()
    dia['P'] = dia.user_id.map(cod)
    dia['na_janela'] = [ini[u] <= c <= fim[u] for u, c in zip(dia.user_id, dia.createdAt)]
    jan = dia[dia.na_janela]
    p('- Linhas de TutorFailures dos participantes em 16/11: %d; dentro da janela da sessão de cada um: %d\n'
      % (len(dia), len(jan)))
    for titulo, df in (('Na janela da sessão', jan), ('Dia inteiro', dia)):
        p('## %s\n' % titulo)
        if not len(df):
            p('Nenhuma falha.\n')
            continue
        p('| Modo | Motivo | Falhas |\n|---|---|---|')
        for (m, r), n in df.groupby(['mode', 'reason']).size().items():
            p('| %s | %s | %d |' % (m, r, n))
        p('\n- Por participante: %s\n' % ', '.join('%s %d' % kv for kv in sorted(df.P.value_counts().items())))

s = json.load(open('sessao.json', encoding='utf-8'))
sem = [x['id'] for x in s['interacoes'] if not isinstance(x.get('resposta'), dict) or not x['resposta']]
vazias = [x['id'] for x in s['interacoes'] if isinstance(x.get('resposta'), dict) and
          not (x['resposta'].get('answer') if x['modo'] == 'ask' else
               (x['resposta'].get('findings') is not None or x['resposta'].get('summary')))]
p('## Interações com resposta\n')
p('- Interações em sessao.json: %d; sem resposta: %d%s; resposta sem conteúdo: %d%s'
  % (len(s['interacoes']), len(sem), (' (%s)' % ', '.join(sem)) if sem else '',
     len(vazias), (' (%s)' % ', '.join(vazias)) if vazias else ''))
