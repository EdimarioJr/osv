import '@xyflow/react/dist/style.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ReactFlow,
    ReactFlowProvider,
    Background,
    BackgroundVariant,
    Controls,
    MiniMap,
    useNodesState,
    useEdgesState,
    useReactFlow,
    applyNodeChanges,
    applyEdgeChanges,
    addEdge,
    ConnectionMode,
    type Node,
    type NodeChange,
    type EdgeChange,
    type Connection,
} from '@xyflow/react';

import ModuleNode from './ModuleNode';
import PackageNode from './PackageNode';
import ClassNode from './ClassNode';
import RelationEdge from './RelationEdge';
import RelationLegend from './RelationLegend';
import MarkerDefs from './MarkerDefs';
import Palette, { DRAG_DATA_KEY } from './Palette';
import {
    structureToFlow,
    flowToStructure,
    getAbsolutePosition,
    fitContainers,
    MODULE_SIZE,
    PACKAGE_SIZE,
    CLASS_WIDTH,
    CONTAINER_PAD,
    PACKAGE_HEADER,
    MODULE_HEADER,
    type RelationEdgeData,
} from './adapter';
import type { CanvasActions } from './actions';
import type { ProjectStructure } from './types';

function isPointInsideNode(point: { x: number; y: number }, node: Node, nodesById?: Map<string, Node>): boolean {
    const abs = nodesById ? getAbsolutePosition(node, nodesById) : node.position;
    const width = Number(node.width ?? node.measured?.width ?? 0);
    const height = Number(node.height ?? node.measured?.height ?? 0);
    return point.x >= abs.x && point.x <= abs.x + width && point.y >= abs.y && point.y <= abs.y + height;
}

const nodeTypes = { moduleNode: ModuleNode, packageNode: PackageNode, classNode: ClassNode };
const edgeTypes = { relationEdge: RelationEdge };

interface ModelCanvasProps {
    structure: ProjectStructure;
    onChange: (structure: ProjectStructure) => void;
}

