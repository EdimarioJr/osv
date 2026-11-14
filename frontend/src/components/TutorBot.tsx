import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Bell, BellOff, X } from 'lucide-react';
import type { ProjectStructure } from './canvas/types';
import { computeHints, structureSignature } from './tutorHints';

// Tempos do bot. Só contam com a aba visível e com o painel do tutor fechado.
const TICK_MS = 5_000;
const SETTLE_MS = 20_000;         // sem mexer por 20 s antes de arriscar uma dica (não interrompe quem está digitando)
const STUCK_MS = 3 * 60_000;      // parado 3 min na mesma modelagem: oferece ajuda
const TIP_COOLDOWN_MS = 90_000;   // intervalo mínimo entre dois balões
const FIRST_TIP_AFTER_MS = 60_000;
const TIP_VISIBLE_MS = 30_000;    // a dica some sozinha depois de 30 s
const MAX_TIPS = 8;               // teto de dicas por visita à página, para não virar incômodo
const WELCOME_KEY = 'osv-bot-welcome';

type BubbleKind = 'welcome' | 'tip' | 'stuck' | 'save';
interface Bubble { kind: BubbleKind; text: string }

interface TutorBotProps {
    structure: ProjectStructure;
    /** Painel do tutor aberto: o bot se esconde. */
    panelOpen: boolean;
    /** O tutor só funciona com o projeto salvo. */
    canAsk: boolean;
    /** Preferência salva do estudante: dicas e convites automáticos ligados? */
    tipsEnabled: boolean;
    onToggleTips: (enabled: boolean) => void;
    onOpen: () => void;
}

/**
 * Bot do tutor no canto inferior esquerdo: um clique abre o chat; se o estudante ficar 3 minutos sem mexer
 * na modelagem, oferece ajuda; e solta, de vez em quando, uma dica bem sutil (regras em tutorHints.ts).
 */
