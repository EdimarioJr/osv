import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Modal from '../components/Modal';
import SetTheoryView from '../components/SetTheoryView';
import SetModeEditor from '../components/SetModeEditor';
import TutorPanel from '../components/TutorPanel';
import TutorBot from '../components/TutorBot';
import { getPreferences, setBotTips } from '../api/preferences';
import ErrorBoundary from '../components/ErrorBoundary';
import ModelCanvas from '../components/canvas/ModelCanvas';
import type { ProjectModel, ProjectStructure } from '../components/canvas/types';
import { useParams } from 'react-router-dom';
import { createProject, updateProject, getProject, addProjectMember } from '../api/project';
import Button from '../components/Button';
import { LayoutGrid, Sigma } from 'lucide-react';

type UserRole = 'OWNER' | 'MEMBER';

// --- Componente Principal --//
const OOSetModelingTool = () => {
    const { id } = useParams();

    const [project, setProject] = useState<ProjectModel>({
        title: '',
        description: '',
        status: 'EM_ANDAMENTO',
        structure: {
            name: '',
            modules: [],
            relations: [],
        },
        members: [],
    });
    const [userRole, setUserRole] = useState<UserRole | undefined>(undefined);
    const [projectId, setProjectId] = useState<string | null>(null);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [loading, setLoading] = useState(false);
    const [initialLoading, setInitialLoading] = useState(!!id);
    const [error, setError] = useState('');
    const [showToast, setShowToast] = useState(false);
    const [showAddCollaborator, setShowAddCollaborator] = useState(false);
    const [collabEmail, setCollabEmail] = useState('');
    const [collabError, setCollabError] = useState('');
    const [collabSuccess, setCollabSuccess] = useState('');
    const [collabLoading, setCollabLoading] = useState(false);
    const [exportingPdf, setExportingPdf] = useState(false);
    const [showTutorPanel, setShowTutorPanel] = useState(false);
    const [botTips, setBotTipsState] = useState(true);
    useEffect(() => {
        getPreferences().then(p => setBotTipsState(p.botTips)).catch(() => { /* sem preferência salva: mantém ligado */ });
    }, []);
    const toggleBotTips = (enabled: boolean) => {
        setBotTipsState(enabled);   // otimista; volta se não salvar
        setBotTips(enabled).catch(() => setBotTipsState(!enabled));
    };
    const [viewMode, setViewMode] = useState<'canvas' | 'sets'>('canvas');

    // Carregar dados do projeto se estiver em modo edição
    useEffect(() => {
        if (id) {
            setInitialLoading(true);
            getProject(id)
                .then((data) => {
                    setProjectId(data.id);
                    setTitle(data.title || '');
                    setDescription(data.description || '');
                    setUserRole(data.role as UserRole || undefined);
                    setProject({
                        id: data.id,
                        title: data.title || '',
                        description: data.description || '',
                        createdAt: data.createdAt,
                        updatedAt: data.updatedAt,
                        status: data.status,
                        structure: data.structure || {
                            name: '',
                            modules: [],
                            relations: [],
                            objects: 0
                        },
                        role: data.role,
                        members: data.members || [],
                    });
                })
                .catch(() => setError('Erro ao carregar projeto'))
                .finally(() => setInitialLoading(false));
        }
    }, [id]);

    // Função para salvar ou atualizar projeto
    const handleSaveProject = async () => {
        setLoading(true);
        setError('');
        try {
            if (!title.trim() || !description.trim()) {
                setError('Preencha título e descrição.');
                setLoading(false);
                return;
            }
            const structure: ProjectStructure = {
                name: project.structure.name,
                modules: project.structure.modules,
                relations: project.structure.relations,
                objects: project.structure.objects ?? 0
            };
            if (!projectId) {
                // Criação
                const res = await createProject({ title, description, status: 'EM_ANDAMENTO', structure });
                setProjectId(res.id);
                setShowToast(true);
                setTimeout(() => setShowToast(false), 2500);
            } else {
                // Atualização
                const res = await updateProject({ id: projectId, title, description, status: project.status, structure });
                setProject(prev => ({ ...prev, updatedAt: res.updatedAt }));
                setShowToast(true);
                setTimeout(() => setShowToast(false), 2500);
            }
        } catch {
            setError('Erro ao salvar projeto.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="h-screen bg-neutral-50 dark:bg-neutral-900 flex flex-col font-sans antialiased overflow-hidden">
            {/* Barra superior */}
            <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-b border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800">
                <div className="flex flex-col min-w-[180px]">
                    <input
                        className="text-lg font-bold text-neutral-900 dark:text-neutral-100 bg-transparent outline-none border-b border-transparent focus:border-blue-400 px-0.5"
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        placeholder="Título do projeto"
                    />
                    <input
                        className="text-xs text-neutral-500 dark:text-neutral-400 bg-transparent outline-none border-b border-transparent focus:border-blue-400 px-0.5"
                        value={description}
                        onChange={e => setDescription(e.target.value)}
                        placeholder="Descrição do projeto"
                    />
                </div>

                <div className="flex items-center bg-neutral-100 dark:bg-neutral-900 rounded-lg p-1 ml-2">
                    <button
                        onClick={() => setViewMode('canvas')}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${viewMode === 'canvas' ? 'bg-white dark:bg-neutral-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'}`}
                    >
                        <LayoutGrid size={14} /> Canvas
                    </button>
                    <button
                        onClick={() => setViewMode('sets')}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition ${viewMode === 'sets' ? 'bg-white dark:bg-neutral-700 text-blue-600 dark:text-blue-400 shadow-sm' : 'text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'}`}
                    >
                        <Sigma size={14} /> Notação de Conjuntos
                    </button>
                </div>

                <div className="flex items-center gap-2 ml-auto flex-wrap">
                    <Button
                        className="px-4 py-1.5 border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-700 transition font-medium text-xs w-auto"
                        onClick={handleSaveProject}
                        disabled={loading}
                    >
                        Salvar Projeto
                    </Button>
                    {userRole !== 'MEMBER' && (
                        <Button
                            className="px-4 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition font-medium text-xs w-auto"
                            onClick={() => setShowAddCollaborator(true)}
                            type="button"
                        >
                            Adicionar colaborador
                        </Button>
                    )}
                    <Button
                        className="px-4 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium text-xs disabled:opacity-50 disabled:cursor-not-allowed w-auto"
                        onClick={async () => {
                            if (!projectId || exportingPdf) return;
                            setExportingPdf(true);
                            try {
                                const { exportProjectPdf } = await import('../api/project');
                                const pdfBlob = await exportProjectPdf(projectId);
                                const url = window.URL.createObjectURL(new Blob([pdfBlob], { type: 'application/pdf' }));
                                const link = document.createElement('a');
                                link.href = url;
                                link.setAttribute('download', `project-${projectId}.pdf`);
                                document.body.appendChild(link);
                                link.click();
                                link.parentNode?.removeChild(link);
                                window.URL.revokeObjectURL(url);
                            } catch (err) {
                                alert('Erro ao exportar PDF');
                                console.log(err)
                            } finally {
                                setExportingPdf(false);
                            }
                        }}
                        disabled={exportingPdf}
                    >
                        {exportingPdf ? 'Exportando...' : 'Exportar'}
                    </Button>
                </div>
            </div>

            {error && <div className="text-red-600 text-sm px-5 pt-2">{error}</div>}
            {showToast && createPortal(
                <div className="fixed top-6 right-6 z-50 bg-green-200 text-green-800 px-6 py-3 rounded-lg shadow-lg animate-fade-in-out font-semibold text-base border border-green-300">
                    Projeto salvo com sucesso!
                </div>,
                document.body
            )}

            {/* Área principal */}
            <div className="flex-1 relative overflow-hidden">
                {initialLoading ? (
                    <div className="w-full h-full flex items-center justify-center text-neutral-500 dark:text-neutral-400 text-sm">
                        Carregando projeto...
                    </div>
                ) : viewMode === 'canvas' ? (
                    <ErrorBoundary label="O canvas teve um problema.">
                        <ModelCanvas
                            key={projectId ?? 'new'}
                            structure={project.structure}
                            onChange={(structure) => setProject(prev => ({ ...prev, structure }))}
                        />
                    </ErrorBoundary>
                ) : (
                    // Modo antigo: árvore para criar/editar/remover à esquerda e a notação de conjuntos à direita.
                    // Edita a mesma estrutura; ao voltar para o Canvas ele é montado de novo com as mudanças.
                    <div className="h-full flex">
                        <SetModeEditor project={project} onUpdate={setProject} />
                        <div className="flex-1 overflow-y-auto p-8 lg:p-12">
                            <div className="max-w-6xl mx-auto">
                                <SetTheoryView project={project} onUpdate={setProject} />
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {showAddCollaborator && userRole !== 'MEMBER' && (
                <Modal onClose={() => {
                    setShowAddCollaborator(false);
                    setCollabEmail('');
                    setCollabError('');
                    setCollabSuccess('');
                }}>
                    <div className="w-full max-w-xs mx-auto p-0 flex flex-col items-center justify-center text-center">
                        {collabSuccess ? (
                            <div className="flex flex-col items-center justify-center gap-2 py-6">
                                <div className="rounded-full bg-emerald-100 p-2 flex items-center justify-center mb-1">
                                    <svg className="w-8 h-8 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                                </div>
                                <h3 className="text-lg font-semibold mb-1">Colaborador adicionado!</h3>
                                <p className="text-sm text-neutral-600 dark:text-neutral-300 mb-2">O usuário foi adicionado ao projeto com sucesso.</p>
                                <Button
                                    variant="primary"
                                    className="px-4 py-1.5 text-xs w-full"
                                    onClick={() => {
                                        setShowAddCollaborator(false);
                                        setCollabEmail('');
                                        setCollabError('');
                                        setCollabSuccess('');
                                    }}
                                >
                                    Fechar
                                </Button>
                            </div>
                        ) : (
                            <form className="flex flex-col items-center justify-center w-full gap-0 py-6" onSubmit={e => { e.preventDefault(); }}>
                                <h3 className="text-lg font-semibold mb-3 w-full">Adicionar colaborador</h3>
                                <label className="block text-sm font-medium mb-1 w-full text-left">E-mail do colaborador</label>
                                <input
                                    type="email"
                                    className="w-full px-3 py-2 rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100 mb-1"
                                    placeholder="email@exemplo.com"
                                    value={collabEmail}
                                    onChange={e => setCollabEmail(e.target.value)}
                                    disabled={collabLoading}
                                    autoFocus
                                />
                                {collabError && <div className="text-red-600 text-xs mb-1 w-full text-left">{collabError}</div>}
                                <div className="flex flex-row gap-2 mt-3 w-full">
                                    <Button
                                        variant="primary"
                                        className="flex-1 px-3 py-1.5 text-xs"
                                        disabled={collabLoading || !collabEmail}
                                        onClick={async () => {
                                            setCollabError('');
                                            setCollabSuccess('');
                                            setCollabLoading(true);
                                            try {
                                                if (!projectId) {
                                                    setCollabError('Salve o projeto antes de adicionar colaboradores.');
                                                    setCollabLoading(false);
                                                    return;
                                                }
                                                await addProjectMember(projectId, collabEmail);
                                                setCollabSuccess('Colaborador adicionado com sucesso!');
                                                setCollabEmail('');
                                            } catch (err: unknown) {
                                                if (
                                                    typeof err === 'object' &&
                                                    err !== null &&
                                                    'response' in err &&
                                                    typeof (err as { response?: unknown }).response === 'object' &&
                                                    (err as { response?: { data?: unknown } }).response !== null &&
                                                    'data' in (err as { response: { data?: unknown } }).response &&
                                                    typeof ((err as { response: { data?: unknown } }).response as { data?: unknown }).data === 'object' &&
                                                    ((err as { response: { data?: { error?: string } } }).response.data as { error?: string })?.error
                                                ) {
                                                    setCollabError(((err as { response: { data: { error?: string } } }).response.data.error) || 'Erro ao adicionar colaborador.');
                                                } else {
                                                    setCollabError('Erro ao adicionar colaborador.');
                                                }
                                            } finally {
                                                setCollabLoading(false);
                                            }
                                        }}
                                    >
                                        {collabLoading ? 'Adicionando...' : 'Adicionar'}
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        className="flex-1 px-3 py-1.5 text-xs"
                                        onClick={() => {
                                            setShowAddCollaborator(false);
                                            setCollabEmail('');
                                            setCollabError('');
                                            setCollabSuccess('');
                                        }}
                                        disabled={collabLoading}
                                    >
                                        Cancelar
                                    </Button>
                                </div>
                            </form>
                        )}
                    </div>
                </Modal>
            )}

            <TutorBot
                structure={project.structure}
                panelOpen={showTutorPanel}
                canAsk={!!projectId}
                tipsEnabled={botTips}
                onToggleTips={toggleBotTips}
                onOpen={() => setShowTutorPanel(true)}
            />

            {showTutorPanel && (
                <TutorPanel
                    projectId={projectId}
                    initialTab="chat"
                    onClose={() => setShowTutorPanel(false)}
                    getStructure={() => ({
                        name: project.structure.name,
                        modules: project.structure.modules,
                        relations: project.structure.relations,
                        objects: project.structure.objects ?? 0,
                    })}
                />
            )}
        </div>
    );
};

export default OOSetModelingTool;
