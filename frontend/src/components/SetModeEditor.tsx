// Painel de edição do modo "Notação de Conjuntos", como era antes do canvas visual:
// árvore de módulos > pacotes > classes com adicionar, editar e remover, e o botão de Relações.
// Lógica trazida da versão antiga do ProjectCreate (commit b5ea8b7). Edita a mesma estrutura do canvas.
import React, { useState } from 'react';
import Modal from './Modal';
import ElementModalForm from './ElementModalForm';
import RelationModal from './RelationModal';
import EntityConfirmModal from './EntityConfirmModal';
import {
    Plus,
    Trash2,
    ChevronDown,
    ChevronRight,
    Search,
    Pencil,
    Package as PackageIcon,
    Folder as FolderIcon,
    Box as BoxIcon,
    Triangle,
    Diamond,
} from 'lucide-react';
import type { ProjectModel } from './canvas/types';

interface SetModeEditorProps {
    project: ProjectModel;
    onUpdate: (project: ProjectModel) => void;
}

// Os modais antigos têm os próprios tipos (iguais na forma); a conversão fica só aqui.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type LegacyProject = any;

const SetModeEditor: React.FC<SetModeEditorProps> = ({ project, onUpdate }) => {
    const [entityModal, setEntityModal] = useState<{
        open: boolean;
        type: 'module' | 'package' | 'class';
        entityId: string | null;
        entityName: string;
    }>({ open: false, type: 'module', entityId: null, entityName: '' });
    const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
    const [expandedPackages, setExpandedPackages] = useState<Record<string, boolean>>({});
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [showRelationModal, setShowRelationModal] = useState(false);
    const [modalMode, setModalMode] = useState<{
        type: 'module' | 'package' | 'class';
        parentId: string | null;
        parentName: string;
        editMode: boolean;
        editId: string | null;
    }>({ type: 'module', parentId: null, parentName: '', editMode: false, editId: null });

    const modules = project.structure.modules ?? [];

    const handleEntityDelete = (type: 'module' | 'package' | 'class', entityId: string, entityName: string) => {
        setEntityModal({ open: true, type, entityId, entityName });
    };
    const closeEntityModal = () => setEntityModal({ open: false, type: 'module', entityId: null, entityName: '' });

    const confirmEntityDelete = () => {
        if (!entityModal.entityId) return;
        const { type, entityId } = entityModal;
        const newProject = structuredClone(project) as ProjectModel;
        newProject.structure.relations = newProject.structure.relations ?? [];
        if (type === 'module') {
            newProject.structure.modules = newProject.structure.modules.filter(m => m.id !== entityId);
            const removedModule = modules.find(m => m.id === entityId);
            const removedClassIds = removedModule ? (removedModule.packages ?? []).flatMap(pkg => (pkg.classes ?? []).map(c => c.id)) : [];
            newProject.structure.relations = newProject.structure.relations.filter(r => !removedClassIds.includes(r.from) && !removedClassIds.includes(r.to));
        } else if (type === 'package') {
            newProject.structure.modules.forEach(mod => {
                mod.packages = (mod.packages ?? []).filter(p => p.id !== entityId);
            });
            const removedPackage = modules.flatMap(mod => mod.packages ?? []).find(p => p.id === entityId);
            const removedClassIds = removedPackage ? (removedPackage.classes ?? []).map(c => c.id) : [];
            newProject.structure.relations = newProject.structure.relations.filter(r => !removedClassIds.includes(r.from) && !removedClassIds.includes(r.to));
        } else if (type === 'class') {
            newProject.structure.modules.forEach(mod => {
                (mod.packages ?? []).forEach(pkg => {
                    pkg.classes = (pkg.classes ?? []).filter(c => c.id !== entityId);
                });
            });
            newProject.structure.relations = newProject.structure.relations.filter(r => r.from !== entityId && r.to !== entityId);
        }
        onUpdate(newProject);
        closeEntityModal();
    };

    const allClasses = modules.flatMap(mod =>
        (mod.packages ?? []).flatMap(pkg =>
            (pkg.classes ?? []).map(cls => ({
                id: cls.id,
                label: `${mod.name}/${pkg.name}/${cls.name}`,
                name: cls.name,
            }))
        )
    );

    const toggleModule = (moduleId: string) => setExpandedModules(prev => ({ ...prev, [moduleId]: !prev[moduleId] }));
    const togglePackage = (packageId: string) => setExpandedPackages(prev => ({ ...prev, [packageId]: !prev[packageId] }));
    const openModal = (type: 'module' | 'package' | 'class', parentId: string | null = null, parentName: string = '', editMode = false, editId: string | null = null) => {
        setModalMode({ type, parentId, parentName, editMode, editId });
        setShowModal(true);
    };
    const closeModal = () => setShowModal(false);

    const filteredModules = modules.filter(mod => {
        if (!searchTerm.trim()) return true;
        const low = searchTerm.toLowerCase();
        if (mod.name.toLowerCase().includes(low)) return true;
        return (mod.packages ?? []).some(pkg => {
            if (pkg.name.toLowerCase().includes(low)) return true;
            return (pkg.classes ?? []).some(c => c.name.toLowerCase().includes(low));
        });
    });

    const getIconForTree = (type: 'module' | 'package' | 'class', classType?: 'concrete' | 'abstract' | 'interface') => {
        if (type === 'module') return <PackageIcon size={16} className="text-blue-600 dark:text-blue-400" />;
        if (type === 'package') return <FolderIcon size={16} className="text-purple-600 dark:text-purple-400" />;
        if (classType === 'abstract') return <Triangle size={14} className="text-orange-600 dark:text-orange-400" />;
        if (classType === 'interface') return <Diamond size={14} className="text-cyan-600 dark:text-cyan-400" />;
        return <BoxIcon size={14} className="text-emerald-600 dark:text-emerald-400" />;
    };

    const renderTree = () => (
        <div className="space-y-2 text-sm">
            {filteredModules.map(mod => (
                <div key={mod.id} className="space-y-1">
                    <div className="group flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-700/50 rounded-lg transition p-2">
                        <div onClick={() => toggleModule(mod.id)} className="flex-1 flex items-center gap-2 cursor-pointer">
                            {expandedModules[mod.id] ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                            {getIconForTree('module')}
                            <span className="text-base font-semibold text-neutral-900 dark:text-neutral-100">{mod.name}</span>
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition pr-2">
                            <button onClick={() => openModal('package', mod.id, mod.name)} className="p-1.5 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/20 rounded-full transition text-xs font-medium" title="Adicionar Pacote"><Plus size={16} /></button>
                            <button onClick={() => openModal('module', null, '', true, mod.id)} className="p-1.5 text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-700/20 rounded-full transition text-xs font-medium" title="Editar Módulo"><Pencil size={16} /></button>
                            <button onClick={() => handleEntityDelete('module', mod.id, mod.name)} className="p-1.5 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/10 rounded-full transition" title="Remover Módulo"><Trash2 size={16} /></button>
                        </div>
                    </div>
                    {expandedModules[mod.id] && (
                        <div className="ml-5 border-l border-neutral-200 dark:border-neutral-700 pl-3 space-y-1">
                            {(mod.packages ?? []).map(pkg => (
                                <div key={pkg.id} className="space-y-1">
                                    <div className="group flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-700/50 rounded-lg transition p-2">
                                        <div onClick={() => togglePackage(pkg.id)} className="flex-1 flex items-center gap-2 cursor-pointer">
                                            {expandedPackages[pkg.id] ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                                            {getIconForTree('package')}
                                            <span className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{pkg.name}</span>
                                        </div>
                                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition pr-2">
                                            <button onClick={() => openModal('class', pkg.id, `${mod.name}/${pkg.name}`)} className="p-1.5 text-purple-600 hover:bg-purple-100 dark:hover:bg-purple-900/20 rounded-full transition text-xs font-medium" title="Adicionar Classe"><Plus size={16} /></button>
                                            <button onClick={() => openModal('package', mod.id, mod.name, true, pkg.id)} className="p-1.5 text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-700/20 rounded-full transition text-xs font-medium" title="Editar Pacote"><Pencil size={16} /></button>
                                            <button onClick={() => handleEntityDelete('package', pkg.id, pkg.name)} className="p-1.5 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/10 rounded-full transition" title="Remover Pacote"><Trash2 size={16} /></button>
                                        </div>
                                    </div>
                                    {expandedPackages[pkg.id] && (
                                        <div className="ml-5 border-l border-neutral-200 dark:border-neutral-700 pl-3 space-y-1">
                                            {(pkg.classes ?? []).map(cls => (
                                                <div key={cls.id} className="group flex items-center justify-between hover:bg-neutral-50 dark:hover:bg-neutral-700/50 rounded-lg transition p-2">
                                                    <div className="flex-1 flex items-center gap-2">
                                                        {getIconForTree('class', cls.type)}
                                                        <span className="text-sm text-neutral-700 dark:text-neutral-200 font-mono">{cls.name}</span>
                                                        <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium ml-2">({(cls.type || 'concrete').substring(0, 3)})</span>
                                                    </div>
                                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition pr-2">
                                                        <button onClick={() => openModal('class', pkg.id, `${mod.name}/${pkg.name}`, true, cls.id)} className="p-1.5 text-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-700/20 rounded-full transition text-xs font-medium" title="Editar Classe"><Pencil size={16} /></button>
                                                        <button onClick={() => handleEntityDelete('class', cls.id, cls.name)} className="p-1.5 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/10 rounded-full transition" title="Remover Classe"><Trash2 size={16} /></button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            ))}
        </div>
    );

    return (
        <aside className="w-full lg:w-96 shrink-0 bg-white dark:bg-neutral-800 border-r border-neutral-200 dark:border-neutral-700 flex flex-col">
            <div className="p-4 border-b border-neutral-200 dark:border-neutral-700 space-y-3">
                <div className="relative">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" />
                    <input
                        type="text"
                        placeholder="Buscar Módulos, Pacotes ou Classes..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100 focus:ring-2 focus:ring-blue-200 transition"
                    />
                </div>
                <div className="flex gap-2">
                    <button onClick={() => openModal('module')} className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium text-sm">
                        <Plus size={16} />
                        Novo Módulo
                    </button>
                    <button onClick={() => setShowRelationModal(true)} className="flex-1 flex items-center justify-center gap-2 px-3 py-2 border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 transition font-medium text-sm">
                        Relações
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 text-sm">
                {filteredModules.length > 0 ? renderTree() : (
                    <div className="text-center py-10 text-neutral-500 dark:text-neutral-400">
                        <p>Nenhum elemento encontrado.</p>
                    </div>
                )}
            </div>

            {showModal && (
                <Modal onClose={closeModal}>
                    <ElementModalForm
                        initialProject={project as LegacyProject}
                        modalMode={modalMode}
                        onClose={closeModal}
                        onUpdate={(p: LegacyProject) => onUpdate(p as ProjectModel)}
                    />
                </Modal>
            )}
            {showRelationModal && (
                <RelationModal
                    project={project as LegacyProject}
                    allClasses={allClasses}
                    onClose={() => setShowRelationModal(false)}
                    onUpdate={(newProject: LegacyProject) => {
                        if (newProject && typeof newProject === 'object' && 'structure' in newProject) {
                            onUpdate({ ...project, structure: newProject.structure });
                        }
                    }}
                />
            )}
            {entityModal.open && (
                <EntityConfirmModal
                    open={entityModal.open}
                    onConfirm={confirmEntityDelete}
                    onCancel={closeEntityModal}
                    entityType={entityModal.type === 'module' ? 'Módulo' : entityModal.type === 'package' ? 'Pacote' : 'Classe'}
                    entityName={entityModal.entityName}
                />
            )}
        </aside>
    );
};

export default SetModeEditor;
