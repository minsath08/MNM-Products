import { AlertTriangle, X } from 'lucide-react';
import { tr } from '../i18n';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = true,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E6DACA] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                danger ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 id="confirm-dialog-title" className="font-display text-lg font-bold text-[#2C1A10]">
                {title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#6D5443]">{message}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#6D5443] hover:bg-[#FAF6F0]"
            aria-label={tr('close')}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-[#E6DACA] bg-white px-5 py-2.5 text-sm font-semibold text-[#2C1A10] transition-colors hover:bg-[#FAF6F0]"
          >
            {cancelLabel || tr('cancel')}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-[44px] rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-colors ${
              danger ? 'bg-red-700 hover:bg-red-800' : 'bg-[#7C471E] hover:bg-[#633715]'
            }`}
          >
            {confirmLabel || tr('confirm')}
          </button>
        </div>
      </div>
    </div>
  );
}
