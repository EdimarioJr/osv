import { NodeResizer, type NodeProps } from '@xyflow/react';
import { Trash2, FolderPlus } from 'lucide-react';
import InlineText from './InlineText';
import type { ModuleNodeData } from './adapter';
import type { CanvasActions } from './actions';
import { NODE_ICON } from './nodeIcons';
import SetFormula from './SetFormula';

export default function ModuleNode({ id, data, selected }: NodeProps) {
    const { name, actions, formula, showSets } = data as ModuleNodeData & { actions: CanvasActions; formula?: string; showSets?: boolean };

    return (
        <div className="w-full h-full rounded-xl border-2 border-dashed border-blue-300 dark:border-blue-700 bg-blue-50/40 dark:bg-blue-950/20 flex flex-col">
            <NodeResizer
                isVisible={selected}
                minWidth={240}
                minHeight={120}
                lineClassName="!border-blue-400"
                handleClassName="!bg-blue-500 !border-blue-600 !w-2 !h-2"
            />
            <div className="px-3 py-1.5 border-b border-blue-200 dark:border-blue-800">
            <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-blue-600 dark:text-blue-400"><NODE_ICON.module.icon size={14} />Módulo</span>
                <InlineText
                    value={name}
                    onCommit={(v) => actions.renameNode(id, v)}
                    className="flex-1 font-semibold text-sm text-blue-900 dark:text-blue-200 truncate"
                    inputClassName="flex-1 font-semibold text-sm text-blue-900 dark:text-blue-200"
                />
                <button
                    className="nodrag p-1 rounded hover:bg-blue-100 dark:hover:bg-blue-900 text-blue-700 dark:text-blue-300"
                    title="Adicionar pacote"
                    onClick={(e) => { e.stopPropagation(); actions.addPackage(id); }}
                >
                    <FolderPlus size={14} />
                </button>
                <button
                    className="nodrag p-1 rounded hover:bg-red-100 dark:hover:bg-red-900 text-red-500"
                    title="Excluir módulo"
                    onClick={(e) => { e.stopPropagation(); actions.deleteNode(id); }}
                >
                    <Trash2 size={14} />
                </button>
            </div>
            {showSets && formula && <SetFormula formula={formula} explain="Um módulo é um conjunto de pacotes: tudo o que está dentro dele faz parte dele. ∅ quer dizer conjunto vazio." className="mt-0.5 !text-blue-700/80 dark:!text-blue-300/80" />}
            </div>
            <div className="flex-1 relative" />
        </div>
    );
}
