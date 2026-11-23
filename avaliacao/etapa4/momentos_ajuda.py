# -*- coding: utf-8 -*-
"""
Etapa 4, 2.3: quando e como os estudantes pediram ajuda. Tudo descritivo (n = 10), sem afirmar causa.

Usa dados/ (via load.py) e sessao.json (montar.py). Calcula os números para todas as interações e, à parte, só
para as do projeto da tarefa (campo `tarefa`).

Grava:
- momentos_ajuda_interacoes.csv: uma linha por interação, só números, categorias e códigos P (nenhum texto);
- momentos_ajuda.json: os agregados;
- momentos_ajuda.md: as tabelas dos agregados;
- fig/momentos_ajuda.pdf (interações por faixa de 5 min, por modo, barras lado a lado) e fig/ociosidade.pdf.

Sobre o convite do bot ("Precisa de ajuda?"): o aceite NÃO é registrado. Em frontend/src/components/TutorBot.tsx
o botão "Quero ajuda" só abre o painel do tutor; o backend guarda apenas a preferência botTips. O convite aparece
depois de 3 min sem mexer na modelagem (contados no navegador, inclusive edições não salvas). Aqui a ociosidade é
o tempo desde a última versão SALVA do mesmo projeto, então "compatível com o convite" (>= 3 min) é uma
aproximação: uma pergunta compatível pode não ter vindo do convite, e edições não salvas não aparecem.
"""
import json
import os
import re
import sys
import unicodedata

AQUI = os.path.dirname(os.path.abspath(__file__))
os.chdir(AQUI)
sys.path.insert(0, AQUI)
import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import matplotlib  # noqa: E402
matplotlib.use('Agg')
import matplotlib.pyplot as plt  # noqa: E402

exec(open('load.py', encoding='utf-8').read())   # users, ver, ti (datas em America/Bahia)
import datetime as dt  # noqa: E402

D = dt.date(2026, 11, 16)
LIMIAR_CONVITE = 3.0     # minutos
JANELA = 5.0             # minutos (repetição, pontual depois de avaliação, rajada)

# ---------- mesmo recorte e mesmos códigos de montar.py ----------
_lista = os.environ.get('EXCLUIR_EMAILS', '').split(',')
if os.path.exists(os.path.join(A, 'excluir_emails.txt')):
    _lista += open(os.path.join(A, 'excluir_emails.txt'), encoding='utf-8').read().replace(',', ' ').split()
_excluir = {e.strip().lower() for e in _lista if e.strip()}
sim = users.email.str.endswith('@sim.osv.test'); autor = users.email.str.lower().isin(_excluir)
part_ids = set(users[~sim & ~autor].id)
v = ver[ver.createdAt.dt.date.eq(D) & ver.user_id.isin(part_ids)].sort_values('createdAt')
t = ti[ti.createdAt.dt.date.eq(D) & ti.user_id.isin(part_ids)].sort_values('createdAt')
ev = pd.concat([v[['user_id', 'createdAt']], t[['user_id', 'createdAt']]])
ordem = ev.groupby('user_id').createdAt.min().sort_values().index.tolist()
cod = {u: 'P%02d' % (i + 1) for i, u in enumerate(ordem)}
ini = ev.groupby('user_id').createdAt.min(); fim = ev.groupby('user_id').createdAt.max()

s = json.load(open('sessao.json', encoding='utf-8'))
S = s['interacoes']
convite = {p['P']: p['convite_bot_ativo'] for p in s['participantes']}
if len(S) != len(t):
    sys.exit('sessao.json (%d interações) não bate com dados/ (%d): rode montar.py de novo.' % (len(S), len(t)))
for x, (_, r) in zip(S, t.iterrows()):
    if x['P'] != cod[r.user_id] or x['hora'] != r.createdAt.strftime('%H:%M:%S'):
        sys.exit('sessao.json não está alinhado com dados/ em %s: rode montar.py de novo.' % x['id'])


# ---------- auxiliares ----------
def norm(x):
    x = unicodedata.normalize('NFKD', x).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z]', '', x)


# Partes do enunciado (Apêndice A) e prefixos de nome, como em rubrica.py.
PARTES = {1: {'locadora': ('locad',)},
          2: {'veiculo': ('veicul',), 'carro': ('carro',), 'moto': ('moto',), 'caminhao': ('caminh',)},
          3: {'pessoa': ('pessoa',), 'cliente': ('client',), 'funcionario': ('funcion',)},
          4: {'aluguel': ('alug', 'locac')}}


