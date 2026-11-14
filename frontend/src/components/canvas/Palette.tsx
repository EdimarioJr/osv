import { NODE_ICON } from './nodeIcons';

export const DRAG_DATA_KEY = 'application/osv-node-type';

const ITEMS: { type: 'module' | 'package' | 'class'; label: string; icon: React.ElementType; color: string; hint: string }[] = [
    { type: 'module', label: 'Módulo', icon: NODE_ICON.module.icon, color: NODE_ICON.module.color, hint: 'Solte em qualquer lugar do canvas' },
    { type: 'package', label: 'Pacote', icon: NODE_ICON.package.icon, color: NODE_ICON.package.color, hint: 'Solte dentro de um módulo' },
    { type: 'class', label: 'Classe', icon: NODE_ICON.class.icon, color: NODE_ICON.class.color, hint: 'Solte dentro de um pacote' },
];

export default function Palette() {
    return (
        <div className="absolute left-4 top-4 z-10 flex flex-col gap-2 bg-white/95 dark:bg-neutral-800/95 backdrop-blur rounded-xl border border-neutral-200 dark:border-neutral-700 shadow-lg p-2">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-neutral-400 px-1">Arraste para o canvas</span>
            {ITEMS.map(item => (
                <div
                    key={item.type}
                    draggable
                    onDragStart={(e) => {
                        e.dataTransfer.setData(DRAG_DATA_KEY, item.type);
                        e.dataTransfer.effectAllowed = 'move';
                    }}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 cursor-grab active:cursor-grabbing hover:shadow-md transition select-none"
                    title={item.hint}
                >
                    <item.icon size={16} color={item.color} />
                    <span className="text-xs font-medium text-neutral-700 dark:text-neutral-200">{item.label}</span>
                </div>
            ))}
        </div>
    );
}
