"""Figuras e estatísticas da Seção 5.6 (Etapa 4). Gera PDFs em fig/ e estatisticas.json."""
import csv, json, os, sys, collections, datetime as dt
sys.path.insert(0, '.')
import numpy as np, pandas as pd
from scipy import stats
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Patch
from matplotlib.lines import Line2D

# Execução do juiz usada nas figuras: python graficos.py [execucao] (padrão api_run1; run1 = antiga, por subagentes).
RUN = sys.argv[1] if len(sys.argv) > 1 else 'api_run1'
os.makedirs('fig', exist_ok=True)
# paleta de referência (dataviz): azul, laranja, água; tinta e neutros
AZ, LA, AG, VM = '#2a78d6', '#eb6834', '#1baf7a', '#e34948'
TX, TX2, GRID, NEU = '#0b0b0b', '#52514e', '#e4e3df', '#d9d8d3'
SEQ = ['#ffffff', '#cde2fb', '#9ec5f4', '#6da7ec', '#3987e5', '#256abf', '#184f95']
plt.rcParams.update({'font.family': 'DejaVu Serif', 'font.size': 9, 'axes.edgecolor': TX2, 'axes.labelcolor': TX,
                     'xtick.color': TX2, 'ytick.color': TX2, 'axes.spines.top': False, 'axes.spines.right': False,
                     'axes.linewidth': 0.6, 'xtick.major.width': 0.6, 'ytick.major.width': 0.6, 'legend.frameon': False})
W = 6.1  # largura útil em polegadas (~15,5 cm)

s = json.load(open('sessao.json'))
X = {x['id']: x for x in s['interacoes']}
P = [p['P'] for p in s['participantes']]
A = pd.read_csv('juiz_%s_apontamentos.csv' % RUN); R = pd.read_csv('juiz_%s_respostas.csv' % RUN)
rub = pd.DataFrame(json.load(open('rubrica.json')))
E = {'execucao_juiz': RUN}

def wilson(k, n, z=1.96):
    if n == 0: return (np.nan, np.nan)
    p = k / n; d = 1 + z * z / n; c = p + z * z / (2 * n); h = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return (round(100 * (c - h) / d, 1), round(100 * (c + h) / d, 1))

def salvar(fig, nome):
    fig.savefig('fig/%s.pdf' % nome, bbox_inches='tight'); fig.savefig('fig/%s.png' % nome, dpi=110, bbox_inches='tight'); plt.close(fig)

# ---------- versões por participante (da exportação) ----------
exec(open('load.py').read())
A = pd.read_csv('juiz_%s_apontamentos.csv' % RUN)
D = dt.date(2026, 11, 16)
codigo = {}
v16 = ver[ver.createdAt.dt.date.eq(D)]
t16 = ti[ti.createdAt.dt.date.eq(D)]
ordem = pd.concat([v16[['user_id', 'createdAt']], t16[['user_id', 'createdAt']]])
for u in [u for u in ordem.groupby('user_id').createdAt.min().sort_values().index]:
    if u in set(t16.user_id): codigo[u] = 'P%02d' % (len(codigo) + 1)
v16 = v16[v16.user_id.isin(codigo)].copy(); v16['P'] = v16.user_id.map(codigo)
t16 = t16[t16.user_id.isin(codigo)].copy(); t16['P'] = t16.user_id.map(codigo)
def ncl(sj):
    e = json.loads(sj); return sum(len(pk.get('classes', [])) for m in e.get('modules', []) for pk in m.get('packages', []))
v16['ncl'] = v16.structure.map(ncl)
base = dt.datetime(2026, 11, 16, 16, 30, tzinfo=v16.createdAt.iloc[0].tzinfo)
mins = lambda ts: (ts - base).dt.total_seconds() / 60

# ---------- Figura 1: linha do tempo ----------
fig, ax = plt.subplots(figsize=(W, 3.3))
for i, p in enumerate(P):
    y = len(P) - 1 - i
    vv = v16[v16.P == p]
    ax.plot([mins(vv.createdAt).min(), mins(vv.createdAt).max()], [y, y], color=GRID, lw=6, solid_capstyle='round', zorder=1)
    ax.scatter(mins(vv.createdAt), [y] * len(vv), marker='|', s=40, color=TX2, lw=0.6, zorder=2)
    tt = t16[t16.P == p]
    a, r = tt[tt.modo == 'ASK'], tt[tt.modo == 'REVIEW']
    ax.scatter(mins(a.createdAt), [y] * len(a), s=30, color=AZ, edgecolor='white', lw=0.8, zorder=3)
    ax.scatter(mins(r.createdAt), [y] * len(r), s=46, marker='D', color=LA, edgecolor='white', lw=0.8, zorder=4)
