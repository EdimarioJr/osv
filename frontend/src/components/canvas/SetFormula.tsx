/**
 * Linha com a notação de conjuntos de um elemento (ex.: "M = {Cadastro, Locacao}").
 * O estudante não precisa saber teoria dos conjuntos: o "title" explica a fórmula em linguagem comum.
 */
export default function SetFormula({ formula, explain, className = '' }: { formula: string; explain: string; className?: string }) {
    return (
        <div
            title={explain}
            className={`cursor-help truncate font-mono text-[10px] leading-3 text-neutral-500 dark:text-neutral-400 ${className}`}
        >
            {formula}
        </div>
    );
}
