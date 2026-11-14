import { useState } from 'react';
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import { X } from 'lucide-react';
import type { RelationEdgeData } from './adapter';
import type { CanvasActions } from './actions';
import { RELATION_META, type RelationKind } from './types';
import RelationGlyph from './RelationGlyph';

const MARKER_BY_TYPE: Record<RelationKind, string> = {
    inheritance: 'url(#osv-marker-inheritance)',
    aggregation: 'url(#osv-marker-aggregation)',
    association: 'url(#osv-marker-association)',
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
    const { relationType, actions } = (data || {}) as RelationEdgeData & { actions: CanvasActions };
    const isPending = !relationType;
    const meta = relationType ? (RELATION_META[relationType] ?? null) : null;
    // Relação recém-criada nasce sem tipo — o seletor abre automaticamente até o usuário escolher.
    const [pickerOpen, setPickerOpen] = useState(isPending);

    const [edgePath, labelX, labelY] = getBezierPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
    });

    const chooseType = (type: RelationKind) => {
        // recusado (ex.: herança circular): mantém o seletor aberto para escolher outro tipo
        if (actions.setRelationType(id, type)) setPickerOpen(false);
    };

    return (
        <>
            <BaseEdge
                id={id}
                path={edgePath}
                markerEnd={relationType ? MARKER_BY_TYPE[relationType] : undefined}
                style={{
                    stroke: meta ? meta.color : PENDING_COLOR,
                    strokeWidth: 2,
                    strokeDasharray: isPending ? '5 4' : undefined,
                }}
            />
            <EdgeLabelRenderer>
                <div
                    style={{
                        position: 'absolute',
                        transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
                    }}
                    className="nodrag nopan pointer-events-auto"
                >
                    {pickerOpen || !meta ? (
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
                                    </span>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <div className="flex items-center gap-0.5">
                            <button
                                className="flex h-6 cursor-pointer items-center gap-1 rounded-full border bg-white dark:bg-neutral-800 px-2 text-[10px] font-bold shadow whitespace-nowrap"
                                style={{ color: meta.color, borderColor: meta.color }}
                                title="Clique para trocar o tipo de relação"
                                onClick={() => setPickerOpen(true)}
                            >
                                <RelationGlyph type={relationType as RelationKind} width={26} />
                                {meta.title}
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
        </>
    );
}