ax.set_yticks(range(len(P))); ax.set_yticklabels(P[::-1])
xt = list(range(0, 55, 10)); ax.set_xticks(xt); ax.set_xticklabels(['16h%02d' % (30 + m) if 30 + m < 60 else '17h%02d' % (m - 30) for m in xt])
ax.set_xlim(-1, 50); ax.grid(axis='x', color=GRID, lw=0.5); ax.set_axisbelow(True)
ax.legend(handles=[Line2D([], [], marker='|', ls='', color=TX2, label='versão registrada'),
                   Line2D([], [], marker='o', ls='', color=AZ, label='pergunta'),
                   Line2D([], [], marker='D', ls='', color=LA, label='avaliação do projeto')],
          loc='upper center', bbox_to_anchor=(0.5, 1.13), ncol=3, fontsize=8)
salvar(fig, 'linha_tempo')

# ---------- Figura 2: tamanho do modelo ao longo da sessão ----------
fig, axs = plt.subplots(2, 5, figsize=(W, 2.9), sharex=True, sharey=True)
for ax, p in zip(axs.flat, P):
    vv = v16[v16.P == p].sort_values('createdAt')
    for pid, g in vv.groupby('project_id'):
        ax.step(mins(g.createdAt), g.ncl, where='post', color=AZ, lw=1.4)
    tt = t16[t16.P == p]
    for _, r in tt.iterrows():
        ax.axvline(mins(pd.Series([r.createdAt])).iloc[0], color=LA if r.modo == 'REVIEW' else TX2, lw=0.5, alpha=0.6, ymax=0.12)
    ax.axhline(9, color=TX2, lw=0.5, ls=(0, (2, 2)))
    ax.set_title(p, fontsize=8, color=TX, pad=2); ax.grid(axis='y', color=GRID, lw=0.4); ax.set_axisbelow(True)
for ax in axs[1]: ax.set_xticks([0, 40]); ax.set_xticklabels(['16h30', '17h10'], fontsize=7)
for ax in axs[:, 0]: ax.set_ylabel('classes', fontsize=8)
axs[0, 0].set_ylim(0, 10.5); axs[0, 0].set_yticks([0, 3, 6, 9])
salvar(fig, 'evolucao_modelos')

# ---------- Figura 3: ajuda pedida x oferecida ----------
a = pd.DataFrame([{'pedido': x['pedido'], 'oferecido': x['oferecido']} for x in s['interacoes'] if x['modo'] == 'ask'])
ordem_t = ['corretivo', 'explicacao_conceitual', 'sugestao_arquitetural', 'alerta_conjuntista', 'outro']
rot = {'corretivo': 'Corretivo', 'explicacao_conceitual': 'Explicação\nconceitual', 'sugestao_arquitetural': 'Sugestão\narquitetural',
       'alerta_conjuntista': 'Alerta\nconjuntista', 'outro': 'Outro'}
lin = [t for t in ordem_t if t in set(a.pedido)]; col = [t for t in ordem_t[:4]]
M = np.array([[((a.pedido == l) & (a.oferecido == c)).sum() for c in col] for l in lin])
fig, ax = plt.subplots(figsize=(W * 0.62, 2.6))
vmax = M.max()
for i in range(len(lin)):
    for j in range(len(col)):
        k = M[i, j]; cor = SEQ[min(6, int(np.ceil(6 * k / vmax)))] if k else '#f7f7f5'
        ax.add_patch(plt.Rectangle((j, len(lin) - 1 - i), 0.96, 0.96, color=cor, lw=0))
        ax.text(j + 0.48, len(lin) - 1 - i + 0.48, str(k), ha='center', va='center', fontsize=9,
                color='white' if k / vmax > 0.55 else TX, fontweight='bold' if lin[i] == col[j] else 'normal')
ax.set_xlim(0, len(col)); ax.set_ylim(0, len(lin))
ax.set_xticks([j + 0.48 for j in range(len(col))]); ax.set_xticklabels([rot[c] for c in col], fontsize=7.5)
ax.set_yticks([len(lin) - 1 - i + 0.48 for i in range(len(lin))]); ax.set_yticklabels([rot[l] for l in lin], fontsize=7.5)
ax.set_xlabel('ajuda oferecida pelo tutor'); ax.set_ylabel('ajuda pedida (classificada pelo tutor)')
for sp in ax.spines.values(): sp.set_visible(False)
ax.tick_params(length=0)
salvar(fig, 'pedido_oferecido')

