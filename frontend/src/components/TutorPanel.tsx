import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Sparkles, X, Send, Loader2, ClipboardCheck, History, RefreshCw, Maximize2, Minimize2, Lightbulb, ChevronDown } from 'lucide-react';
import { askTutor, reviewProject, getTutorLogs } from '../api/tutor';
import type { AskTutorResponse, ReviewFinding, ReviewProjectResponse, TutorLogEntry } from '../api/tutor';

interface ChatMessage {
    role: 'student' | 'tutor';
    text: string;
    feedbackType?: AskTutorResponse['feedbackType'];
}

/** Texto do tutor em parágrafos: linha em branco no texto vira espaço entre parágrafos; quebra simples é mantida. */
function Paragraphs({ text }: { text: string }) {
    const parts = (text || '').split(/\n{2,}/).map(t => t.trim()).filter(Boolean);
    return (
        <div className="space-y-3 leading-relaxed">
            {parts.map((part, i) => <p key={i} className="whitespace-pre-line">{part}</p>)}
        </div>
    );
}

const FEEDBACK_TYPE_LABEL: Record<string, string> = {
    corretivo: 'Feedback corretivo',
    explicacao_conceitual: 'Explicação conceitual',
    sugestao_arquitetural: 'Sugestão arquitetural',
    alerta_conjuntista: 'Alerta de inconsistência conjuntista',
};

const CATEGORY_LABEL: Record<string, string> = {
    instanciacao: 'Instanciação',
    heranca: 'Herança',
    polimorfismo: 'Polimorfismo',
    encapsulamento: 'Encapsulamento',
    outro: 'Outro',
};

interface TutorPanelProps {
    projectId: string | null;
    onClose: () => void;
    /** Estrutura atual da tela (com edições não salvas), enviada junto com a pergunta. */
    getStructure?: () => unknown;
    /** Aba aberta ao montar (o bot abre direto no chat). */
    initialTab?: 'chat' | 'review' | 'history';
    /** Chamado antes de avaliar: salva as últimas edições, porque a avaliação lê o projeto salvo. */
    beforeReview?: () => Promise<void>;
}

/** Resultado de uma avaliação: resumo e apontamentos, cada um com a pista "Como avançar". */
function ReviewResult({ review, className }: { review: ReviewProjectResponse; className: (id: string) => string }) {
    return (
        <div className="space-y-3">
            <div className="text-sm text-neutral-700 dark:text-neutral-300 bg-neutral-100 dark:bg-neutral-800 rounded-lg p-3">
                <Paragraphs text={review.summary} />
            </div>

            {review.findings.length === 0 ? (
                <p className="text-sm text-emerald-600 dark:text-emerald-400">Nenhum problema identificado nesta revisão.</p>
            ) : (
                review.findings.map((finding: ReviewFinding, i: number) => (
                    <div key={i} className="border border-neutral-200 dark:border-neutral-700 rounded-lg p-3 space-y-1.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300">
                                {CATEGORY_LABEL[finding.category] || finding.category}
                            </span>
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
                                {FEEDBACK_TYPE_LABEL[finding.feedbackType] || finding.feedbackType}
                            </span>
                        </div>
                        <p className="text-xs font-mono text-neutral-500 dark:text-neutral-400">
                            {finding.affectedClassIds && finding.affectedClassIds.length > 0
                                ? `Classes afetadas: ${finding.affectedClassIds.map(className).join(', ')}`
                                : 'Estrutura geral do projeto'}
                        </p>
                        <div className="text-sm text-neutral-800 dark:text-neutral-200"><Paragraphs text={finding.description} /></div>
                        {finding.hint && (
                            <div className="flex gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 p-2.5 text-sm text-amber-900 dark:text-amber-200">
                                <Lightbulb size={15} className="mt-0.5 shrink-0" />
                                <div>
                                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-400">Como avançar</span>
                                    <Paragraphs text={finding.hint} />
                                </div>
                            </div>
                        )}
                    </div>
                ))
            )}
        </div>
    );
}

