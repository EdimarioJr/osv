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
import type { Edge } from '@xyflow/react';
import RelationEdge from './RelationEdge';
import RelationLegend from './RelationLegend';
import MarkerDefs from './MarkerDefs';
import FormalismPanel from './FormalismPanel';
import SetDiagram from './SetDiagram';
import FormalismToolbar from './FormalismToolbar';
import { setName, setOf } from './formalism';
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
import type { ClassKind, ProjectStructure, RelationKind } from './types';
import { buildOopModel, type OopClass } from './oop';

/** Herança e implementação têm regras de tipo: classe herda de classe, interface estende interface, classe implementa interface. */
function relationProblem(type: RelationKind, source?: Node, target?: Node): string | null {
    const st = source?.data.classType as ClassKind | undefined;
    const tt = target?.data.classType as ClassKind | undefined;
    if (!st || !tt) return null;
    if (type === 'inheritance') {
        if (st === 'interface' && tt !== 'interface') return 'Uma interface só pode estender outra interface.';
        if (st !== 'interface' && tt === 'interface') return 'Classe não herda de interface: use "Implementa".';
    }
    if (type === 'realization') {
        if (tt !== 'interface') return 'Só dá para implementar uma interface. Para herdar de uma classe, use "Herança".';
        if (st === 'interface') return 'Interface não implementa outra: use "Herança" (uma interface estende a outra).';
    }
    return null;
}

function isPointInsideNode(point: { x: number; y: number }, node: Node, nodesById?: Map<string, Node>): boolean {
    const abs = nodesById ? getAbsolutePosition(node, nodesById) : node.position;
    const width = Number(node.width ?? node.measured?.width ?? 0);
    const height = Number(node.height ?? node.measured?.height ?? 0);
    return point.x >= abs.x && point.x <= abs.x + width && point.y >= abs.y && point.y <= abs.y + height;
}