# ---------- Figura 4: destino dos apontamentos por categoria ----------
A['catg'] = A.cat.str.replace('duvida_', '', regex=False).replace({'validacao_estrutura': 'validação da estrutura', 'heranca': 'herança',
            'abstracao': 'abstração', 'associacao': 'associação', 'agregacao': 'agregação', 'instanciacao': 'instanciação'})
def destino(r):
    if r.proc == 'nao_se_aplica': return 'sem afirmação de erro'
    if r.proc == 'improcedente': return 'improcedente'  # aparece em api_run1/api_run2, não em run1/run2
    return {'sim': 'procedente, corrigido', 'nao': 'procedente, não corrigido', 'sem_versao_posterior': 'procedente, sem versão posterior'}[r.corrig]
A['dest'] = A.apply(destino, axis=1)
cats = A.groupby('catg').size().sort_values().index.tolist()
ords = ['procedente, corrigido', 'procedente, não corrigido', 'procedente, sem versão posterior', 'improcedente', 'sem afirmação de erro']
cores = [AG, LA, '#f6c58f', VM, NEU]
ords, cores = map(list, zip(*[(o, c) for o, c in zip(ords, cores) if (A.dest == o).any()]))  # só categorias presentes
fig, ax = plt.subplots(figsize=(W, 2.8))
left = np.zeros(len(cats))
for o, c in zip(ords, cores):
    v = np.array([((A.catg == k) & (A.dest == o)).sum() for k in cats])
    ax.barh(range(len(cats)), v, left=left, color=c, height=0.62, edgecolor='white', lw=1.2, label=o)
    left += v
for i, t in enumerate(left): ax.text(t + 0.2, i, str(int(t)), va='center', fontsize=8, color=TX2)
ax.set_yticks(range(len(cats))); ax.set_yticklabels(cats, fontsize=8); ax.set_xlabel('apontamentos'); ax.set_xticks(range(0, 21, 5))
ax.grid(axis='x', color=GRID, lw=0.5); ax.set_axisbelow(True); ax.spines['left'].set_visible(False); ax.tick_params(axis='y', length=0)
ax.legend(loc='lower right', fontsize=7.5)
salvar(fig, 'apontamentos')

# ---------- Figura 5: conceitos nos modelos finais ----------
conc = [('Classes de referência (de 9)', lambda r: r.classes_ref / 9), ('Veiculo abstrata', lambda r: float(r.veiculo_abstrata)),
        ('Herança de Veiculo (3)', lambda r: r.heranca_veiculos / 3), ('Pessoa abstrata', lambda r: float(r.pessoa_abstrata)),
        ('Herança de Pessoa (2)', lambda r: r.heranca_pessoas / 2), ('Redefinição (3 subclasses)', lambda r: r.redefinicao_subclasses / 3),
        ('Sobrecarga em Aluguel', lambda r: float(r.sobrecarga_aluguel)), ('Senha privada', lambda r: float(r.senha_privada)),
        ('Verificar senha', lambda r: float(r.verificar_senha)), ('Aluguel associado (2)', lambda r: r.aluguel_associado / 2),
        ('10 objetos registrados', lambda r: float(r.objetos == 10))]
rb = rub.set_index('P').loc[P].reset_index()
Mz = np.array([[f(r) for _, f in conc] for _, r in rb.iterrows()])
fig, ax = plt.subplots(figsize=(W, 3.0))
for i in range(len(P)):
    for j in range(len(conc)):
        v = Mz[i, j]; cor = '#f7f7f5' if v == 0 else SEQ[1 + int(round(v * 5))]
        ax.add_patch(plt.Rectangle((j, len(P) - 1 - i), 0.94, 0.9, color=cor, lw=0))
        if j in (2, 5) and rb.iloc[i].assinaturas_divergentes and v < 1 and j == 5:
            ax.text(j + 0.47, len(P) - 1 - i + 0.45, 'S', ha='center', va='center', fontsize=7, color=VM, fontweight='bold')
ax.set_xlim(0, len(conc)); ax.set_ylim(0, len(P))
ax.set_xticks([j + 0.47 for j in range(len(conc))]); ax.set_xticklabels([c for c, _ in conc], rotation=40, ha='right', fontsize=7.5)
ax.set_yticks([len(P) - 1 - i + 0.45 for i in range(len(P))]); ax.set_yticklabels(P, fontsize=8)
for sp in ax.spines.values(): sp.set_visible(False)
ax.tick_params(length=0)
ax.legend(handles=[Patch(color='#f7f7f5', label='ausente'), Patch(color=SEQ[3], label='parcial'), Patch(color=SEQ[6], label='completo'),
                   Line2D([], [], marker='$S$', ls='', color=VM, label='sobrecarga no lugar da redefinição')],
          loc='upper center', bbox_to_anchor=(0.5, 1.12), ncol=4, fontsize=7.5)
