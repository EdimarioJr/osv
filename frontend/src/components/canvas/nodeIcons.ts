import { Layers, Package, Box } from 'lucide-react';

/** Ícones e cores de cada nível da modelagem (usados no palette e nos nós, para ficarem iguais). */
export const NODE_ICON = {
    module: { icon: Layers, color: '#2563eb' },
    package: { icon: Package, color: '#059669' },
    class: { icon: Box, color: '#7c3aed' },
} as const;
