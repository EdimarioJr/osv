import type { Node, Edge } from '@xyflow/react';
import type {
    ProjectStructure,
    ModuleModel,
    PackageModel,
    ClassModel,
    RelationModel,
    ClassKind,
    RelationKind,
    ObjectModel,
} from './types';
import { suggestObjectName } from './oop';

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
    /** Objetos criados desta classe. Indefinido = ainda não contou. */
    instances?: ObjectModel[];
}
export interface RelationEdgeData extends Record<string, unknown> {
    /** Indefinido = relação recém-criada, aguardando o usuário escolher o tipo. */
    relationType?: RelationKind;
}

// Tamanhos iniciais (menores que antes). Pacote e módulo crescem sozinhos para caber o conteúdo
// (ver fitContainers); estes valores são só o mínimo de um contêiner vazio.
export const MODULE_SIZE = { width: 324, height: 170 };
export const PACKAGE_SIZE = { width: 292, height: 110 };
export const CLASS_WIDTH = 320;
/** Folga entre o conteúdo e a borda do contêiner. */
export const CONTAINER_PAD = 20;
/** Alturas do cabeçalho do pacote e do módulo, onde começa o primeiro filho. */
export const PACKAGE_HEADER = 52;
export const MODULE_HEADER = 60;

/** Espaço mínimo entre irmãos empilhados (classes dentro do pacote, pacotes dentro do módulo). */
const SIBLING_GAP = 24;

/**
 * Mantém o contêiner dimensionado ao conteúdo:
 *  1. empurra para baixo as classes que passaram a se sobrepor (ex.: uma classe ganhou atributos e cresceu);
 *  2. faz cada pacote crescer para caber suas classes;
 *  3. empurra para baixo os pacotes que passaram a se sobrepor;
 *  4. faz cada módulo crescer para caber seus pacotes.
 * Só aumenta (nunca encolhe), para não desfazer um redimensionamento manual, e não mexe em quem está
 * sendo arrastado. Devolve a nova lista de nós, ou null se nada precisou mudar (evita laço de atualização).
 */
export function fitContainers(nodes: Node[]): Node[] | null {
    const dims = (n: Node) => ({
        w: Number(n.width ?? n.measured?.width ?? 0),
        h: Number(n.height ?? n.measured?.height ?? 0),
    });
    const children = new Map<string, Node[]>();
    nodes.forEach(n => {
        if (!n.parentId) return;
        const list = children.get(n.parentId) || [];
        list.push(n);
        children.set(n.parentId, list);
    });

    const sizes = new Map<string, { width: number; height: number }>();   // novos tamanhos
    const positions = new Map<string, { x: number; y: number }>();        // novas posições
    const sizeOf = (n: Node) => {
        const u = sizes.get(n.id);
        return u ? { w: u.width, h: u.height } : dims(n);
    };
    const posOf = (n: Node) => positions.get(n.id) ?? n.position;

    /** Empurra para baixo cada irmão que sobrepõe um irmão acima dele (só na mesma faixa horizontal). */
    const separate = (kids: Node[], minY: number) => {
        const placed: { x: number; y: number; w: number; h: number }[] = [];
        [...kids].sort((a, b) => posOf(a).y - posOf(b).y).forEach(k => {
            const { w, h } = sizeOf(k);
            const x = posOf(k).x;
            let y = posOf(k).y;
            if (!k.dragging) {
                // não deixa o filho invadir o cabeçalho do contêiner (onde fica o nome e a fórmula)
                y = Math.max(y, minY);
                let moved = true;
                while (moved) {
                    moved = false;
                    for (const p of placed) {
                        const overlapsX = x < p.x + p.w && x + w > p.x;
                        if (overlapsX && y < p.y + p.h + SIBLING_GAP && y + h > p.y) {
                            y = p.y + p.h + SIBLING_GAP;
                            moved = true;
                        }
                    }
                }
                if (y !== posOf(k).y) positions.set(k.id, { x, y });
                placed.push({ x, y, w, h });
            }
        });
    };

    const grow = (container: Node, kids: Node[], min: { width: number; height: number }) => {
        let needW = min.width;
        let needH = min.height;
        kids.forEach(k => {
            const { w, h } = sizeOf(k);
            const pos = posOf(k);
            needW = Math.max(needW, pos.x + w + CONTAINER_PAD);
            needH = Math.max(needH, pos.y + h + CONTAINER_PAD);
        });
        const cur = dims(container);
        if (needW > cur.w + 0.5 || needH > cur.h + 0.5) {
            sizes.set(container.id, { width: Math.max(cur.w, needW), height: Math.max(cur.h, needH) });
        }
    };

    const kidsOf = (id: string, type: string) => (children.get(id) || []).filter(k => k.type === type);
    const packages = nodes.filter(n => n.type === 'packageNode');
    const modules = nodes.filter(n => n.type === 'moduleNode');

    packages.forEach(pkg => {
        const classes = kidsOf(pkg.id, 'classNode');
        separate(classes, PACKAGE_HEADER - 4);
        grow(pkg, classes, PACKAGE_SIZE);
    });
    modules.forEach(mod => {
        const pkgs = kidsOf(mod.id, 'packageNode');
        separate(pkgs, MODULE_HEADER - 4);
        grow(mod, pkgs, MODULE_SIZE);
    });

    if (sizes.size === 0 && positions.size === 0) return null;
    return nodes.map(n => {
        const u = sizes.get(n.id);
        const p = positions.get(n.id);
        if (!u && !p) return n;
        return { ...n, ...(u ? { width: u.width, height: u.height } : {}), ...(p ? { position: p } : {}) };
    });
}

