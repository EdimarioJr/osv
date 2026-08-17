import { useEffect, useRef, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { Trash2, Plus, X } from 'lucide-react';
import InlineText from './InlineText';
import type { ClassNodeData } from './adapter';
import type { CanvasActions } from './actions';
import { CLASS_TYPE_META, type ClassKind } from './types';

const TYPE_CYCLE: ClassKind[] = ['concrete', 'abstract', 'interface'];

function EditableRow({ value, placeholder, onChange, onRemove, autoFocus }: {
    value: string;
    placeholder: string;
    onChange: (v: string) => void;
    onRemove: () => void;
    autoFocus?: boolean;
}) {
    const ref = useRef<HTMLInputElement>(null);
    useEffect(() => {
        if (autoFocus) ref.current?.focus();
    }, [autoFocus]);

    return (
        <div className="group flex items-center gap-1">
            <input
                ref={ref}
                value={value}
                placeholder={placeholder}
                onChange={e => onChange(e.target.value)}
                className="nodrag nopan flex-1 min-w-0 bg-transparent outline-none font-mono text-[11px] text-neutral-700 dark:text-neutral-200 border-b border-transparent focus:border-blue-400"
            />
            <button
                className="nodrag opacity-0 group-hover:opacity-100 text-neutral-400 hover:text-red-500 transition"
                onClick={onRemove}
                tabIndex={-1}
            >
                <X size={11} />
            </button>
        </div>
    );
}

export default function ClassNode({ id, data, selected }: NodeProps) {
    const { name, classType, attributes, methods, actions } = data as ClassNodeData & { actions: CanvasActions };
    const [justAddedAttr, setJustAddedAttr] = useState(false);
    const [justAddedMethod, setJustAddedMethod] = useState(false);
    const typeMeta = CLASS_TYPE_META[classType] || CLASS_TYPE_META.concrete;

    const cycleType = () => {
        const idx = TYPE_CYCLE.indexOf(classType);
        actions.setClassType(id, TYPE_CYCLE[(idx + 1) % TYPE_CYCLE.length]);
    };

    const handleStyle = { background: '#94a3b8', width: 8, height: 8 };

    return (
        <div
            className={`rounded-lg border bg-white dark:bg-neutral-800 shadow-sm text-left ${selected ? 'border-blue-500 ring-2 ring-blue-200 dark:ring-blue-900' : 'border-neutral-300 dark:border-neutral-600'}`}
        >
            <Handle type="source" position={Position.Top} id="t" style={handleStyle} />
            <Handle type="source" position={Position.Right} id="r" style={handleStyle} />
            <Handle type="source" position={Position.Bottom} id="b" style={handleStyle} />
            <Handle type="source" position={Position.Left} id="l" style={handleStyle} />

            <div className="flex items-center gap-1.5 px-2 py-1.5 border-b border-neutral-200 dark:border-neutral-700">
                <button
                    className="nodrag text-[9px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded-full border shrink-0"
                    style={{ color: typeMeta.color, borderColor: typeMeta.color }}
                    onClick={(e) => { e.stopPropagation(); cycleType(); }}
                    title="Clique para trocar o tipo (concreta/abstrata/interface)"
                >
                    {typeMeta.label}
                </button>
                <InlineText
                    value={name}
                    onCommit={(v) => actions.renameNode(id, v)}
                    className="flex-1 font-semibold text-xs text-neutral-900 dark:text-neutral-100 truncate"
                    inputClassName="flex-1 font-semibold text-xs text-neutral-900 dark:text-neutral-100"
                />
                <button
                    className="nodrag text-neutral-400 hover:text-red-500 transition shrink-0"
                    onClick={(e) => { e.stopPropagation(); actions.deleteNode(id); }}
                    title="Excluir classe"
                >
                    <Trash2 size={12} />
                </button>
            </div>

            <div className="px-2 py-1.5 border-b border-neutral-100 dark:border-neutral-700 space-y-0.5">
                {attributes.map((attr, i) => (
                    <EditableRow
                        key={i}
                        value={attr}
                        placeholder="nome:Tipo"
                        autoFocus={justAddedAttr && i === attributes.length - 1}
                        onChange={(v) => {
                            const next = [...attributes];
                            next[i] = v;
                            actions.setAttributes(id, next);
                        }}
                        onRemove={() => actions.setAttributes(id, attributes.filter((_, idx) => idx !== i))}
                    />
                ))}
                <button
                    className="nodrag flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400 hover:underline"
                    onClick={(e) => {
                        e.stopPropagation();
                        setJustAddedAttr(true);
                        actions.setAttributes(id, [...attributes, '']);
                    }}
                >
                    <Plus size={10} /> atributo
                </button>
            </div>

            <div className="px-2 py-1.5 space-y-0.5">
                {methods.map((method, i) => (
                    <EditableRow
                        key={i}
                        value={method}
                        placeholder="nome(param:Tipo):Retorno"
                        autoFocus={justAddedMethod && i === methods.length - 1}
                        onChange={(v) => {
                            const next = [...methods];
                            next[i] = v;
                            actions.setMethods(id, next);
                        }}
                        onRemove={() => actions.setMethods(id, methods.filter((_, idx) => idx !== i))}
                    />
                ))}
                <button
                    className="nodrag flex items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400 hover:underline"
                    onClick={(e) => {
                        e.stopPropagation();
                        setJustAddedMethod(true);
                        actions.setMethods(id, [...methods, '']);
                    }}
                >
                    <Plus size={10} /> método
                </button>
            </div>
        </div>
    );
}