const SIZE_KEY = 'osv.tutorPanelSize';
const DEFAULT_SIZE = { w: 420, h: 640 };
const MIN_SIZE = { w: 340, h: 380 };

function loadSize() {
    try {
        const v = JSON.parse(localStorage.getItem(SIZE_KEY) || 'null');
        if (v && typeof v.w === 'number' && typeof v.h === 'number') return v as { w: number; h: number };
    } catch { /* sem armazenamento: usa o padrão */ }
    return DEFAULT_SIZE;
}

/** Tamanho do painel: arrastável pelo canto superior direito, com opção de maximizar; lembrado no navegador. */
function usePanelSize() {
    const [size, setSize] = useState(loadSize);
    const [maximized, setMaximized] = useState(false);
    const drag = useRef<{ x: number; y: number; w: number; h: number } | null>(null);
    const clamp = (w: number, h: number) => ({
        w: Math.round(Math.min(Math.max(w, MIN_SIZE.w), window.innerWidth - 112)),
        h: Math.round(Math.min(Math.max(h, MIN_SIZE.h), window.innerHeight - 32)),
    });
    const onPointerDown = (e: React.PointerEvent) => {
        e.preventDefault();
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, w: size.w, h: size.h };
        setMaximized(false);
    };
    const onPointerMove = (e: React.PointerEvent) => {
        if (!drag.current) return;
        const d = drag.current;
        // painel preso no canto inferior esquerdo: puxar para a direita alarga, para cima aumenta a altura
        setSize(clamp(d.w + (e.clientX - d.x), d.h - (e.clientY - d.y)));
    };
    const onPointerUp = () => {
        if (!drag.current) return;
        drag.current = null;
        setSize(cur => {
            try { localStorage.setItem(SIZE_KEY, JSON.stringify(cur)); } catch { /* ignora */ }
            return cur;
        });
    };
    const style: React.CSSProperties = maximized
        ? { width: 'calc(100vw - 7rem)', height: 'calc(100vh - 2rem)' }
        : { width: size.w, height: Math.min(size.h, window.innerHeight - 32) };
    return { style, maximized, setMaximized, handle: { onPointerDown, onPointerMove, onPointerUp } };
}

