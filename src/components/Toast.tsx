import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div className="no-print fixed right-4 bottom-20 left-4 z-50 flex justify-center sm:bottom-6 sm:left-auto">
      <div
        role="status"
        className={`flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 shadow-lg ${
          isError
            ? 'border-red-200 bg-red-50 text-red-900'
            : 'border-emerald-200 bg-emerald-50 text-emerald-950'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-5 w-5 shrink-0 text-red-700" />
        ) : (
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
        )}
        <p className="text-sm font-medium">{toast.text}</p>
        <button
          type="button"
          onClick={onDismiss}
          className="ml-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg opacity-70 hover:opacity-100"
          aria-label="Dismiss"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
