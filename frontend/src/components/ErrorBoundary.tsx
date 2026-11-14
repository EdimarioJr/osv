import { Component, type ReactNode } from 'react';

interface Props { children: ReactNode; label?: string }
interface State { error: Error | null }

/** Segura um erro de tela: em vez de derrubar o app inteiro, mostra um aviso e deixa tentar de novo. */
export default class ErrorBoundary extends Component<Props, State> {
    state: State = { error: null };

    static getDerivedStateFromError(error: Error): State {
        return { error };
    }

    componentDidCatch(error: Error) {
        console.error('Erro na tela:', error);
    }

    render() {
        if (!this.state.error) return this.props.children;
        return (
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
                <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">{this.props.label ?? 'Algo deu errado nesta tela.'}</p>
                <p className="max-w-md text-xs text-neutral-500 dark:text-neutral-400">
                    Seu trabalho salvo está seguro. Se você não salvou, tente de novo antes de recarregar a página.
                </p>
                <button
                    type="button"
                    onClick={() => this.setState({ error: null })}
                    className="cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
                >
                    Tentar de novo
                </button>
            </div>
        );
    }
}