const RELATION_LABELS: Record<RelationKind, string> = {
    inheritance: 'Herança',
    realization: 'Implementa',
    association: 'Associação',
    aggregation: 'Agregação',
};

/** Objetos da classe; projetos antigos só guardavam a contagem, então cria objetos sem estado com nomes sugeridos. */
function instancesOf(cls: ClassModel): ObjectModel[] | undefined {
    if (Array.isArray(cls.instances)) return cls.instances;
    if (typeof cls.objects !== 'number') return undefined;
    const out: ObjectModel[] = [];
    for (let i = 0; i < cls.objects; i++) out.push({ id: `${cls.id}-o${i + 1}`, name: suggestObjectName(cls.name, out), values: {} });
    return out;
}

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
            const pkgPosition = pkg.position || { x: CONTAINER_PAD, y: MODULE_HEADER + pi * (PACKAGE_SIZE.height + CONTAINER_PAD) };
            const pkgSize = pkg.size || PACKAGE_SIZE;
            nodes.push({
                id: pkg.id,
                type: 'packageNode',
                position: pkgPosition,
                parentId: mod.id,
                width: pkgSize.width,
                height: pkgSize.height,
                data: { kind: 'package', name: pkg.name } as PackageNodeData,
            });

            (pkg.classes || []).forEach((cls, ci) => {
                const clsPosition = cls.position || { x: CONTAINER_PAD, y: PACKAGE_HEADER + ci * 150 };
                nodes.push({
                    id: cls.id,
                    type: 'classNode',
                    position: clsPosition,
                    parentId: pkg.id,
                    width: cls.size?.width ?? CLASS_WIDTH,
                    data: {
                        kind: 'class',
                        name: cls.name,
                        classType: cls.type,
                        attributes: cls.attributes || [],
                        methods: cls.methods || [],
                        instances: instancesOf(cls),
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
            size: { width: Number(node.width ?? CLASS_WIDTH) },
            ...(Array.isArray(data.instances) ? { instances: data.instances, objects: data.instances.length } : {}),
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

    // Contou objetos por classe? Então o total é a soma (C = {o1, ...} de cada classe); senão mantém o total antigo.
    const counted = modules.flatMap(m => m.packages.flatMap(p => p.classes)).filter(c => typeof c.objects === 'number');
    const objects = counted.length ? counted.reduce((a, c) => a + (c.objects ?? 0), 0) : previous.objects;

    return {
        ...previous,
        modules,
        relations,
        objects,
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