export default function TutorBot({ structure, panelOpen, canAsk, tipsEnabled, onToggleTips, onOpen }: TutorBotProps) {
    const [bubble, setBubble] = useState<Bubble | null>(null);

    const bubbleRef = useRef<Bubble | null>(null);
    const structureRef = useRef(structure);
    const panelOpenRef = useRef(panelOpen);
    const tipsEnabledRef = useRef(tipsEnabled);
    const signatureRef = useRef<string | null>(null);
    const idleMsRef = useRef(0);
    const stuckShownRef = useRef(false);
    const shownTipsRef = useRef(new Set<string>());
    const mountedAtRef = useRef(Date.now());
    const lastBubbleAtRef = useRef(0);

    useEffect(() => { bubbleRef.current = bubble; }, [bubble]);
    useEffect(() => { structureRef.current = structure; }, [structure]);
    useEffect(() => {
        tipsEnabledRef.current = tipsEnabled;
        // desligou: some com dica/convite que estiver na tela
        if (!tipsEnabled) setBubble(b => (b && (b.kind === 'tip' || b.kind === 'stuck') ? null : b));
    }, [tipsEnabled]);
    useEffect(() => {
        panelOpenRef.current = panelOpen;
        if (panelOpen) { setBubble(null); idleMsRef.current = 0; }
    }, [panelOpen]);

    const show = useCallback((next: Bubble) => {
        lastBubbleAtRef.current = Date.now();
        setBubble(next);
    }, []);

    // Mexeu na modelagem: zera o tempo parado e some com o convite de ajuda (ele já está se mexendo).
    useEffect(() => {
        const sig = structureSignature(structure);
        if (signatureRef.current !== sig) {
            signatureRef.current = sig;
            idleMsRef.current = 0;
            stuckShownRef.current = false;
            setBubble(b => (b?.kind === 'stuck' ? null : b));
        }
    }, [structure]);

    // Relógio: parado há 3 min = oferece ajuda; parado há 20 s = pode soltar uma dica.
    useEffect(() => {
        const timer = setInterval(() => {
            if (document.hidden || panelOpenRef.current || !tipsEnabledRef.current) return;
            idleMsRef.current += TICK_MS;
            if (bubbleRef.current) return;
            const now = Date.now();

            if (idleMsRef.current >= STUCK_MS && !stuckShownRef.current) {
                stuckShownRef.current = true;
                const empty = !structureRef.current.modules?.some(m => m.packages?.some(p => p.classes?.length));
                show({
                    kind: 'stuck',
                    text: empty
                        ? 'Está pensando por onde começar? Posso te dar uma mão.'
                        : 'Faz um tempinho que você está neste ponto da modelagem. Quer uma ajuda?',
                });
                return;
            }

            if (
                idleMsRef.current >= SETTLE_MS
                && now - lastBubbleAtRef.current >= TIP_COOLDOWN_MS
                && now - mountedAtRef.current >= FIRST_TIP_AFTER_MS
                && shownTipsRef.current.size < MAX_TIPS
            ) {
                const hint = computeHints(structureRef.current).find(h => !shownTipsRef.current.has(h.id));
                if (hint) {
                    shownTipsRef.current.add(hint.id);
                    show({ kind: 'tip', text: hint.text });
                }
            }
        }, TICK_MS);
        return () => clearInterval(timer);
    }, [show]);

    // Boas-vindas, uma vez por sessão do navegador
    useEffect(() => {
        const t = setTimeout(() => {
            try {
                if (sessionStorage.getItem(WELCOME_KEY)) return;
                sessionStorage.setItem(WELCOME_KEY, '1');
            } catch { /* sem sessionStorage: mostra mesmo assim */ }
            if (!bubbleRef.current && !panelOpenRef.current) {
                show({ kind: 'welcome', text: 'Oi! Eu sou o tutor. Se tiver qualquer dúvida na modelagem, é só clicar em mim.' });
            }
        }, 2500);
        return () => clearTimeout(t);
    }, [show]);

    // Balões de dica, boas-vindas e aviso somem sozinhos; o convite de ajuda espera uma resposta.
    useEffect(() => {
        if (!bubble || bubble.kind === 'stuck') return;
        const ms = bubble.kind === 'tip' ? TIP_VISIBLE_MS : bubble.kind === 'save' ? 8_000 : 10_000;
        const t = setTimeout(() => setBubble(null), ms);
        return () => clearTimeout(t);
    }, [bubble]);

    const dismiss = () => setBubble(null);
    const open = () => {
        if (!canAsk) {
            show({ kind: 'save', text: 'Salve o projeto primeiro (botão "Salvar Projeto") para eu poder te ajudar.' });
            return;
        }
        setBubble(null);
        onOpen();
    };
    const handleBotClick = open;

    if (panelOpen) return null;

    return (
        // left-24: fica ao lado do menu lateral (80 px), sem cobrir os ícones dele
        <div className="fixed bottom-4 left-24 z-30 flex flex-col items-start gap-3 print:hidden">
            {bubble && (
                <div
                    role="status"
                    className="relative max-w-[18rem] rounded-2xl rounded-bl-sm border border-violet-200 dark:border-violet-800 bg-white dark:bg-neutral-800 px-4 py-3 text-sm leading-relaxed text-neutral-800 dark:text-neutral-100 shadow-lg"
                >
                    <button
                        type="button"
                        onClick={dismiss}
                        aria-label="Fechar"
                        className="absolute right-1.5 top-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
                    >
                        <X size={12} />
                    </button>
                    <p className="pr-3">{bubble.text}</p>
                    {(bubble.kind === 'stuck' || bubble.kind === 'tip') && (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={open}
                                className="rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 px-3 py-1 text-xs font-medium text-white hover:from-violet-700 hover:to-blue-700"
                            >
                                {bubble.kind === 'stuck' ? 'Quero ajuda' : 'Perguntar ao tutor'}
                            </button>
                            {bubble.kind === 'tip' && (
                                <button
                                    type="button"
                                    onClick={() => { onToggleTips(false); setBubble(null); }}
                                    className="cursor-pointer px-1 py-1 text-[10px] text-neutral-400 underline hover:text-neutral-600 dark:hover:text-neutral-200"
                                >
                                    Não quero dicas
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={dismiss}
                                className="rounded-lg border border-neutral-300 dark:border-neutral-600 px-3 py-1 text-xs text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700"
                            >
                                {bubble.kind === 'stuck' ? 'Agora não' : 'Ok'}
                            </button>
                        </div>
                    )}
                </div>
            )}
            <div className="flex items-end gap-2">
            <button
                    type="button"
                    onClick={handleBotClick}
                    aria-label="Pedir ajuda ao tutor"
                    title="Pedir ajuda ao tutor"
                    className="relative flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-blue-600 text-white shadow-lg transition hover:scale-105 focus:outline-none focus:ring-4 focus:ring-violet-300 dark:focus:ring-violet-800"
                >
                    {bubble && (bubble.kind === 'stuck' || bubble.kind === 'tip') && (
                        <span className="absolute inset-0 animate-ping rounded-full bg-violet-400/40" />
                    )}
                    <Bot size={28} className="relative" />
                    <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-neutral-900 bg-emerald-400" />
                </button>
                <button
                    type="button"
                    onClick={() => onToggleTips(!tipsEnabled)}
                    aria-pressed={tipsEnabled}
                    title={tipsEnabled ? 'Dicas automáticas ligadas. Clique para desligar.' : 'Dicas automáticas desligadas. Clique para ligar.'}
                    className="mb-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-500 dark:text-neutral-300 shadow hover:bg-neutral-100 dark:hover:bg-neutral-700"
                >
                    {tipsEnabled ? <Bell size={13} /> : <BellOff size={13} />}
                </button>
            </div>
        </div>
    );
}