const MINIMAP_COLORS: Record<string, string> = { moduleNode: '#3b82f6', packageNode: '#10b981', classNode: '#8b5cf6' };
const minimapColor = (n: Node) => MINIMAP_COLORS[n.type || ''] || '#94a3b8';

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
    // Formalismo de Poornima e Suma no canvas: a notação de conjuntos fica sempre visível nos elementos
    // (é parte da proposta do TCC, o estudante não desliga). Painel e visão de conjuntos são opcionais.
    const showSets = true;
    const [panelOpen, setPanelOpen] = useState(false);
    const [view, setView] = useState<'diagram' | 'sets'>('diagram');
    const hintTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const nodesRef = useRef<Node[]>(nodes);
    useEffect(() => { nodesRef.current = nodes; }, [nodes]);
    const edgesRef = useRef<Edge[]>(edges);
    useEffect(() => { edgesRef.current = edges; }, [edges]);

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
        // Sem extent 'parent' (ele travava o aumento do objeto interno): a gente só impede o filho de sair pela
        // esquerda/topo do contêiner. Pela direita/baixo ele pode passar e o contêiner cresce (fitContainers).
        const clamped = changes.map(c => {
            if (c.type !== 'position' || !c.position) return c;
            const node = nodesRef.current.find(n => n.id === c.id);
            if (!node?.parentId) return c;
            const minY = node.type === 'packageNode' ? MODULE_HEADER - 4 : PACKAGE_HEADER - 4;
            return { ...c, position: { x: Math.max(8, c.position.x), y: Math.max(minY, c.position.y) } };
        });
        changes = clamped;
        const otherChanges = changes.filter(c => c.type !== 'remove');
        if (otherChanges.length) setNodes(nds => applyNodeChanges(otherChanges, nds));
        if (removeChanges.length) removeNodesCascade(removeChanges.map(c => c.id));
    }, [setNodes, removeNodesCascade]);

    const onEdgesChange = useCallback((changes: EdgeChange[]) => {
        setEdges(eds => applyEdgeChanges(changes, eds));
    }, [setEdges]);

    const onConnect = useCallback((connection: Connection) => {
        if (!connection.source || !connection.target || connection.source === connection.target) return;
        // Duas classes só podem ter UMA relação entre si (em qualquer direção): herança e agregação juntas não fazem sentido.
        const already = edgesRef.current.find(e =>
            (e.source === connection.source && e.target === connection.target) || (e.source === connection.target && e.target === connection.source));
        if (already) {
            showHint('Essas duas classes já têm uma relação. Clique no rótulo dela para trocar o tipo.');
            return;
        }
        // Sem tipo definido — a aresta nasce "pendente" e a RelationEdge abre o seletor de tipo
        // imediatamente, para deixar explícita a escolha entre herança/associação/agregação.
        setEdges(eds => addEdge({
            ...connection,
            id: `r${Date.now()}`,
            type: 'relationEdge',
            data: {} as RelationEdgeData,
        }, eds));
    }, [setEdges, showHint]);

    const actions = useMemo<CanvasActions>(() => ({
        renameNode: (id, name) => setNodes(nds => nds.map(n => n.id === id ? { ...n, data: { ...n.data, name } } : n)),

        deleteNode: (id) => removeNodesCascade([id]),

        addPackage: (moduleId) => {
            const newNode: Node = {
                id: `p${Date.now()}`,
                type: 'packageNode',
                parentId: moduleId,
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
                position: { x: CONTAINER_PAD, y: nextChildY(packageId, PACKAGE_HEADER, 24) },
                width: CLASS_WIDTH,
                data: { kind: 'class', name: 'NovaClasse', classType: 'concrete', attributes: [], methods: [] },
            };
            setNodes(nds => [...nds, newNode]);
        },

        setSuperclass: (id, superId) => {
            if (superId) {
                const clash = edgesRef.current.find(e =>
                    ((e.source === id && e.target === superId) || (e.source === superId && e.target === id))
                    && !((e.data as RelationEdgeData | undefined)?.relationType === 'inheritance' && e.source === id));
                if (clash) { showHint('Essas classes já têm outra relação. Remova-a antes de definir a herança.'); return; }
                const problem = relationProblem('inheritance', nodesRef.current.find(n => n.id === id), nodesRef.current.find(n => n.id === superId));
                if (problem) { showHint(problem); return; }
            }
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
                position: { x: parent.position.x + w + 120, y: parent.position.y },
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
        setInstances: (id, instances) => setNodes(nds => nds.map(n => n.id === id ? { ...n, data: { ...n.data, instances } } : n)),

        addInterface: (id, interfaceId) => {
            if (id === interfaceId) return;
            const clash = edgesRef.current.find(e => (e.source === id && e.target === interfaceId) || (e.source === interfaceId && e.target === id));
            if (clash) { showHint('Essas classes já têm uma relação. Clique no rótulo dela para trocar o tipo.'); return; }
            const problem = relationProblem('realization', nodesRef.current.find(n => n.id === id), nodesRef.current.find(n => n.id === interfaceId));
            if (problem) { showHint(problem); return; }
            setEdges(eds => [...eds, {
                id: `r${Date.now()}`,
                type: 'relationEdge',
                source: id,
                target: interfaceId,
                sourceHandle: 't',
                targetHandle: 'b',
                data: { relationType: 'realization' } as RelationEdgeData,
            }]);
        },
        removeInterface: (id, interfaceId) => setEdges(eds => eds.filter(e =>
            !(e.source === id && e.target === interfaceId && (e.data as RelationEdgeData | undefined)?.relationType === 'realization'))),

        setRelationType: (id, type) => {
            const edge = edgesRef.current.find(e => e.id === id);
            if (edge) {
                const problem = relationProblem(type, nodesRef.current.find(n => n.id === edge.source), nodesRef.current.find(n => n.id === edge.target));
                if (problem) { showHint(problem); return false; }
            }
            if (edge && type === 'inheritance') {
                const others = edgesRef.current.filter(e => e.id !== id && (e.data as RelationEdgeData | undefined)?.relationType === 'inheritance');
                if (others.some(e => e.source === edge.source)) {
                    showHint('Uma classe só pode ter uma superclasse.');
                    return false;
                }
                // sobe a cadeia de superclasses do destino: se chegar na origem, seria herança circular
                let cur: string | undefined = edge.target;
                const seen = new Set<string>();
                while (cur && !seen.has(cur)) {
                    if (cur === edge.source) { showHint('Herança circular: a superclasse não pode herdar da própria subclasse.'); return false; }
                    seen.add(cur);
                    cur = others.find(e => e.source === cur)?.target;
                }
            }
            setEdges(eds => eds.map(e => (e.id === id ? { ...e, data: { ...e.data, relationType: type } } : e)));
            return true;
        },
        deleteRelation: (id) => setEdges(eds => eds.filter(e => e.id !== id)),

        connect: (from, to, type) => {
            if (from === to) { showHint('Escolha outra classe: a relação liga duas classes diferentes.'); return false; }
            const eds = edgesRef.current;
            if (eds.some(e => (e.source === from && e.target === to) || (e.source === to && e.target === from))) {
                showHint('Essas duas classes já têm uma relação. Clique no rótulo dela para trocar o tipo.');
                return false;
            }
            const byId = new Map(nodesRef.current.map(n => [n.id, n]));
            const src = byId.get(from), tgt = byId.get(to);
            if (!src || !tgt) return false;
            const problem = relationProblem(type, src, tgt);
            if (problem) { showHint(problem); return false; }
            if (type === 'inheritance') {
                const inh = eds.filter(e => (e.data as RelationEdgeData | undefined)?.relationType === 'inheritance');
                if (inh.some(e => e.source === from)) { showHint('Uma classe só pode ter uma superclasse. Troque a atual em "Estende".'); return false; }
                let cur: string | undefined = to;
                const seen = new Set<string>();
                while (cur && !seen.has(cur)) {
                    if (cur === from) { showHint('Herança circular: a superclasse não pode herdar da própria subclasse.'); return false; }
                    seen.add(cur);
                    cur = inh.find(e => e.source === cur)?.target;
                }
            }
            // pontas da linha no lado em que a outra classe está, para o desenho sair limpo
            const a = getAbsolutePosition(src, byId), b = getAbsolutePosition(tgt, byId);
            const dx = b.x - a.x, dy = b.y - a.y;
            const [sourceHandle, targetHandle] = Math.abs(dy) > Math.abs(dx)
                ? (dy < 0 ? ['t', 'b'] : ['b', 't'])
                : (dx < 0 ? ['l', 'r'] : ['r', 'l']);
            setEdges(list => [...list, {
                id: `r${Date.now()}`,
                type: 'relationEdge',
                source: from,
                target: to,
                sourceHandle,
                targetHandle,
                data: { relationType: type } as RelationEdgeData,
            }]);
            return true;
        },
    }), [setNodes, setEdges, removeNodesCascade, nextChildY, showHint]);

    const nodesWithActions = useMemo(() => {
        const classNodes = nodes.filter(n => n.type === 'classNode');
        const nameOf = (id: string) => String(classNodes.find(c => c.id === id)?.data.name || '');
        // Nomes das classes: oferecidos como tipo nas listas de atributo/retorno
        const classNames = classNodes.map(n => String(n.data.name || '')).filter(Boolean);
        const oop = buildOopModel(
            classNodes.map(n => ({
                id: n.id,
                name: String(n.data.name || ''),
                type: (n.data.classType as ClassKind) || 'concrete',
                attributes: (n.data.attributes as string[]) || [],
                methods: (n.data.methods as string[]) || [],
                instances: n.data.instances as OopClass['instances'],
            })),
            edges.map(e => ({ type: (e.data as RelationEdgeData | undefined)?.relationType, from: e.source, to: e.target })),
        );
        // Alvos para criar relação pela lista (com o pacote, para achar a classe certa)
        const pkgName = (pid?: string) => String(nodes.find(k => k.id === pid)?.data.name || '');
        const allTargets = classNodes.map(c => ({ id: c.id, name: String(c.data.name || '(sem nome)'), pkg: pkgName(c.parentId), type: (c.data.classType as ClassKind) || 'concrete' }));
        // Notação de conjuntos dos contêineres: M = {pacotes}, P = {classes}
        const childNames = (id: string) => nodes.filter(k => k.parentId === id).map(k => setName(String(k.data.name || '')));
        return nodes.map(n => {
            if (n.type === 'moduleNode') return { ...n, data: { ...n.data, actions, showSets, formula: `M = ${setOf(childNames(n.id))}` } };
            if (n.type === 'packageNode') return { ...n, data: { ...n.data, actions, showSets, formula: `P = ${setOf(childNames(n.id))}` } };
            if (n.type !== 'classNode') return { ...n, data: { ...n.data, actions } };
            const analysis = oop.analyze(n.id);
            const isInterface = n.data.classType === 'interface';
            const option = (c: Node) => ({ id: c.id, name: String(c.data.name || '(sem nome)') });
            return {
                ...n,
                data: {
                    ...n.data,
                    actions,
                    showSets,
                    analysis,
                    ancestors: analysis.ancestorIds.map(nameOf),
                    classNames,
                    superclass: analysis.superId ? { id: analysis.superId, name: nameOf(analysis.superId) } : null,
                    // classe estende classe e interface estende interface; não oferece a si mesma nem as descendentes (evita ciclo)
                    superOptions: classNodes
                        .filter(c => c.id !== n.id && (c.data.classType === 'interface') === isInterface && !oop.ancestorsOf(c.id).includes(n.id))
                        .map(option),
                    interfaces: analysis.interfaceIds.map(i => ({ id: i, name: nameOf(i) })),
                    relationTargets: allTargets.filter(t => t.id !== n.id),
                    interfaceOptions: isInterface ? [] : classNodes
                        .filter(c => c.data.classType === 'interface' && !analysis.interfaceIds.includes(c.id))
                        .map(option),
                },
            };
        });
    }, [nodes, edges, actions, showSets]);
    const edgesWithActions = useMemo(() => {
        const nameOf = new Map(nodes.map(n => [n.id, String(n.data.name || '')]));
        return edges.map(e => ({ ...e, data: { ...e.data, actions, showSets, sourceName: nameOf.get(e.source), targetName: nameOf.get(e.target) } }));
    }, [edges, nodes, actions, showSets]);

    // Estrutura atual (só calculada quando o painel ou a visão de conjuntos precisa dela)
    const liveStructure = useMemo(
        () => (panelOpen || view === 'sets' ? flowToStructure(nodes, edges, latestStructureRef.current) : null),
        [panelOpen, view, nodes, edges]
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
            <FormalismToolbar
                view={view}
                onView={setView}
                panelOpen={panelOpen}
                onTogglePanel={() => setPanelOpen(v => !v)}
            />
            {view === 'sets' && liveStructure && <SetDiagram structure={liveStructure} panelOpen={panelOpen} />}
            {panelOpen && liveStructure && <FormalismPanel structure={liveStructure} onClose={() => setPanelOpen(false)} />}
            {hint && (
                <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 bg-orange-100 dark:bg-orange-900/60 text-orange-800 dark:text-orange-200 text-xs font-medium px-3 py-1.5 rounded-full shadow border border-orange-300 dark:border-orange-700">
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
                <Controls style={{ left: 72, bottom: 96 }} />
                <MiniMap
                    pannable
                    zoomable
                    nodeColor={minimapColor}
                    nodeStrokeColor={minimapColor}
                    nodeStrokeWidth={2}
                    nodeBorderRadius={3}
                />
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
