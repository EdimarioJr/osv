import { NodeResizer, type NodeProps } from '@xyflow/react';
import { Trash2, FilePlus } from 'lucide-react';
import InlineText from './InlineText';
import type { PackageNodeData } from './adapter';
import type { CanvasActions } from './actions';
import { NODE_ICON } from './nodeIcons';
import SetFormula from './SetFormula';

export default function PackageNode({ id, data, selected }: NodeProps) {
    const { name, actions, formula, showSets } = data as PackageNodeData & { actions: CanvasActions; formula?: string; showSets?: boolean };

    return (
        <div className="w-full h-full rounded-lg border-2 border-dashed border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/20 flex flex-col">
            <NodeResizer
                isVisible={selected}
                minWidth={200}
                minHeight={90}
                lineClassName="!border-emerald-400"
                handleClassName="!bg-emerald-500 !border-emerald-600 !w-2 !h-2"
            />
            <div className="px-2.5 py-1.5 border-b border-emerald-200 dark:border-emerald-800">
            <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400"><NODE_ICON.package.icon size={13} />Pacote</span>
                <InlineText
                    value={name}
                    onCommit={(v) => actions.renameNode(id, v)}
                    className="flex-1 font-semibold text-xs text-emerald-900 dark:text-emerald-200 truncate"
                    inputClassName="flex-1 font-semibold text-xs text-emerald-900 dark:text-emerald-200"
                />
                <button
                    className="nodrag p-1 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300"
                    title="Adicionar classe"
                    onClick={(e) => { e.stopPropagation(); actions.addClass(id); }}
                >
                    <FilePlus size={13} />
                </button>
                <button
                    className="nodrag p-1 rounded hover:bg-red-100 dark:hover:bg-red-900 text-red-500"
                    title="Excluir pacote"
                    onClick={(e) => { e.stopPropagation(); actions.deleteNode(id); }}
                >
                    <Trash2 size={13} />
                </button>
            </div>
            {showSets && formula && <SetFormula formula={formula} explain="Um pacote é um conjunto de classes: tudo o que está dentro dele faz parte dele. ∅ quer dizer conjunto vazio." className="mt-0.5 !text-emerald-700/80 dark:!text-emerald-300/80" />}
            </div>
            <div className="flex-1 relative" />
        </div>
    );
}
