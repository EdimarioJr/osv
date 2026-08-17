import { useState } from 'react';
import { BaseEdge, EdgeLabelRenderer, getBezierPath, type EdgeProps } from '@xyflow/react';
import { X } from 'lucide-react';
import type { RelationEdgeData } from './adapter';
import type { CanvasActions } from './actions';
import { RELATION_META, type RelationKind } from './types';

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
    const meta = relationType ? RELATION_META[relationType] : null;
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
        actions.setRelationType(id, type);
        setPickerOpen(false);
    };

    return (
        <>
            <BaseEdge
                id={id}
                path={edgePath}
                markerEnd={relationType ? MARKER_BY_TYPE[relationType] : undefined}
                style={{
                    stroke: meta ? meta.color : PENDING_COLOR,
                    strokeWidth: 1.75,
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
                    {pickerOpen ? (
                        <div className="flex items-center gap-1 bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 rounded-full shadow-lg px-1.5 py-1">
                            {(Object.keys(RELATION_META) as RelationKind[]).map(key => (
                                <button
                                    key={key}
                                    className="px-2 h-6 rounded-full text-[10px] font-bold text-white flex items-center justify-center hover:scale-105 transition whitespace-nowrap"
                                    style={{ background: RELATION_META[key].color }}
                                    title={RELATION_META[key].title}
                                    onClick={() => chooseType(key)}
                                >
                                    {RELATION_META[key].title}
                                </button>
                            ))}
                            <button
                                className="w-5 h-5 rounded-full text-neutral-400 hover:text-red-500 flex items-center justify-center shrink-0"
                                title="Cancelar / remover relação"
                                onClick={() => actions.deleteRelation(id)}
                            >
                                <X size={11} />
                            </button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-0.5">
                            <button
                                className="px-2.5 h-5 rounded-full text-[10px] font-bold text-white shadow whitespace-nowrap"
                                style={{ background: meta!.color }}
                                title="Clique para trocar o tipo de relação"
                                onClick={() => setPickerOpen(true)}
                            >
                                {meta!.title}
                            </button>
                            <button
                                className="w-4 h-4 rounded-full bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 text-neutral-500 flex items-center justify-center shadow hover:text-red-500"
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
