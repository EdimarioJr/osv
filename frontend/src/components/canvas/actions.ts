import type { ClassKind, ObjectModel, RelationKind } from './types';

export interface CanvasActions {
    renameNode: (id: string, name: string) => void;
    deleteNode: (id: string) => void;
    addPackage: (moduleId: string) => void;
    addClass: (packageId: string) => void;
    /** Escolhe (ou remove, com null) a superclasse: cria/troca/apaga a relação de herança. */
    setSuperclass: (id: string, superId: string | null) => void;
    /** Cria uma classe filha, já ligada por herança a esta. */
    addSubclass: (id: string) => void;
    setClassType: (id: string, type: ClassKind) => void;
    setAttributes: (id: string, attributes: string[]) => void;
    setMethods: (id: string, methods: string[]) => void;
    /** Objetos criados desta classe (nível dinâmico), cada um com nome e valores dos atributos. */
    setInstances: (id: string, instances: ObjectModel[]) => void;
    /** Liga a classe a uma interface que ela implementa (relação de realização). */
    addInterface: (id: string, interfaceId: string) => void;
    removeInterface: (id: string, interfaceId: string) => void;
    /** Devolve false se a mudança foi recusada (herança circular, duas superclasses). */
    setRelationType: (id: string, type: RelationKind) => boolean;
    deleteRelation: (id: string) => void;
    /** Cria uma relação já com tipo, sem arrastar (from = origem). Devolve false se foi recusada. */
    connect: (from: string, to: string, type: RelationKind) => boolean;
}
