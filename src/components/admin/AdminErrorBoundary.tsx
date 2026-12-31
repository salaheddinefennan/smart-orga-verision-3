import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, X } from 'lucide-react';

interface AdminErrorBoundaryProps {
  children: ReactNode;
  title?: string;
  description?: string;
  onReset?: () => void;
  onClose?: () => void;
}

interface AdminErrorBoundaryState {
  hasError: boolean;
}

/**
 * Empêche toute erreur inattendue dans une modale ou un module d'administration
 * de provoquer un écran blanc sur tout le Dashboard.
 */
export class AdminErrorBoundary extends Component<
  AdminErrorBoundaryProps,
  AdminErrorBoundaryState
> {
  state: AdminErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AdminErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[SMART ORGA AdminErrorBoundary]', error, info.componentStack);
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.title ?? "Une erreur inattendue s'est produite";
    const description =
      this.props.description ??
      "Le module a été interrompu par sécurité afin d'éviter le blocage du Dashboard. Vos données déjà enregistrées sont intactes.";

    return (
      <div
        className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display font-bold text-base text-slate-900 leading-snug">
                {title}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                {description}
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            {this.props.onClose && (
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false });
                  this.props.onClose?.();
                }}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 active:bg-slate-50"
              >
                <X className="w-4 h-4" />
                <span>Fermer</span>
              </button>
            )}
            <button
              type="button"
              onClick={this.handleRetry}
              className="min-h-[42px] px-4 rounded-xl bg-[#2C6289] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 active:bg-[#234F6F]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Réessayer</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