function ModelCanvasInner({ structure, onChange }: ModelCanvasProps) {
    // Semeia o canvas apenas uma vez a partir da estrutura inicial recebida — o canvas
    // passa a ser a fonte de verdade em memória; alterações são propagadas via onChange.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const initialFlow = useMemo(() => structureToFlow(structure), []);
    const [nodes, setNodes] = useNodesState(initialFlow.nodes);
    const [edges, setEdges] = useEdgesState(initialFlow.edges);
    const [hint, setHint] = useState<string | null>(null);
    const hintTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const nodesRef = useRef<Node[]>(nodes);
    useEffect(() => { nodesRef.current = nodes; }, [nodes]);

    // Pacote cresce para caber as classes e módulo para caber os pacotes (só aumenta).
    useEffect(() => {
        const fitted = fitContainers(nodes);
        if (fitted) setNodes(fitted);
    }, [nodes, setNodes]);

    /** Y logo abaixo do último filho do contêiner (ou o início, se não há filhos). */
    const nextChildY = useCallback((parentId: string, start: number, gap: number) => {
        const kids = nodesRef.current.filter(n => n.parentId === parentId);
        if (!kids.length) return start;
        return Math.max(...kids.map(k => k.position.y + Number(k.height ?? k.measured?.height ?? 110))) + gap;
    }, []);

    const latestStructureRef = useRef(structure);
    const onChangeRef = useRef(onChange);
    useEffect(() => { onChangeRef.current = onChange; }, [onChange]);

    useEffect(() => {
        const t = setTimeout(() => {
            const next = flowToStructure(nodes, edges, latestStructureRef.current);
            latestStructureRef.current = next;
            onChangeRef.current(next);
        }, 150);
        return () => clearTimeout(t);
    }, [nodes, edges]);

    const { screenToFlowPosition } = useReactFlow();

    const showHint = useCallback((message: string) => {
        setHint(message);
        if (hintTimeoutRef.current) clearTimeout(hintTimeoutRef.current);
        hintTimeoutRef.current = setTimeout(() => setHint(null), 2500);
    }, []);

    const removeNodesCascade = useCallback((ids: string[]) => {
        const removeIds = new Set(ids);
        let added = true;
        while (added) {
            added = false;
            nodesRef.current.forEach(n => {
                if (n.parentId && removeIds.has(n.parentId) && !removeIds.has(n.id)) {
                    removeIds.add(n.id);
                    added = true;
                }
            });
        }
        setNodes(nds => nds.filter(n => !removeIds.has(n.id)));
        setEdges(eds => eds.filter(e => !removeIds.has(e.source) && !removeIds.has(e.target)));
    }, [setNodes, setEdges]);

    const onNodesChange = useCallback((changes: NodeChange[]) => {
        const removeChanges = changes.filter((c): c is Extract<NodeChange, { type: 'remove' }> => c.type === 'remove');
        const otherChanges = changes.filter(c => c.type !== 'remove');
        if (otherChanges.length) setNodes(nds => applyNodeChanges(otherChanges, nds));
        if (removeChanges.length) removeNodesCascade(removeChanges.map(c => c.id));
    }, [setNodes, removeNodesCascade]);

    const onEdgesChange = useCallback((changes: EdgeChange[]) => {
        setEdges(eds => applyEdgeChanges(changes, eds));
    }, [setEdges]);

    const onConnect = useCallback((connection: Connection) => {
        if (!connection.source || !connection.target || connection.source === connection.target) return;
        // Sem tipo definido — a aresta nasce "pendente" e a RelationEdge abre o seletor de tipo
        // imediatamente, para deixar explícita a escolha entre herança/associação/agregação.
        setEdges(eds => addEdge({
            ...connection,
            id: `r${Date.now()}`,
            type: 'relationEdge',
            data: {} as RelationEdgeData,
        }, eds));
    }, [setEdges]);

    const actions = useMemo<CanvasActions>(() => ({
        renameNode: (id, name) => setNodes(nds => nds.map(n => n.id === id ? { ...n, data: { ...n.data, name } } : n)),

        deleteNode: (id) => removeNodesCascade([id]),

        addPackage: (moduleId) => {
            const newNode: Node = {
                id: `p${Date.now()}`,
                type: 'packageNode',
                parentId: moduleId,
                extent: 'parent',
                position: { x: CONTAINER_PAD, y: nextChildY(moduleId, MODULE_HEADER, CONTAINER_PAD) },
                width: PACKAGE_SIZE.width,
                height: PACKAGE_SIZE.height,
                data: { kind: 'package', name: 'Novo Pacote' },
            };
            setNodes(nds => [...nds, newNode]);
        },

        addClass: (packageId) => {
            const newNode: Node = {
                id: `c${Date.now()}`,
                type: 'classNode',
                parentId: packageId,
                extent: 'parent',
                position: { x: CONTAINER_PAD, y: nextChildY(packageId, PACKAGE_HEADER, 12) },
                width: CLASS_WIDTH,
                data: { kind: 'class', name: 'NovaClasse', classType: 'concrete', attributes: [], methods: [] },
            };
            setNodes(nds => [...nds, newNode]);
        },

        setSuperclass: (id, superId) => {
            setEdges(eds => {
                const rest = eds.filter(e => !(e.source === id && (e.data as RelationEdgeData | undefined)?.relationType === 'inheritance'));
                if (!superId || superId === id) return rest;
                return [...rest, {
                    id: `r${Date.now()}`,
                    type: 'relationEdge',
                    source: id,
                    target: superId,
                    sourceHandle: 't',
                    targetHandle: 'b',
                    data: { relationType: 'inheritance' } as RelationEdgeData,
                }];
            });
        },

        addSubclass: (id) => {
            const parent = nodesRef.current.find(n => n.id === id);
            if (!parent || !parent.parentId) return;
            const newId = `c${Date.now()}`;
            const w = Number(parent.width ?? parent.measured?.width ?? CLASS_WIDTH);
            const newNode: Node = {
                id: newId,
                type: 'classNode',
                parentId: parent.parentId,
                extent: 'parent',
                position: { x: parent.position.x + w + 110, y: parent.position.y },
                width: CLASS_WIDTH,
                data: { kind: 'class', name: 'NovaSubclasse', classType: 'concrete', attributes: [], methods: [] },
            };
            setNodes(nds => [...nds, newNode]);
            setEdges(eds => [...eds, {
                id: `r${Date.now() + 1}`,
                type: 'relationEdge',
                source: newId,
                target: id,
                sourceHandle: 'l',
                targetHandle: 'r',
                data: { relationType: 'inheritance' } as RelationEdgeData,
            }]);
        },

        setClassType: (id, type) => setNodes(nds => nds.map(n => n.id === id ? { ...n, data: { ...n.data, classType: type } } : n)),
        setAttributes: (id, attributes) => setNodes(nds => nds.map(n => n.id === id ? { ...n, data: { ...n.data, attributes } } : n)),
        setMethods: (id, methods) => setNodes(nds => nds.map(n => n.id === id ? { ...n, data: { ...n.data, methods } } : n)),

        setRelationType: (id, type) => setEdges(eds => eds.map(e => (
            e.id === id ? { ...e, data: { ...e.data, relationType: type } } : e
        ))),
        deleteRelation: (id) => setEdges(eds => eds.filter(e => e.id !== id)),
    }), [setNodes, setEdges, removeNodesCascade, nextChildY]);

    const nodesWithActions = useMemo(() => {
        const classNodes = nodes.filter(n => n.type === 'classNode');
        const byId = new Map(classNodes.map(n => [n.id, n]));
        const nameOf = (id: string) => String(byId.get(id)?.data.name || '');
        // Nomes das classes: oferecidos como tipo nas listas de atributo/retorno
        const classNames = classNodes.map(n => String(n.data.name || '')).filter(Boolean);
        // Herança: source = subclasse, target = superclasse
        const superOf = new Map<string, string>();
        edges.forEach(e => {
            if ((e.data as RelationEdgeData | undefined)?.relationType === 'inheritance' && byId.has(e.source) && byId.has(e.target)) superOf.set(e.source, e.target);
        });
        const ancestors = (id: string) => {
            const out: string[] = [];
            const seen = new Set([id]);
            let cur = superOf.get(id);
            while (cur && !seen.has(cur)) { out.push(cur); seen.add(cur); cur = superOf.get(cur); }
            return out;
        };
        return nodes.map(n => {
            if (n.type !== 'classNode') return { ...n, data: { ...n.data, actions } };
            const anc = ancestors(n.id);
            const superId = superOf.get(n.id);
            return {
                ...n,
                data: {
                    ...n.data,
                    actions,
                    classNames,
                    superclass: superId ? { id: superId, name: nameOf(superId) } : null,
                    // não oferece a si mesma nem as descendentes (evita ciclo)
                    superOptions: classNodes
                        .filter(c => c.id !== n.id && !ancestors(c.id).includes(n.id))
                        .map(c => ({ id: c.id, name: String(c.data.name || '(sem nome)') })),
                    inherited: anc.map(a => ({
                        from: nameOf(a),
                        attributes: ((byId.get(a)!.data.attributes as string[]) || []).filter(x => x.trim()),
                        methods: ((byId.get(a)!.data.methods as string[]) || []).filter(x => x.trim()),
                    })),
                },
            };
        });
    }, [nodes, edges, actions]);
    const edgesWithActions = useMemo(
        () => edges.map(e => ({ ...e, data: { ...e.data, actions } })),
        [edges, actions]
    );

    const onDragOver = useCallback((event: React.DragEvent) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
    }, []);

    const onDrop = useCallback((event: React.DragEvent) => {
        event.preventDefault();
        const kind = event.dataTransfer.getData(DRAG_DATA_KEY) as 'module' | 'package' | 'class' | '';
        if (!kind) return;
        const point = screenToFlowPosition({ x: event.clientX, y: event.clientY });

        if (kind === 'module') {
            const newNode: Node = {
                id: `m${Date.now()}`,
                type: 'moduleNode',
                position: point,
                width: MODULE_SIZE.width,
                height: MODULE_SIZE.height,
                data: { kind: 'module', name: 'Novo Módulo' },
            };
            setNodes(nds => [...nds, newNode]);
            return;
        }

        const nodesById = new Map(nodesRef.current.map(n => [n.id, n]));

        if (kind === 'package') {
            const targetModule = nodesRef.current.find(n => n.type === 'moduleNode' && isPointInsideNode(point, n));
            if (!targetModule) { showHint('Solte o Pacote dentro de um Módulo.'); return; }
            const abs = getAbsolutePosition(targetModule, nodesById);
            const newNode: Node = {
                id: `p${Date.now()}`,
                type: 'packageNode',
                parentId: targetModule.id,
                extent: 'parent',
                position: { x: Math.max(8, point.x - abs.x), y: Math.max(MODULE_HEADER - 4, point.y - abs.y) },
                width: PACKAGE_SIZE.width,
                height: PACKAGE_SIZE.height,
                data: { kind: 'package', name: 'Novo Pacote' },
            };
            setNodes(nds => [...nds, newNode]);
            return;
        }

        if (kind === 'class') {
            const targetPackage = nodesRef.current.find(n => n.type === 'packageNode' && isPointInsideNode(point, n, nodesById));
            if (!targetPackage) { showHint('Solte a Classe dentro de um Pacote.'); return; }
            const abs = getAbsolutePosition(targetPackage, nodesById);
            const newNode: Node = {
                id: `c${Date.now()}`,
                type: 'classNode',
                parentId: targetPackage.id,
                extent: 'parent',
                position: { x: Math.max(8, point.x - abs.x), y: Math.max(PACKAGE_HEADER - 4, point.y - abs.y) },
                width: CLASS_WIDTH,
                data: { kind: 'class', name: 'NovaClasse', classType: 'concrete', attributes: [], methods: [] },
            };
            setNodes(nds => [...nds, newNode]);
        }
    }, [screenToFlowPosition, setNodes, showHint]);

    return (
        <div className="relative w-full h-full">
            <MarkerDefs />
            <Palette />
            <RelationLegend />
            {hint && (
                <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 bg-orange-100 dark:bg-orange-900/60 text-orange-800 dark:text-orange-200 text-xs font-medium px-3 py-1.5 rounded-full shadow border border-orange-300 dark:border-orange-700">
                    {hint}
                </div>
            )}
            <ReactFlow
                nodes={nodesWithActions}
                edges={edgesWithActions}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                onDrop={onDrop}
                onDragOver={onDragOver}
                nodeTypes={nodeTypes}
                edgeTypes={edgeTypes}
                connectionMode={ConnectionMode.Loose}
                deleteKeyCode={['Backspace', 'Delete']}
                fitView
                minZoom={0.15}
                proOptions={{ hideAttribution: true }}
            >
                <Background variant={BackgroundVariant.Dots} gap={18} size={1} />
                {/* deslocado para a direita: o canto inferior esquerdo é do bot do tutor */}
                <Controls style={{ left: 72 }} />
                <MiniMap pannable zoomable className="!bg-white dark:!bg-neutral-800" />
            </ReactFlow>
        </div>
    );
}

export default function ModelCanvas(props: ModelCanvasProps) {
    return (
        <ReactFlowProvider>
            <ModelCanvasInner {...props} />
        </ReactFlowProvider>
    );
}
