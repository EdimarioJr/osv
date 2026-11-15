import type { RelationKind } from './types';
import { RELATION_META } from './types';

/** Mini desenho da relação (linha + ponta), igual ao que aparece no canvas. Usado no seletor e na legenda. */
export default function RelationGlyph({ type, width = 44 }: { type: RelationKind; width?: number }) {
    const color = RELATION_META[type]?.color ?? '#94a3b8';
    return (
        <svg width={width} height={16} viewBox="0 0 44 16" className="shrink-0" aria-hidden>
            {type === 'inheritance' && (
                <>
                    <line x1="2" y1="8" x2="30" y2="8" stroke={color} strokeWidth="2" />
                    <path d="M42,8 L30,2 L30,14 Z" fill="white" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
                </>
            )}
            {type === 'realization' && (
                <>
                    <line x1="2" y1="8" x2="30" y2="8" stroke={color} strokeWidth="2" strokeDasharray="4 3" />
                    <path d="M42,8 L30,2 L30,14 Z" fill="white" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
                </>
            )}
            {type === 'aggregation' && (
                <>
                    <line x1="2" y1="8" x2="26" y2="8" stroke={color} strokeWidth="2" />
                    <path d="M42,8 L34,2 L26,8 L34,14 Z" fill="white" stroke={color} strokeWidth="1.8" strokeLinejoin="round" />
                </>
            )}
            {type === 'association' && (
                <>
                    {/* simétrica: vale nos dois sentidos, então a linha não tem seta */}
                    <line x1="2" y1="8" x2="42" y2="8" stroke={color} strokeWidth="2" />
                </>
            )}
        </svg>
    );
}