def classes(e):
    return {c['id']: c for m in (e or {}).get('modules', []) for p in m.get('packages', []) for c in p.get('classes', [])}


def partes_com_classe(e):
    nomes = [norm(c.get('name') or '') for c in classes(e).values()]
    return [k for k, alvos in PARTES.items()
            if any(nm.startswith(pref) for nm in nomes for prefs in alvos.values() for pref in prefs)]


def citadas(x):
    r = x['resposta'] or {}
    if x['modo'] == 'review':
        return sorted({c for f in r.get('findings') or [] for c in (f.get('affectedClassIds') or [])})
    return sorted(set(r.get('affectedClassIds') or []))


def sem_posicao(c):
    return {k: v_ for k, v_ in c.items() if k != 'position'}


def mudou_citada(x):
    cit = citadas(x)
    if not cit or x['versao_seguinte'] is None:
        return None
    a, b = classes(x['estrutura']), classes(x['versao_seguinte'])
    return any(sem_posicao(a.get(c, {})) != sem_posicao(b.get(c, {})) for c in cit if c in a or c in b)


# ---------- por interação ----------
linhas = []
for x, (_, r) in zip(S, t.iterrows()):
    u = r.user_id
    vs = v[v.project_id == r.project_id]
    antes, depois = vs[vs.createdAt < r.createdAt], vs[vs.createdAt > r.createdAt]
    ocio = (r.createdAt - antes.createdAt.iloc[-1]).total_seconds() / 60 if len(antes) else np.nan
    dur = (fim[u] - ini[u]).total_seconds() / 60
    minuto = (r.createdAt - ini[u]).total_seconds() / 60
    pts = partes_com_classe(x['estrutura'])
    linhas.append(dict(
        id=x['id'], P=x['P'], tarefa=x['tarefa'], modo=x['modo'], hora=x['hora'],
        minuto=round(minuto, 2), terco=('início', 'meio', 'fim')[min(2, int(3 * minuto / dur))] if dur > 0 else 'início',
        ociosidade_min=round(ocio, 2) if ocio == ocio else np.nan,
        compativel_convite=bool(ocio >= LIMIAR_CONVITE) if ocio == ocio else False,
        convite_bot_ativo=convite[x['P']],
        n_classes=len(classes(x['estrutura'])),
        partes_com_classe=''.join(str(k) for k in pts), parte_em_andamento=max(pts) if pts else 0,
        pedido=x['pedido'], oferecido=x['oferecido'], assunto=x['assunto'], categoria=x['categoria_pergunta'],
        fora_do_escopo=(x['modo'] == 'ask' and (x['categoria_pergunta'] == 'outro' or x['assunto'] == 'outro')),
        min_ate_proxima_versao=round((depois.createdAt.iloc[0] - r.createdAt).total_seconds() / 60, 2) if len(depois) else np.nan,
        n_classes_citadas=len(citadas(x)), alterou_classe_citada=mudou_citada(x),
        _t=r.createdAt))
L = pd.DataFrame(linhas).sort_values(['P', '_t']).reset_index(drop=True)

# Repetição (mesmo P, mesmo assunto, até 5 min depois) e pontual até 5 min depois de uma avaliação geral.
L['repetida_5min'] = False; L['ask_apos_review_5min'] = False; L['intervalo_anterior_min'] = np.nan
for p, g in L.groupby('P'):
    idx = g.index.tolist()
    for k, i in enumerate(idx):
        if k:
            L.loc[i, 'intervalo_anterior_min'] = round((L.loc[i, '_t'] - L.loc[idx[k - 1], '_t']).total_seconds() / 60, 2)
        for j in idx[:k]:
            dmin = (L.loc[i, '_t'] - L.loc[j, '_t']).total_seconds() / 60
            if dmin <= JANELA:
                if L.loc[i, 'assunto'] and L.loc[i, 'assunto'] == L.loc[j, 'assunto']:
                    L.loc[i, 'repetida_5min'] = True
                if L.loc[i, 'modo'] == 'ask' and L.loc[j, 'modo'] == 'review':
                    L.loc[i, 'ask_apos_review_5min'] = True


