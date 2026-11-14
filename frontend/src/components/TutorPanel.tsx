import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles, X, Send, Loader2, ClipboardCheck, History, RefreshCw } from 'lucide-react';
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
}

export default function TutorPanel({ projectId, onClose, getStructure, initialTab = 'review' }: TutorPanelProps) {
    const [tab, setTab] = useState<'chat' | 'review' | 'history'>(initialTab);
    const [question, setQuestion] = useState('');
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [asking, setAsking] = useState(false);
    const [askError, setAskError] = useState('');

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

    const handleAsk = async (e: React.FormEvent) => {
        e.preventDefault();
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
            const result = await reviewProject(projectId);
            setReview(result);
        } catch (err: any) {
            setReviewError(err?.response?.data?.error || 'Não foi possível gerar a revisão. Verifique se a API do LLM está configurada no backend.');
        } finally {
            setReviewing(false);
        }
    };

    return (
        <div className="fixed z-40 flex flex-col bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-2xl overflow-hidden inset-x-2 bottom-2 h-[calc(100vh-1rem)] rounded-2xl sm:inset-x-auto sm:left-24 sm:bottom-4 sm:w-[420px] sm:h-[min(640px,calc(100vh-2rem))]">
            <div className="flex items-center justify-between px-4 py-4 border-b border-neutral-200 dark:border-neutral-700">
                <div className="flex items-center gap-2">
                    <Sparkles size={20} className="text-blue-600 dark:text-blue-400" />
                    <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">Tutor Inteligente</h2>
                </div>
                <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-500 dark:text-neutral-400">
                    <X size={18} />
                </button>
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
                        <div className="flex-1 overflow-y-auto p-4 space-y-4">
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

                            {review && (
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
                                                        ? `Classes afetadas: ${finding.affectedClassIds.join(', ')}`
                                                        : 'Estrutura geral do projeto'}
                                                </p>
                                                <div className="text-sm text-neutral-800 dark:text-neutral-200"><Paragraphs text={finding.description} /></div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {tab === 'chat' && (
                        <>
                            <div className="flex-1 overflow-y-auto p-4 space-y-3">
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
                            <form onSubmit={handleAsk} className="p-3 border-t border-neutral-200 dark:border-neutral-700 flex gap-2">
                                <input
                                    type="text"
                                    value={question}
                                    onChange={e => setQuestion(e.target.value)}
                                    placeholder="Digite sua pergunta..."
                                    disabled={asking}
                                    className="flex-1 px-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100 focus:ring-2 focus:ring-blue-200 transition"
                                />
                                <button
                                    type="submit"
                                    disabled={asking || !question.trim()}
                                    className="px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60 transition"
                                >
                                    <Send size={16} />
                                </button>
                            </form>
                        </>
                    )}

                    {tab === 'history' && (
                        <div className="flex-1 overflow-y-auto p-4 space-y-3">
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

                            {logs.map((log) => (
                                <div key={log.id} className="border border-neutral-200 dark:border-neutral-700 rounded-lg p-3 space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className={`text-[11px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full ${log.mode === 'REVIEW' ? 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300'}`}>
                                            {log.mode === 'REVIEW' ? 'Avaliação geral' : 'Pergunta pontual'}
                                        </span>
                                        <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                                            {new Date(log.createdAt).toLocaleString('pt-BR')}
                                        </span>
                                    </div>
                                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">{log.user?.name || log.user?.email}</p>
                                    {log.question && (
                                        <p className="text-sm text-neutral-800 dark:text-neutral-200"><span className="font-medium">Pergunta:</span> {log.question}</p>
                                    )}
                                    {log.mode === 'ASK' ? (
                                        <div className="text-sm text-neutral-700 dark:text-neutral-300">
                                            <Paragraphs text={(log.response as AskTutorResponse).answer} />
                                        </div>
                                    ) : (
                                        <>
                                            <div className="text-sm text-neutral-700 dark:text-neutral-300">
                                                <Paragraphs text={(log.response as ReviewProjectResponse).summary} />
                                            </div>
                                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                                                {(log.response as ReviewProjectResponse).findings.length} achado(s)
                                            </p>
                                        </>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
