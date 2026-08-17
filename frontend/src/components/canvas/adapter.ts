import type { Node, Edge } from '@xyflow/react';
import type {
    ProjectStructure,
    ModuleModel,
    PackageModel,
    ClassModel,
    RelationModel,
    ClassKind,
    RelationKind,
} from './types';

export interface ModuleNodeData extends Record<string, unknown> {
    kind: 'module';
    name: string;
}
export interface PackageNodeData extends Record<string, unknown> {
    kind: 'package';
    name: string;
}
export interface ClassNodeData extends Record<string, unknown> {
    kind: 'class';
    name: string;
    classType: ClassKind;
    attributes: string[];
    methods: string[];
}
export interface RelationEdgeData extends Record<string, unknown> {
    /** Indefinido = relação recém-criada, aguardando o usuário escolher o tipo. */
    relationType?: RelationKind;
}

export const MODULE_SIZE = { width: 460, height: 320 };
export const PACKAGE_SIZE = { width: 380, height: 220 };
export const CLASS_WIDTH = 220;

const RELATION_LABELS: Record<RelationKind, string> = {
    inheritance: 'Herança',
    association: 'Associação',
    aggregation: 'Agregação',
};

export function structureToFlow(structure: ProjectStructure): { nodes: Node[]; edges: Edge[] } {
    const nodes: Node[] = [];
    const edges: Edge[] = [];

    (structure.modules || []).forEach((mod, mi) => {
        const modPosition = mod.position || { x: 60 + mi * (MODULE_SIZE.width + 80), y: 60 };
        const modSize = mod.size || MODULE_SIZE;
        nodes.push({
            id: mod.id,
            type: 'moduleNode',
            position: modPosition,
            width: modSize.width,
            height: modSize.height,
            data: { kind: 'module', name: mod.name } as ModuleNodeData,
        });

        (mod.packages || []).forEach((pkg, pi) => {
            const pkgPosition = pkg.position || { x: 24, y: 56 + pi * (PACKAGE_SIZE.height + 24) };
            const pkgSize = pkg.size || PACKAGE_SIZE;
            nodes.push({
                id: pkg.id,
                type: 'packageNode',
                position: pkgPosition,
                parentId: mod.id,
                extent: 'parent',
                width: pkgSize.width,
                height: pkgSize.height,
                data: { kind: 'package', name: pkg.name } as PackageNodeData,
            });

            (pkg.classes || []).forEach((cls, ci) => {
                const clsPosition = cls.position || { x: 20, y: 48 + ci * 190 };
                nodes.push({
                    id: cls.id,
                    type: 'classNode',
                    position: clsPosition,
                    parentId: pkg.id,
                    extent: 'parent',
                    width: CLASS_WIDTH,
                    data: {
                        kind: 'class',
                        name: cls.name,
                        classType: cls.type,
                        attributes: cls.attributes || [],
                        methods: cls.methods || [],
                    } as ClassNodeData,
                });
            });
        });
    });

    (structure.relations || []).forEach(rel => {
        edges.push({
            id: rel.id,
            type: 'relationEdge',
            source: rel.from,
            target: rel.to,
            data: { relationType: rel.type } as RelationEdgeData,
        });
    });

    return { nodes, edges };
}

export function flowToStructure(nodes: Node[], edges: Edge[], previous: ProjectStructure): ProjectStructure {
    const classesByPackage = new Map<string, ClassModel[]>();
    const packagesByModule = new Map<string, PackageModel[]>();
    const modules: ModuleModel[] = [];

    nodes.forEach(node => {
        if (node.type !== 'classNode') return;
        const data = node.data as ClassNodeData;
        const list = classesByPackage.get(node.parentId || '') || [];
        list.push({
            id: node.id,
            name: data.name,
            type: data.classType,
            attributes: data.attributes,
            methods: data.methods,
            position: node.position,
        });
        classesByPackage.set(node.parentId || '', list);
    });

    nodes.forEach(node => {
        if (node.type !== 'packageNode') return;
        const data = node.data as PackageNodeData;
        const list = packagesByModule.get(node.parentId || '') || [];
        list.push({
            id: node.id,
            name: data.name,
            classes: classesByPackage.get(node.id) || [],
            position: node.position,
            size: {
                width: Number(node.width ?? PACKAGE_SIZE.width),
                height: Number(node.height ?? PACKAGE_SIZE.height),
            },
        });
        packagesByModule.set(node.parentId || '', list);
    });

    nodes.forEach(node => {
        if (node.type !== 'moduleNode') return;
        const data = node.data as ModuleNodeData;
        modules.push({
            id: node.id,
            name: data.name,
            packages: packagesByModule.get(node.id) || [],
            position: node.position,
            size: {
                width: Number(node.width ?? MODULE_SIZE.width),
                height: Number(node.height ?? MODULE_SIZE.height),
            },
        });
    });

    const relations: RelationModel[] = edges.map(edge => {
        const data = edge.data as RelationEdgeData | undefined;
        const existing = previous.relations?.find(r => r.id === edge.id);
        const type = data?.relationType || existing?.type || 'association';
        return {
            id: edge.id,
            type,
            from: edge.source,
            to: edge.target,
            label: RELATION_LABELS[type],
        };
    });

    return {
        ...previous,
        modules,
        relations,
    };
}

/** Retorna a posição absoluta (em coordenadas do canvas) de um nó, somando as posições dos pais. */
export function getAbsolutePosition(node: Node, nodesById: Map<string, Node>): { x: number; y: number } {
    let x = node.position.x;
    let y = node.position.y;
    let parentId = node.parentId;
    while (parentId) {
        const parent = nodesById.get(parentId);
        if (!parent) break;
        x += parent.position.x;
        y += parent.position.y;
        parentId = parent.parentId;
    }
    return { x, y };
}