def rajadas(g):
    """Rajada: 3 ou mais interações do mesmo participante em 5 min; janelas sobrepostas viram uma só."""
    ts = sorted(g._t); grupos, atual = [], set()
    for k in range(len(ts) - 2):
        if (ts[k + 2] - ts[k]).total_seconds() / 60 <= JANELA:
            janela = {k, k + 1, k + 2}
            if atual and min(janela) <= max(atual):
                atual |= janela
            else:
                if atual: grupos.append(atual)
                atual = janela
    if atual: grupos.append(atual)
    return grupos


def q(serie):
    s_ = pd.Series(serie).dropna()
    if not len(s_):
        return dict(n=0)
    return dict(n=int(len(s_)), mediana=round(float(s_.median()), 1), q1=round(float(s_.quantile(.25)), 1),
                q3=round(float(s_.quantile(.75)), 1), min=round(float(s_.min()), 1), max=round(float(s_.max()), 1))


def prop(df, col):
    d = df[df[col].notna()]
    return dict(sim=int((d[col] == True).sum()), n=int(len(d)))  # noqa: E712


def agregados(df):
    E = {'interacoes': int(len(df)), 'por_modo': df.modo.value_counts().to_dict()}
    faixa = (df.minuto // 5 * 5).astype(int)
    E['por_faixa_5min'] = {int(k): {m: int(n) for m, n in g.modo.value_counts().items()} for k, g in df.groupby(faixa)}
    E['por_terco'] = {k: {m: int(n) for m, n in g.modo.value_counts().items()} for k, g in df.groupby('terco')}
    E['intervalo_entre_interacoes_min'] = q(df.intervalo_anterior_min)
    rj = {p: rajadas(g) for p, g in df.groupby('P')}
    E['rajadas'] = dict(total=sum(len(r) for r in rj.values()), participantes=sorted(p for p, r in rj.items() if r),
                        interacoes_em_rajada=sum(len(x) for r in rj.values() for x in r))
    E['ociosidade_antes_min'] = q(df.ociosidade_min)
    E['sem_versao_anterior_no_projeto'] = int(df.ociosidade_min.isna().sum())
    E['compativeis_convite'] = dict(
        total=int(df.compativel_convite.sum()),
        convite_ativo=int((df.compativel_convite & df.convite_bot_ativo).sum()),
        convite_desligado=int((df.compativel_convite & ~df.convite_bot_ativo).sum()),
        interacoes_com_convite_ativo=int(df.convite_bot_ativo.sum()),
        participantes_com_convite_ativo=sorted(df[df.convite_bot_ativo].P.unique().tolist()))
    E['assunto_x_parte'] = pd.crosstab(df.assunto.fillna('(sem assunto)'), df.parte_em_andamento).to_dict()
    E['fora_do_escopo'] = int(df.fora_do_escopo.sum())
    rv = df[df.modo == 'review']
    E['review_primeiro_minuto'] = {p: round(float(g.minuto.min()), 1) for p, g in rv.groupby('P')}
    E['review_por_terco'] = rv.terco.value_counts().to_dict()
    E['review_participantes'] = int(rv.P.nunique())
    E['seguimento_alterou_classe_citada'] = dict(
        geral=prop(df, 'alterou_classe_citada'),
        por_modo={m: prop(g, 'alterou_classe_citada') for m, g in df.groupby('modo')},
        por_oferecido={o: prop(g, 'alterou_classe_citada') for o, g in df.groupby(df.oferecido.fillna('(nenhum)'))})
    E['sem_versao_seguinte'] = int(df.min_ate_proxima_versao.isna().sum())
    E['min_ate_proxima_versao'] = q(df.min_ate_proxima_versao)
    E['repetidas_5min'] = int(df.repetida_5min.sum())
    E['ask_ate_5min_apos_review'] = int(df.ask_apos_review_5min.sum())
    return E


E = {'todas': agregados(L), 'so_tarefa': agregados(L[L.tarefa]),
     'aceite_do_convite_registrado': False,
     'nota': 'Aceite do convite não é registrado (TutorBot.tsx só abre o painel). "Compatível com o convite" = '
             '>= 3 min desde a última versão salva do mesmo projeto; o convite real usa o tempo sem mexer, no navegador.'}
json.dump(E, open('momentos_ajuda.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1, default=str)
L.drop(columns=['_t']).to_csv('momentos_ajuda_interacoes.csv', index=False)

# ---------- figuras (paleta e estilo de graficos.py) ----------
AZ, LA, AG = '#2a78d6', '#eb6834', '#1baf7a'
TX, TX2, GRID, NEU = '#0b0b0b', '#52514e', '#e4e3df', '#d9d8d3'
plt.rcParams.update({'font.family': 'DejaVu Serif', 'font.size': 9, 'axes.edgecolor': TX2, 'axes.labelcolor': TX,
                     'xtick.color': TX2, 'ytick.color': TX2, 'axes.spines.top': False, 'axes.spines.right': False,
                     'axes.linewidth': 0.6, 'xtick.major.width': 0.6, 'ytick.major.width': 0.6, 'legend.frameon': False})
W = 6.1
os.makedirs('fig', exist_ok=True)

faixa = (L.minuto // 5 * 5).astype(int)
fx = sorted(faixa.unique()); fx = list(range(0, max(fx) + 5, 5))
cont = pd.crosstab(faixa, L.modo).reindex(fx, fill_value=0)
fig, ax = plt.subplots(figsize=(W, 2.6))
x = np.arange(len(fx)); w = 0.4
for k, (m, cor, rot) in enumerate((('ask', AZ, 'Pontual (ask)'), ('review', LA, 'Avaliação geral (review)'))):
    ys = cont[m] if m in cont else np.zeros(len(fx))
    ax.bar(x + (k - 0.5) * w, ys, w, color=cor, label=rot, edgecolor='white', linewidth=0.5)
ax.set_xticks(x); ax.set_xticklabels(['%d–%d' % (a, a + 5) for a in fx], rotation=45, ha='right', fontsize=7)
ax.set_xlabel('Minuto da sessão do participante'); ax.set_ylabel('Interações')
ax.yaxis.grid(True, color=GRID, linewidth=0.6); ax.set_axisbelow(True)
ax.yaxis.set_major_locator(matplotlib.ticker.MaxNLocator(integer=True)); ax.legend(loc='lower center', bbox_to_anchor=(0.5, 1.0), ncol=2)
fig.savefig('fig/momentos_ajuda.pdf', bbox_inches='tight'); plt.close(fig)

oc = L.ociosidade_min.dropna()
fig, ax = plt.subplots(figsize=(W, 2.4))
lim = max(LIMIAR_CONVITE + 2, float(np.ceil(oc.max())) + 1) if len(oc) else 10
ax.hist(oc, bins=np.arange(0, lim + 0.5, 0.5), color=AZ, edgecolor='white', linewidth=0.5)
ax.axvline(LIMIAR_CONVITE, color=LA, linewidth=1.2, linestyle='--')
ax.text(LIMIAR_CONVITE, ax.get_ylim()[1] * 0.95, '  3 min (convite do bot)', color=LA, va='top', fontsize=8)
ax.set_xlabel('Minutos desde a última versão salva do projeto até a pergunta'); ax.set_ylabel('Interações')
ax.yaxis.grid(True, color=GRID, linewidth=0.6); ax.set_axisbelow(True)
ax.yaxis.set_major_locator(matplotlib.ticker.MaxNLocator(integer=True))
fig.savefig('fig/ociosidade.pdf', bbox_inches='tight'); plt.close(fig)


# ---------- relatório ----------
def md(E, titulo):
    o = ['## %s\n' % titulo, '- Interações: %d (%s)' % (E['interacoes'], ', '.join('%s %d' % kv for kv in E['por_modo'].items()))]
    o.append('\n**Interações por faixa de 5 min da sessão**\n\n| Faixa (min) | ask | review |\n|---|---|---|')
    o += ['| %d–%d | %d | %d |' % (k, k + 5, d.get('ask', 0), d.get('review', 0)) for k, d in sorted(E['por_faixa_5min'].items())]
    o.append('\n**Por terço da sessão de cada participante**\n\n| Terço | ask | review |\n|---|---|---|')
    o += ['| %s | %d | %d |' % (k, E['por_terco'].get(k, {}).get('ask', 0), E['por_terco'].get(k, {}).get('review', 0))
          for k in ('início', 'meio', 'fim')]
    qq = lambda d: ('mediana %.1f (Q1 %.1f, Q3 %.1f; mín. %.1f, máx. %.1f; n = %d)' % (d['mediana'], d['q1'], d['q3'], d['min'], d['max'], d['n'])) if d.get('n') else 'sem dados'  # noqa: E731
    o.append('\n**Ritmo**\n')
    o.append('- Intervalo entre interações seguidas do mesmo participante (min): ' + qq(E['intervalo_entre_interacoes_min']))
    rj = E['rajadas']
    o.append('- Rajadas (3+ interações em 5 min): %d, com %d interações, em %s' % (rj['total'], rj['interacoes_em_rajada'], ', '.join(rj['participantes']) or 'ninguém'))
    c = E['compativeis_convite']
    o.append('\n**Ociosidade antes da pergunta** (desde a última versão salva do mesmo projeto)\n')
    o.append('- ' + qq(E['ociosidade_antes_min']) + '; sem versão anterior no projeto: %d' % E['sem_versao_anterior_no_projeto'])
    o.append('- Depois de 3 min ou mais sem salvar: %d (convite ativo: %d; convite desligado: %d). Interações de quem tinha o convite ativo: %d (%s)'
             % (c['total'], c['convite_ativo'], c['convite_desligado'], c['interacoes_com_convite_ativo'], ', '.join(c['participantes_com_convite_ativo']) or 'ninguém'))
    partes = sorted({int(k) for k in E['assunto_x_parte']})
    assuntos = sorted({a for d in E['assunto_x_parte'].values() for a in d})
    o.append('\n**Assunto da pergunta × parte do enunciado em andamento** (maior parte com alguma classe; 0 = nenhuma)\n')
    o.append('| Assunto | ' + ' | '.join('Parte %d' % k for k in partes) + ' |')
    o.append('|---|' + '---|' * len(partes))
    o += ['| %s | %s |' % (a, ' | '.join(str(E['assunto_x_parte'][k].get(a, 0)) for k in partes)) for a in assuntos]
    o.append('- Perguntas fora do escopo (outro): %d' % E['fora_do_escopo'])
    o.append('\n**Avaliação geral (review)**\n')
    o.append('- Participantes que usaram: %d; por terço: %s' % (E['review_participantes'], ', '.join('%s %d' % (k, E['review_por_terco'].get(k, 0)) for k in ('início', 'meio', 'fim'))))
    o.append('- Primeiro uso (minuto): ' + (', '.join('%s %.1f' % kv for kv in sorted(E['review_primeiro_minuto'].items())) or 'ninguém'))
    sg = E['seguimento_alterou_classe_citada']
    f = lambda d: '%d/%d' % (d['sim'], d['n'])  # noqa: E731
    o.append('\n**Seguimento**\n')
    o.append('- Próxima versão alterou alguma classe citada na resposta: %s (só respostas com classe citada e com versão seguinte)' % f(sg['geral']))
    o.append('- Por modo: ' + ', '.join('%s %s' % (k, f(d)) for k, d in sg['por_modo'].items()))
    o.append('- Por tipo de ajuda oferecido: ' + ', '.join('%s %s' % (k, f(d)) for k, d in sg['por_oferecido'].items()))
    o.append('- Tempo até a próxima versão (min): ' + qq(E['min_ate_proxima_versao']) + '; sem versão seguinte: %d' % E['sem_versao_seguinte'])
    o.append('- Mesmo assunto de novo em até 5 min: %d; pergunta pontual até 5 min depois de uma avaliação geral: %d'
             % (E['repetidas_5min'], E['ask_ate_5min_apos_review']))
    return '\n'.join(o) + '\n'


with open('momentos_ajuda.md', 'w', encoding='utf-8', newline='\n') as f:
    f.write('# Etapa 4: quando e como os estudantes pediram ajuda\n\n')
    f.write('Descritivo, n = 10, sem afirmar causa. Minuto da sessão contado desde o primeiro registro do participante.\n\n')
    f.write('> ' + E['nota'] + '\n\n')
    f.write(md(E['todas'], 'Todas as interações'))
    f.write('\n' + md(E['so_tarefa'], 'Só o projeto da tarefa'))
print('interações: %d | só tarefa: %d | figuras: fig/momentos_ajuda.pdf, fig/ociosidade.pdf' % (len(L), int(L.tarefa.sum())))