salvar(fig, 'modelos_finais')

# ---------- Questionário ----------
rows = list(csv.reader(open('forms/questionario_pos_sessao_sem_email.csv', encoding='utf-8')))
cols = [c for c in rows[0] if c != 'Nome de usuário']
Q = [dict(zip(cols, r)) for r in rows[1:]]
num = lambda x: int(x[0]) if x and x[0].isdigit() else np.nan
sus = [c for c in cols if c.startswith('Usabilidade')]; tut = [c for c in cols if c.startswith('Percepção')]
S = np.array([[num(r[c]) for c in sus] for r in Q])
contrib = np.concatenate([S[:, 0::2] - 1, 5 - S[:, 1::2]], axis=1)
esc = contrib.sum(1) * 2.5
rng = np.random.default_rng(2026)
boot = np.array([rng.choice(esc, len(esc)).mean() for _ in range(10000)])
k = contrib.shape[1]; alpha = k / (k - 1) * (1 - contrib.var(0, ddof=1).sum() / contrib.sum(1).var(ddof=1))
w = stats.wilcoxon(esc - 68, alternative='two-sided')
E['sus'] = dict(n=len(esc), media=round(esc.mean(), 1), dp=round(esc.std(ddof=1), 1), mediana=float(np.median(esc)),
               ic95_media_bootstrap=[round(x, 1) for x in np.percentile(boot, [2.5, 97.5])], alfa_cronbach=round(alpha, 2),
               wilcoxon_vs68=dict(W=float(w.statistic), p=round(float(w.pvalue), 3)), acima_68=int((esc > 68).sum()),
               escores=sorted(esc.tolist()))
# Figura 6: SUS
fig, ax = plt.subplots(figsize=(W, 1.5))
ax.axvspan(0, 68, color='#f7f7f5', zorder=0)
ax.axvline(68, color=TX2, lw=0.8, ls=(0, (3, 2))); ax.text(68.6, 1.36, 'média de referência da SUS (68)', fontsize=7.5, color=TX2, ha='left')
lo, hi = E['sus']['ic95_media_bootstrap']
ax.plot([lo, hi], [0.55, 0.55], color=AZ, lw=2); ax.scatter([esc.mean()], [0.55], color=AZ, s=40, zorder=3)
ax.text(hi + 1, 0.55, ('média %.1f (IC 95%% %.1f–%.1f)' % (esc.mean(), lo, hi)).replace('.', ','), va='center', fontsize=7.5, color=TX)
ys = 1 + (pd.Series(esc).groupby(esc).cumcount().values) * 0.12
ax.scatter(esc, ys - 0.1, s=34, color=AZ, edgecolor='white', lw=0.8, zorder=3)
ax.set_xlim(40, 100); ax.set_ylim(0.3, 1.5); ax.set_yticks([]); ax.spines['left'].set_visible(False)
ax.set_xlabel('escore SUS (0 a 100)')
salvar(fig, 'sus')
# Figura 7: Likert do tutor (divergente)
curtos = ['Fácil de entender', 'Usou os conceitos da aula', 'Foi confuso ou difícil de aplicar*', 'Ajudou a identificar o erro',
          'Consegui corrigir sozinho', 'Orientou sem dar a resposta', 'Detalhe adequado', 'Tecnicamente correto',
          'Apontou problemas inexistentes*', 'Dependi do tutor*', 'Avaliação do projeto foi útil', 'Instruções claras', 'Usaria de novo']
T = np.array([[num(r[c]) for c in tut] for r in Q])
cor = {1: '#c23b3a', 2: '#f2a3a2', 3: NEU, 4: '#86b6ef', 5: AZ}
fig, ax = plt.subplots(figsize=(W, 3.6))
for i in range(13):
    y = 12 - i; v = T[:, i]; cnt = {k: int((v == k).sum()) for k in range(1, 6)}
    start = -(cnt[1] + cnt[2] + cnt[3] / 2)
    for kk in range(1, 6):
        if cnt[kk]:
            ax.barh(y, cnt[kk], left=start, color=cor[kk], height=0.66, edgecolor='white', lw=1)
            if cnt[kk] >= 2: ax.text(start + cnt[kk] / 2, y, str(cnt[kk]), ha='center', va='center', fontsize=7, color='white' if kk in (1, 5) else TX)
            start += cnt[kk]
