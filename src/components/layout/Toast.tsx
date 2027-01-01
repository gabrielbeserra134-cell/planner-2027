import { useEffect, useRef, useState } from 'react';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { ToastState } from '@/types/planner';

export function Toast() {
  const toast = usePlannerStore((s) => s.toast);
  const dismissToast = usePlannerStore((s) => s.dismissToast);

  const [displayToast, setDisplayToast] = useState<ToastState | null>(toast);
  const [exiting, setExiting] = useState(false);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    if (toast) {
      setDisplayToast(toast);
      setExiting(false);
    } else if (displayToast) {
      setExiting(true);
      exitTimerRef.current = setTimeout(() => {
        setDisplayToast(null);
        setExiting(false);
      }, 180);
    }
    return () => {
      if (exitTimerRef.current) clearTimeout(exitTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);

  if (!displayToast) return null;

  return (
    <div
      key={displayToast.id}
      role="status"
      aria-live="polite"
      className={`${
        exiting ? 'toast-pop-out' : 'toast-pop-in'
      } fixed bottom-[86px] lg:bottom-6 left-1/2 z-[80] flex items-center gap-3 px-4 py-2.5 rounded-full text-[13px] font-medium shadow-2xl max-w-[calc(100vw-2rem)]`}
      style={{
        background: 'var(--modal-bg)',
        color: 'var(--text-main)',
        border: '1px solid var(--glass-border)',
        boxShadow:
          '0 14px 36px rgba(0, 0, 0, 0.34), inset 0 1px 0 var(--glass-highlight)',
      }}
    >
      <span className="truncate">{displayToast.message}</span>
      {displayToast.onUndo ? (
        <button
          type="button"
          onClick={() => {
            const fn = displayToast.onUndo;
            dismissToast();
            fn?.();
          }}
          className="text-xs font-bold underline underline-offset-2 cursor-pointer flex-shrink-0"
          style={{ color: 'var(--accent)' }}
        >
          {displayToast.undoLabel ?? 'Desfazer'}
        </button>
      ) : null}
    </div>
  );
}
