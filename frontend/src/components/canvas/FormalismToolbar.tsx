import { useEffect, useRef, useState } from 'react';
import { LayoutGrid, CircleDashed, Sigma, PanelRight, Info } from 'lucide-react';
import { REFERENCE } from './formalism';

interface Props {
    view: 'diagram' | 'sets';
    onView: (v: 'diagram' | 'sets') => void;
    showSets: boolean;
    onToggleSets: () => void;
    panelOpen: boolean;
    onTogglePanel: () => void;
}

const SEG = 'flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition';
const ON = 'bg-violet-600 text-white shadow-sm';
const OFF = 'text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700';

/**
 * Barra do topo do canvas que deixa o formalismo explícito: troca entre o diagrama e a visão de conjuntos,
 * liga/desliga a notação nos elementos, abre o painel de formalização e mostra de onde vem a ideia.
 */
export default function FormalismToolbar({ view, onView, showSets, onToggleSets, panelOpen, onTogglePanel }: Props) {
    const [aboutOpen, setAboutOpen] = useState(false);
    const aboutRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!aboutOpen) return;
        const close = (e: MouseEvent) => { if (!aboutRef.current?.contains(e.target as globalThis.Node)) setAboutOpen(false); };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [aboutOpen]);

    return (
        // com o painel aberto (360 px à direita), encosta à esquerda dele em vez de ficar por baixo
        <div className={`absolute top-4 z-30 flex items-center gap-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white/95 dark:bg-neutral-800/95 p-1 shadow-lg backdrop-blur ${panelOpen ? 'right-[376px]' : 'left-1/2 -translate-x-1/2'}`}>
            <div className="flex items-center gap-0.5" role="group" aria-label="Forma de ver o modelo">
                <button className={`${SEG} ${view === 'diagram' ? ON : OFF}`} onClick={() => onView('diagram')} title="Diagrama de classes (onde você edita)">
                    <LayoutGrid size={13} /> Diagrama
                </button>
                <button className={`${SEG} ${view === 'sets' ? ON : OFF}`} onClick={() => onView('sets')} title="O mesmo modelo desenhado como conjuntos, um dentro do outro">
                    <CircleDashed size={13} /> Conjuntos
                </button>
            </div>
            <span className="h-5 w-px bg-neutral-200 dark:bg-neutral-700" />
            <button
                className={`${SEG} ${showSets ? 'text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/40' : OFF}`}
                onClick={onToggleSets}
                aria-pressed={showSets}
                disabled={view === 'sets'}
                title={showSets ? 'Esconder a notação de conjuntos nos elementos do diagrama' : 'Mostrar a notação de conjuntos (M, P, C = {D, F}, pares das relações) nos elementos'}
            >
                <Sigma size={13} /> Notação
            </button>
            <button
                className={`${SEG} ${panelOpen ? 'text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/40' : OFF}`}
                onClick={onTogglePanel}
                aria-pressed={panelOpen}
                title="Ver o modelo inteiro escrito como conjuntos"
            >
                <PanelRight size={13} /> Formalização
            </button>
            <div className="relative" ref={aboutRef}>
                <button className={`${SEG} ${OFF}`} onClick={() => setAboutOpen(v => !v)} title="De onde vem essa notação?" aria-expanded={aboutOpen}>
                    <Info size={13} />
                </button>
                {aboutOpen && (
                    <div className="absolute right-0 top-full mt-2 w-80 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 p-3 text-[11px] leading-snug text-neutral-600 dark:text-neutral-300 shadow-2xl">
                        <div className="mb-1 text-xs font-semibold text-neutral-900 dark:text-neutral-100">Orientação a objetos como conjuntos</div>
                        <p>
                            O ObjectSet segue {REFERENCE}: cada parte do modelo é um <b>conjunto</b> (um grupo de coisas).
                        </p>
                        <ul className="mt-1.5 space-y-0.5 font-mono text-[10.5px] text-neutral-800 dark:text-neutral-100">
                            <li>M = {'{p1, p2, …}'} <span className="font-sans text-neutral-500">módulo agrupa pacotes</span></li>
                            <li>P = {'{c1, c2, …}'} <span className="font-sans text-neutral-500">pacote agrupa classes</span></li>
                            <li>C = {'{D, F}'} <span className="font-sans text-neutral-500">dados e funções da classe</span></li>
                            <li>C = {'{o1, o2, …}'} <span className="font-sans text-neutral-500">objetos da classe</span></li>
                            <li>R ⊆ P × P <span className="font-sans text-neutral-500">relação = pares de classes</span></li>
                        </ul>
                        <p className="mt-1.5">
                            Cada tipo de relação tem propriedades próprias. Herança é transitiva, associação é simétrica e nenhuma das três é
                            reflexiva. O tutor usa essas regras para achar inconsistências no modelo.
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
