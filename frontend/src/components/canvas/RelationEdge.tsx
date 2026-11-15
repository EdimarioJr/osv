import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BaseEdge, EdgeLabelRenderer, getBezierPath, useStore, type EdgeProps } from '@xyflow/react';
import { X } from 'lucide-react';
import type { RelationEdgeData } from './adapter';
import type { CanvasActions } from './actions';
import { RELATION_META, type RelationKind } from './types';
import RelationGlyph from './RelationGlyph';
import { RELATION_PROPERTIES, RELATION_SYMBOL, PROPERTY_LABEL, setName } from './formalism';

/** Chips com as propriedades algébricas da relação (tabela de Poornima e Suma), explicadas no title. */
function PropertyChips({ type }: { type: RelationKind }) {
    const props = RELATION_PROPERTIES[type];
    return (
        <span className="mt-0.5 flex flex-wrap gap-1">
            {(Object.keys(PROPERTY_LABEL) as (keyof typeof PROPERTY_LABEL)[]).map(k => (
                <span
                    key={k}
                    title={props[k].plain}
                    className={`cursor-help rounded px-1 text-[9px] leading-4 ${props[k].value ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300' : 'bg-neutral-100 text-neutral-400 line-through dark:bg-neutral-700/60 dark:text-neutral-400'}`}
                >
                    {PROPERTY_LABEL[k]}
                </span>
            ))}
        </span>
    );
}

const MARKER_BY_TYPE: Record<RelationKind, string> = {
    inheritance: 'url(#osv-marker-inheritance)',
    realization: 'url(#osv-marker-realization)',
    aggregation: 'url(#osv-marker-aggregation)',
    // associação é simétrica (vale nos dois sentidos): linha sem seta
    association: '',
};

const PENDING_COLOR = '#94a3b8';

export default function RelationEdge({
    id,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    data,
}: EdgeProps) {
    const { relationType, actions, sourceName, targetName, showSets } = (data || {}) as RelationEdgeData & { actions: CanvasActions; sourceName?: string; targetName?: string; showSets?: boolean };
    const pair = `(${setName(sourceName)}, ${setName(targetName)})`;
    const isPending = !relationType;
    const meta = relationType ? (RELATION_META[relationType] ?? null) : null;
    // Relação recém-criada nasce sem tipo — o seletor abre automaticamente até o usuário escolher.
    const [pickerOpen, setPickerOpen] = useState(isPending);
    // O seletor vai para o body (portal): fica acima das classes/pacotes e não encolhe com o zoom.
    const anchorRef = useRef<HTMLDivElement>(null);
    const transform = useStore(st => st.transform);
    const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);

    const [edgePath, labelX, labelY] = getBezierPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
    });

    const showPicker = pickerOpen || !meta;
    useLayoutEffect(() => {
        if (!showPicker || !anchorRef.current) { setAnchor(null); return; }
        const r = anchorRef.current.getBoundingClientRect();
        setAnchor({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    }, [showPicker, transform, labelX, labelY]);

    const chooseType = (type: RelationKind) => {
        // recusado (ex.: herança circular): mantém o seletor aberto para escolher outro tipo
        if (actions.setRelationType(id, type)) setPickerOpen(false);
    };

    return (
        <>
            <BaseEdge
                id={id}
                path={edgePath}
                markerEnd={relationType ? MARKER_BY_TYPE[relationType] || undefined : undefined}
                style={{
                    stroke: meta ? meta.color : PENDING_COLOR,
                    strokeWidth: 2,
                    strokeDasharray: isPending ? '5 4' : relationType === 'realization' ? '7 4' : undefined,
                }}
            />
            <EdgeLabelRenderer>
                <div
                    style={{
                        position: 'absolute',
                        transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                        // acima das classes (que têm z-index próprio dentro de pacote/módulo)
                        zIndex: 1500,
                    }}
                    className="nodrag nopan pointer-events-auto"
                >
                    {showPicker ? (
                        <div ref={anchorRef} className="h-2 w-2" />
                    ) : (
                        <div className="flex items-center gap-0.5">
                            <button
                                className="flex h-6 cursor-pointer items-center gap-1 rounded-full border bg-white dark:bg-neutral-800 px-2 text-[10px] font-bold shadow whitespace-nowrap"
                                style={{ color: meta.color, borderColor: meta.color }}
                                title={showSets ? `Esta relação é um par ordenado de classes ${pair}. Ele faz parte do conjunto ${RELATION_SYMBOL[relationType as RelationKind]}, que reúne todos os pares de ${meta.title.toLowerCase()} do modelo. Clique para trocar o tipo.` : 'Clique para trocar o tipo de relação'}
                                onClick={() => setPickerOpen(true)}
                            >
                                <RelationGlyph type={relationType as RelationKind} width={26} />
                                {meta.title}
                                {showSets && (
                                    <span className="ml-0.5 border-l border-neutral-200 dark:border-neutral-600 pl-1.5 font-mono font-normal text-neutral-500 dark:text-neutral-400">
                                        {pair} ∈ {RELATION_SYMBOL[relationType as RelationKind]}
                                    </span>
                                )}
                            </button>
                            <button
                                className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-500 shadow hover:text-red-500"
                                title="Remover relação"
                                onClick={() => actions.deleteRelation(id)}
                            >
                                <X size={9} />
                            </button>
                        </div>
                    )}
                </div>
            </EdgeLabelRenderer>
            {showPicker && anchor && createPortal(
                <div
                    className="fixed z-[1000]"
                    style={{
                        left: Math.min(Math.max(anchor.x, 136), window.innerWidth - 136),
                        top: Math.min(Math.max(anchor.y, 150), window.innerHeight - 150),
                        transform: 'translate(-50%, -50%)',
                    }}
                    onPointerDown={e => e.stopPropagation()}
                >
                        <div className="w-64 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 p-1.5 shadow-2xl">
                            <div className="flex items-center justify-between px-1.5 pb-1">
                                <span className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">Que tipo de relação é essa?</span>
                                <button
                                    className="cursor-pointer text-neutral-400 hover:text-red-500"
                                    title={isPending ? 'Cancelar (remove a relação)' : 'Fechar'}
                                    onClick={() => (isPending ? actions.deleteRelation(id) : setPickerOpen(false))}
                                >
                                    <X size={12} />
                                </button>
                            </div>
                            {(Object.keys(RELATION_META) as RelationKind[]).map(key => (
                                <button
                                    key={key}
                                    className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-neutral-100 dark:hover:bg-neutral-700 ${key === relationType ? 'bg-neutral-100 dark:bg-neutral-700/60' : ''}`}
                                    onClick={() => chooseType(key)}
                                >
                                    <RelationGlyph type={key} />
                                    <span className="min-w-0">
                                        <span className="block text-xs font-semibold" style={{ color: RELATION_META[key].color }}>{RELATION_META[key].title}</span>
                                        <span className="block text-[10px] leading-tight text-neutral-500 dark:text-neutral-400">{RELATION_META[key].description}</span>
                                        {showSets && <PropertyChips type={key} />}
                                    </span>
                                </button>
                            ))}
                        </div>
                </div>,
                document.body
            )}
        </>
    );
}
