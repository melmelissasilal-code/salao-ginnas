import { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: string;
  kind: ToastKind;
  text: string;
}

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  return (
    <div
      className="fixed top-3 left-3 right-3 z-50 flex flex-col gap-2 pointer-events-none max-w-lg mx-auto"
      aria-live="polite"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}) {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), 4000);
    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const styles =
    toast.kind === 'success'
      ? 'bg-[#1C191D] text-white border-[#D8B27A]'
      : toast.kind === 'error'
        ? 'bg-red-700 text-white border-red-400'
        : 'bg-white text-[#1C191D] border-[#D48394]';

  return (
    <div
      className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border shadow-lg text-sm font-medium ${styles}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {toast.kind === 'success' && <CheckCircle2 className="w-5 h-5 text-[#D8B27A] shrink-0" />}
        {toast.kind === 'error' && <AlertCircle className="w-5 h-5 text-red-200 shrink-0" />}
        {toast.kind === 'info' && <Info className="w-5 h-5 text-[#D48394] shrink-0" />}
        <span className="break-words">{toast.text}</span>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="p-1.5 rounded-lg opacity-80 hover:opacity-100 shrink-0 min-w-[36px] min-h-[36px] flex items-center justify-center"
        aria-label="Fechar aviso"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
