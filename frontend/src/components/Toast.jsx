import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect } from 'react';

const VARIANTS = {
  success: {
    container: 'border-zinc-200 border-l-2 border-l-emerald-600 bg-white text-zinc-900',
    icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />,
  },
  error: {
    container: 'border-zinc-200 border-l-2 border-l-rose-600 bg-white text-zinc-900',
    icon: <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />,
  },
  info: {
    container: 'border-zinc-200 border-l-2 border-l-zinc-900 bg-white text-zinc-900',
    icon: <Info className="h-4 w-4 shrink-0 text-zinc-700" />,
  },
};

export default function Toast({ toast, onDismiss }) {
  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => {
      onDismiss();
    }, 5000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const style = VARIANTS[toast.type] || VARIANTS.info;

  return (
    <div className="fixed bottom-4 right-4 z-50 w-full max-w-sm px-4 sm:px-0 animate-fade-in">
      <div
        role="status"
        className={`flex items-start gap-2.5 rounded-md border px-3.5 py-3 shadow-sm ${style.container}`}
      >
        <div className="mt-0.5">{style.icon}</div>
        <div className="min-w-0 flex-1">
          {toast.title && <p className="text-xs font-semibold text-zinc-900">{toast.title}</p>}
          <p className="text-xs text-zinc-600">{toast.message}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-0.5 text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700"
          aria-label="Dismiss notification"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
