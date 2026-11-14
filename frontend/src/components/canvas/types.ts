export type ClassKind = 'concrete' | 'abstract' | 'interface';
export type RelationKind = 'inheritance' | 'association' | 'aggregation';

export interface XY {
    x: number;
    y: number;
}

export interface ClassModel {
    id: string;
    name: string;
    type: ClassKind;
    attributes: string[];
    methods: string[];
    /** Posição relativa ao pacote-pai no canvas. */
    position?: XY;
    /** Largura escolhida pelo estudante (a altura segue o conteúdo). */
    size?: { width: number };
}

export interface PackageModel {
    id: string;
    name: string;
    classes: ClassModel[];
    /** Posição relativa ao módulo-pai no canvas. */
    position?: XY;
    size?: { width: number; height: number };
}

export interface ModuleModel {
    id: string;
    name: string;
    packages: PackageModel[];
    /** Posição absoluta no canvas. */
    position?: XY;
    size?: { width: number; height: number };
}

export interface RelationModel {
    id: string;
    type: RelationKind;
    from: string;
    to: string;
    label: string;
}

export interface ProjectStructure {
    name: string;
    modules: ModuleModel[];
    relations: RelationModel[];
    objects?: number;
}

export interface Member {
    id: string;
    name?: string;
    email: string;
    role: 'OWNER' | 'MEMBER';
}

export interface ProjectModel {
    id?: string;
    title: string;
    description?: string;
    createdAt?: string;
    updatedAt?: string;
    structure: ProjectStructure;
    status: 'EM_ANDAMENTO' | 'CONCLUIDO';
    role?: 'OWNER' | 'MEMBER';
    members?: Member[];
}

export const RELATION_META: Record<RelationKind, { shortLabel: string; title: string; color: string; description: string }> = {
    inheritance: { shortLabel: 'H', title: 'Herança', color: '#2563eb', description: '"é um": a classe de origem é um tipo da classe de destino (seta com triângulo vazio)' },
    association: { shortLabel: 'A', title: 'Associação', color: '#059669', description: 'uma classe se conecta a outra, cada uma existe por conta própria (seta simples)' },
    aggregation: { shortLabel: 'G', title: 'Agregação', color: '#ea580c', description: '"tem um": a classe de destino é o todo e a de origem é uma parte dele (losango vazio)' },
};

export const CLASS_TYPE_META: Record<ClassKind, { label: string; color: string }> = {
    concrete: { label: 'Concreta', color: '#059669' },
    abstract: { label: 'Abstrata', color: '#ea580c' },
    interface: { label: 'Interface', color: '#2563eb' },
};
