/** Marcadores SVG customizados para as arestas de relação (triângulo = herança/implementação, losango = agregação). */
export default function MarkerDefs() {
    return (
        <svg style={{ position: 'absolute', top: 0, left: 0, width: 0, height: 0 }}>
            <defs>
                <marker id="osv-marker-inheritance" viewBox="0 0 20 20" markerWidth="18" markerHeight="18" refX="18" refY="10" orient="auto-start-reverse">
                    <path d="M2,2 L18,10 L2,18 Z" fill="white" stroke="#2563eb" strokeWidth="1.5" />
                </marker>
                <marker id="osv-marker-realization" viewBox="0 0 20 20" markerWidth="18" markerHeight="18" refX="18" refY="10" orient="auto-start-reverse">
                    <path d="M2,2 L18,10 L2,18 Z" fill="white" stroke="#0891b2" strokeWidth="1.5" />
                </marker>
                <marker id="osv-marker-aggregation" viewBox="0 0 24 20" markerWidth="20" markerHeight="18" refX="22" refY="10" orient="auto-start-reverse">
                    <path d="M2,10 L12,2 L22,10 L12,18 Z" fill="white" stroke="#ea580c" strokeWidth="1.5" />
                </marker>
                <marker id="osv-marker-association" viewBox="0 0 14 14" markerWidth="12" markerHeight="12" refX="10" refY="7" orient="auto-start-reverse">
                    <path d="M1,1 L11,7 L1,13" fill="none" stroke="#059669" strokeWidth="1.8" />
                </marker>
            </defs>
        </svg>
    );
}