export default function TutorPanel({ projectId, onClose, getStructure, initialTab = 'review', beforeReview }: TutorPanelProps) {
    const [tab, setTab] = useState<'chat' | 'review' | 'history'>(initialTab);
    const [question, setQuestion] = useState('');
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [asking, setAsking] = useState(false);
    const [askError, setAskError] = useState('');

    const panel = usePanelSize();
    const [wide, setWide] = useState(() => window.matchMedia('(min-width: 640px)').matches);
    useEffect(() => {
        const mq = window.matchMedia('(min-width: 640px)');
        const on = () => setWide(mq.matches);
        mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, []);
    // Maximizado: conteúdo com no máximo 1200px de largura, centralizado (linhas longas cansam a leitura).
    const centered = wide && panel.maximized ? 'px-[max(1rem,calc((100%-1200px)/2))]' : '';
    const [openLogId, setOpenLogId] = useState<string | null>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    // A caixa de texto cresce com o conteúdo, até um limite (depois rola).
    useEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight + 2, 160)}px`; // +2: a borda
    }, [question]);
    /** Nome da classe a partir do id (a avaliação devolve ids). */
    const className = (cid: string) => {
        const st = getStructure?.() as { modules?: { packages?: { classes?: { id: string; name: string }[] }[] }[] } | undefined;
        for (const m of st?.modules ?? []) for (const p of m.packages ?? []) for (const c of p.classes ?? []) if (c.id === cid) return c.name;
        return cid;
    };

    const [review, setReview] = useState<ReviewProjectResponse | null>(null);
    const [reviewing, setReviewing] = useState(false);
    const [reviewError, setReviewError] = useState('');

    const [logs, setLogs] = useState<TutorLogEntry[]>([]);
    const [loadingLogs, setLoadingLogs] = useState(false);
    const [logsError, setLogsError] = useState('');

    const fetchLogs = useCallback(async () => {
        if (!projectId) return;
        setLoadingLogs(true);
        setLogsError('');
        try {
            const result = await getTutorLogs(projectId);
            setLogs(result);
        } catch (err: any) {
            setLogsError(err?.response?.data?.error || 'Não foi possível carregar o histórico de interações.');
        } finally {
            setLoadingLogs(false);
        }
    }, [projectId]);

    useEffect(() => {
        if (tab === 'history') fetchLogs();
    }, [tab, fetchLogs]);

    const handleAsk = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!projectId || !question.trim() || asking) return;
        const q = question.trim();
        setMessages(prev => [...prev, { role: 'student', text: q }]);
        setQuestion('');
        setAsking(true);
        setAskError('');
        try {
            const result = await askTutor(projectId, q, getStructure?.());
            setMessages(prev => [...prev, { role: 'tutor', text: result.answer, feedbackType: result.feedbackType }]);
        } catch (err: any) {
            setAskError(err?.response?.data?.error || 'Não foi possível consultar o tutor. Verifique se a API do LLM está configurada no backend.');
        } finally {
            setAsking(false);
        }
    };

    const handleReview = async () => {
        if (!projectId || reviewing) return;
        setReviewing(true);
        setReviewError('');
        try {
            await beforeReview?.();
            const result = await reviewProject(projectId);
            setReview(result);
        } catch (err: any) {
            setReviewError(err?.response?.data?.error || 'Não foi possível gerar a revisão. Verifique se a API do LLM está configurada no backend.');
        } finally {
            setReviewing(false);
        }
    };

    return (
        <div
            className="fixed z-40 flex flex-col bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden inset-x-2 bottom-2 h-[calc(100vh-1rem)] rounded-2xl sm:inset-x-auto sm:left-24 sm:bottom-4"
            style={wide ? panel.style : undefined}
        >
            {wide && (
                <div
                    {...panel.handle}
                    className="absolute right-0 top-0 z-10 h-5 w-5 cursor-nesw-resize touch-none"
                    title="Arraste para mudar o tamanho do painel"
                >
                    <svg viewBox="0 0 20 20" className="h-full w-full text-neutral-300 dark:text-neutral-600" aria-hidden>
                        <path d="M7 3 L17 3 L17 13 M11 3 L17 9" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                </div>
            )}
            <div className="flex items-center justify-between px-4 py-4 border-b border-neutral-200 dark:border-neutral-700">
                <div className="flex items-center gap-2">
                    <Sparkles size={20} className="text-blue-600 dark:text-blue-400" />
                    <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">Tutor Inteligente</h2>
                </div>
                <div className="flex items-center gap-1 pr-3">
                    {wide && (
                        <button
                            onClick={() => panel.setMaximized(m => !m)}
                            title={panel.maximized ? 'Voltar ao tamanho anterior' : 'Maximizar o painel'}
                            className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400"
                        >
                            {panel.maximized ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                        </button>
                    )}
                    <button onClick={onClose} title="Fechar" className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400">
                        <X size={18} />
                    </button>
                </div>
            </div>

            {!projectId ? (
                <div className="flex-1 flex items-center justify-center p-6 text-center text-sm text-neutral-500 dark:text-neutral-400">
                    Salve o projeto antes de usar o tutor inteligente.
                </div>
            ) : (
                <>
                    <div className="flex border-b border-neutral-200 dark:border-neutral-700">
                        <button
                            onClick={() => setTab('review')}
                            className={`flex-1 py-2.5 text-sm font-medium transition ${tab === 'review' ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400' : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'}`}
                        >
                            Avaliar projeto
                        </button>
                        <button
                            onClick={() => setTab('chat')}
                            className={`flex-1 py-2.5 text-sm font-medium transition ${tab === 'chat' ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400' : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'}`}
                        >
                            Perguntar
                        </button>
                        <button
                            onClick={() => setTab('history')}
                            className={`flex-1 py-2.5 text-sm font-medium transition ${tab === 'history' ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600 dark:border-blue-400' : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'}`}
                        >
                            Histórico
                        </button>
                    </div>

                    {tab === 'review' && (
                        <div className={`flex-1 overflow-y-auto p-4 space-y-4 ${centered}`}>
                            <button
                                onClick={handleReview}
                                disabled={reviewing}
                                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 transition font-medium text-sm"
                            >
                                {reviewing ? <Loader2 size={16} className="animate-spin" /> : <ClipboardCheck size={16} />}
                                {reviewing ? 'Analisando modelagem...' : 'Avaliar projeto'}
                            </button>

                            {reviewError && (
                                <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-lg p-3">{reviewError}</div>
                            )}

                            {review && <ReviewResult review={review} className={className} />}
                        </div>
                    )}

                    {tab === 'chat' && (
                        <>
                            <div className={`flex-1 overflow-y-auto p-4 space-y-3 ${centered}`}>
                                {messages.length === 0 && (
                                    <p className="text-sm text-neutral-500 dark:text-neutral-400 text-center pt-8">
                                        Pergunte algo sobre a sua modelagem — por exemplo, "por que minha subclasse não pode acessar este atributo?".
                                    </p>
                                )}
                                {messages.map((m, i) => (
                                    <div key={i} className={`flex ${m.role === 'student' ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${m.role === 'student' ? 'bg-blue-600 text-white' : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100'}`}>
                                            {m.role === 'tutor' && m.feedbackType && (
                                                <span className="block text-[11px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400 mb-1">
                                                    {FEEDBACK_TYPE_LABEL[m.feedbackType] || m.feedbackType}
                                                </span>
                                            )}
                                            {m.role === 'tutor' ? <Paragraphs text={m.text} /> : <span className="whitespace-pre-wrap">{m.text}</span>}
                                        </div>
                                    </div>
                                ))}
                                {asking && (
                                    <div className="flex justify-start">
                                        <div className="rounded-lg px-3 py-2 bg-neutral-100 dark:bg-neutral-800 text-neutral-500 dark:text-neutral-400 text-sm flex items-center gap-2">
                                            <Loader2 size={14} className="animate-spin" /> Pensando...
                                        </div>
                                    </div>
                                )}
                                {askError && (
                                    <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-lg p-3">{askError}</div>
                                )}
                            </div>
                            <form onSubmit={handleAsk} className={`p-3 border-t border-neutral-200 dark:border-neutral-700 space-y-1 ${centered}`}>
                                <div className="flex items-end gap-2">
                                    <textarea
                                        ref={textareaRef}
                                        rows={2}
                                        maxLength={1000}
                                        value={question}
                                        onChange={e => setQuestion(e.target.value)}
                                        onKeyDown={e => {
                                            // Enter pula linha; Ctrl/Cmd + Enter envia
                                            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); handleAsk(); }
                                        }}
                                        placeholder="Digite sua pergunta..."
                                        disabled={asking}
                                        className="flex-1 resize-none px-3 py-2 text-sm leading-relaxed rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100 focus:ring-2 focus:ring-blue-200 transition"
                                    />
                                    <button
                                        type="submit"
                                        disabled={asking || !question.trim()}
                                        title="Enviar (Ctrl/Cmd + Enter)"
                                        className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 transition"
                                    >
                                        <Send size={16} />
                                    </button>
                                </div>
                                <p className="text-[10px] text-neutral-400">Enter pula linha · Ctrl/⌘ + Enter envia</p>
                            </form>
                        </>
                    )}

                    {tab === 'history' && (
                        <div className={`flex-1 overflow-y-auto p-4 space-y-3 ${centered}`}>
                            <div className="flex items-center justify-between">
                                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                    Registro de interações usado como instrumento de coleta do teste exploratório.
                                </p>
                                <button
                                    onClick={fetchLogs}
                                    disabled={loadingLogs}
                                    className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400 disabled:opacity-50"
                                    title="Atualizar"
                                >
                                    <RefreshCw size={14} className={loadingLogs ? 'animate-spin' : ''} />
                                </button>
                            </div>

                            {logsError && (
                                <div className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-lg p-3">{logsError}</div>
                            )}

                            {!loadingLogs && logs.length === 0 && !logsError && (
                                <div className="flex flex-col items-center justify-center gap-2 py-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
                                    <History size={24} />
                                    Nenhuma interação registrada ainda.
                                </div>
                            )}

                            {logs.map((log) => {
                                const isOpen = openLogId === log.id;
                                const isReview = log.mode === 'REVIEW';
                                const review = isReview ? log.response as ReviewProjectResponse : null;
                                const ask = !isReview ? log.response as AskTutorResponse : null;
                                // nomes das classes como estavam quando a avaliação foi feita
                                const snapName = (cid: string) => {
                                    const st = log.structureSnapshot as { modules?: { packages?: { classes?: { id: string; name: string }[] }[] }[] } | undefined;
                                    for (const m of st?.modules ?? []) for (const p of m.packages ?? []) for (const c of p.classes ?? []) if (c.id === cid) return c.name;
                                    return className(cid);
                                };
                                return (
                                    <div key={log.id} className={`border rounded-lg transition ${isOpen ? 'border-blue-300 dark:border-blue-800' : 'border-neutral-200 dark:border-neutral-700'}`}>
                                        <button
                                            type="button"
                                            onClick={() => setOpenLogId(isOpen ? null : log.id)}
                                            className="w-full text-left p-3 space-y-1.5 cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-800/60 rounded-lg"
                                            title={isOpen ? 'Recolher' : isReview ? 'Ver a avaliação completa, com as sugestões' : 'Ver a resposta completa'}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className={`text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${isReview ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'}`}>
                                                    {isReview ? 'Avaliação geral' : 'Pergunta pontual'}
                                                </span>
                                                <span className="flex items-center gap-1 text-[11px] text-neutral-400 dark:text-neutral-500">
                                                    {new Date(log.createdAt).toLocaleString('pt-BR')}
                                                    <ChevronDown size={14} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{log.user?.name || log.user?.email}</p>
                                            {log.question && (
                                                <p className={`text-sm text-neutral-800 dark:text-neutral-200 ${isOpen ? 'whitespace-pre-wrap' : 'line-clamp-2'}`}><span className="font-medium">Pergunta:</span> {log.question}</p>
                                            )}
                                            {!isOpen && (
                                                <p className="text-sm text-neutral-600 dark:text-neutral-400 line-clamp-2">
                                                    {isReview ? review?.summary : ask?.answer}
                                                </p>
                                            )}
                                            {!isOpen && isReview && (
                                                <p className="text-[11px] text-blue-600 dark:text-blue-400">
                                                    {review?.findings.length ?? 0} apontamento(s) · clique para ver a avaliação completa
                                                </p>
                                            )}
                                        </button>
                                        {isOpen && (
                                            <div className="px-3 pb-3">
                                                {isReview && review ? (
                                                    <ReviewResult review={review} className={snapName} />
                                                ) : ask ? (
                                                    <div className="rounded-lg bg-neutral-100 dark:bg-neutral-800 p-3 text-sm text-neutral-800 dark:text-neutral-100">
                                                        {ask.feedbackType && (
                                                            <span className="block text-[11px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400 mb-1">
                                                                {FEEDBACK_TYPE_LABEL[ask.feedbackType] || ask.feedbackType}
                                                            </span>
                                                        )}
                                                        <Paragraphs text={ask.answer} />
                                                    </div>
                                                ) : null}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
