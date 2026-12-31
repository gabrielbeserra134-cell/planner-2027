import { usePlannerStore } from '@/store/usePlannerStore';

export function Toast() {
  const toast = usePlannerStore((s) => s.toast);
  const dismissToast = usePlannerStore((s) => s.dismissToast);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[86px] lg:bottom-6 left-1/2 -translate-x-1/2 z-[80] flex items-center gap-3 px-4 py-2.5 rounded-full text-[13px] font-medium shadow-2xl max-w-[calc(100vw-2rem)]"
      style={{
        background: 'var(--modal-bg)',
        color: 'var(--text-main)',
        border: '1px solid var(--glass-border)',
      }}
    >
      <span className="truncate">{toast.message}</span>
      {toast.onUndo ? (
        <button
          type="button"
          onClick={() => {
            const fn = toast.onUndo;
            dismissToast();
            fn?.();
          }}
          className="text-xs font-bold underline underline-offset-2 cursor-pointer flex-shrink-0"
          style={{ color: 'var(--accent)' }}
        >
          {toast.undoLabel ?? 'Desfazer'}
        </button>
      ) : null}
    </div>
  );
}
