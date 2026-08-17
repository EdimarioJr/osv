import type { ClassKind, RelationKind } from './types';

export interface CanvasActions {
    renameNode: (id: string, name: string) => void;
    deleteNode: (id: string) => void;
    addPackage: (moduleId: string) => void;
    addClass: (packageId: string) => void;
    setClassType: (id: string, type: ClassKind) => void;
    setAttributes: (id: string, attributes: string[]) => void;
    setMethods: (id: string, methods: string[]) => void;
    setRelationType: (id: string, type: RelationKind) => void;
    deleteRelation: (id: string) => void;
}