ax.axvline(0, color=TX2, lw=0.6)
ax.set_yticks(range(13)); ax.set_yticklabels(curtos[::-1], fontsize=7.8)
ax.set_xlim(-10.5, 10.5); ax.set_xticks([-10, -5, 0, 5, 10]); ax.set_xticklabels(['10', '5', '0', '5', '10'])
ax.set_xlabel('participantes (discordância à esquerda, concordância à direita)')
ax.spines['left'].set_visible(False); ax.tick_params(axis='y', length=0)
ax.legend(handles=[Patch(color=cor[k], label=l) for k, l in zip(range(1, 6), ['discordo totalmente', 'discordo', 'neutro', 'concordo', 'concordo totalmente'])],
          loc='upper center', bbox_to_anchor=(0.42, 1.1), ncol=5, fontsize=7)
salvar(fig, 'likert_tutor')

# ---------- Estatísticas complementares ----------
pr = A[A.proc == 'procedente']
k_corr, n_corr = int((pr.corrig == 'sim').sum()), len(pr)
com_v = pr[pr.corrig != 'sem_versao_posterior']
k_imp, n_afirm = int((A.proc == 'improcedente').sum()), int((A.proc != 'nao_se_aplica').sum())
k_aluc, k_coer = int((R.alucinatoria == 'sim').sum()), int((a.pedido == a.oferecido).sum())
E['proporcoes'] = {
    'procedentes_corrigidos': [k_corr, n_corr, wilson(k_corr, n_corr)],
    'corrigidos_entre_com_versao': [int((com_v.corrig == 'sim').sum()), len(com_v), wilson(int((com_v.corrig == 'sim').sum()), len(com_v))],
    'entrega_solucao': [int((R.entrega_solucao == 'sim').sum()), len(R), wilson(int((R.entrega_solucao == 'sim').sum()), len(R))],
    'entrega_solucao_ask': [int(((R.entrega_solucao == 'sim') & (R.modo == 'ask')).sum()), int((R.modo == 'ask').sum()),
                            wilson(int(((R.entrega_solucao == 'sim') & (R.modo == 'ask')).sum()), int((R.modo == 'ask').sum()))],
    'improcedentes': [k_imp, n_afirm, wilson(k_imp, n_afirm)],
    'alucinatorias': [k_aluc, len(R), wilson(k_aluc, len(R))],
    'coerencia_pedido': [k_coer, len(a), wilson(k_coer, len(a))],  # pedido == oferecido nas pontuais (do tutor, não do juiz)
}
ca = com_v[com_v.modo == 'ask']; cr = com_v[com_v.modo == 'review']
tab = [[int((ca.corrig == 'sim').sum()), int((ca.corrig == 'nao').sum())], [int((cr.corrig == 'sim').sum()), int((cr.corrig == 'nao').sum())]]
E['fisher_corrigido_ask_vs_review'] = dict(tabela=tab, p=round(float(stats.fisher_exact(tab).pvalue), 3))
part = pd.read_csv('tabela_participantes.csv')
part['inter'] = part.ask + part.review
def sp(a, b):
    r = stats.spearmanr(part[a], part[b]); return dict(rho=round(float(r.statistic), 2), p=round(float(r.pvalue), 3))
E['spearman'] = {'interacoes_x_classes_ref': sp('inter', 'classes_ref'), 'interacoes_x_versoes': sp('inter', 'versoes'),
                 'interacoes_x_procedentes': sp('inter', 'proc')}
# primeira interação e intervalo
t1 = t16.groupby('P').createdAt.min(); v1 = v16.groupby('P').createdAt.min()
E['min_ate_primeira_interacao'] = pd.Series(((t1 - v1).dt.total_seconds() / 60).round(1)).describe().round(1).to_dict()
w_ask = [len(X[i]['resposta']['answer'].split()) for i in X if X[i]['modo'] == 'ask']
w_rev = [sum(len(f['description'].split()) + len((f.get('hint') or '').split()) for f in X[i]['resposta']['findings']) for i in X if X[i]['modo'] == 'review']
E['palavras'] = dict(ask=[float(x) for x in np.percentile(w_ask, [25, 50, 75])], review=[float(x) for x in np.percentile(w_rev, [25, 50, 75])])
json.dump(E, open('estatisticas.json', 'w'), ensure_ascii=False, indent=1, default=str)
print(json.dumps(E, ensure_ascii=False, indent=1, default=str))
