import RelationGlyph from './RelationGlyph';
import { RELATION_META, type RelationKind } from './types';

/** Legenda fixa no canvas: como cada tipo de relação é desenhado. */
export default function RelationLegend() {
    return (
        <div className="absolute right-4 top-4 z-10 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white/95 dark:bg-neutral-800/95 backdrop-blur p-2 shadow-lg">
            <div className="px-1 pb-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-400">Relações</div>
            {(Object.keys(RELATION_META) as RelationKind[]).map(k => (
                <div key={k} className="flex items-center gap-2 px-1 py-0.5" title={RELATION_META[k].description}>
                    <RelationGlyph type={k} />
                    <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-200">{RELATION_META[k].title}</span>
                </div>
            ))}
            <div className="px-1 pt-1 text-[10px] text-neutral-400">Ligue arrastando de uma bolinha à outra</div>
        </div>
    );
}
