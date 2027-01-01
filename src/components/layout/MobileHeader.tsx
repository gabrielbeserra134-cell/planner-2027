import { Mic, Sparkles } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { SyncStatus } from '@/types/planner';
import { formatLongDatePtBr } from '@/utils/date';
import { triggerFeedback } from '@/utils/feedback';

const SYNC_DOT_CLASS: Record<SyncStatus, string> = {
  ok: 'bg-emerald-400',
  syncing: 'bg-amber-400 animate-pulse',
  err: 'bg-rose-400',
  local: 'bg-sky-300',
};

export function MobileHeader() {
  const selectedDateKey = usePlannerStore((s) => s.selectedDateKey);
  const syncStatus = usePlannerStore((s) => s.syncStatus);
  const syncLabel = usePlannerStore((s) => s.syncLabel);
  const openGeminiModal = usePlannerStore((s) => s.openGeminiModal);
  const dateLabel = formatLongDatePtBr(selectedDateKey);

  return (
    <GlassPanel
      as="header"
      className="lg:hidden flex items-center justify-between px-3.5 py-2.5 gap-2"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-xs flex-shrink-0"
          style={{
            background:
              'linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 68%, var(--bg-grad-3)))',
            color: 'var(--accent-ink)',
            boxShadow:
              '0 6px 14px -4px color-mix(in srgb, var(--accent) 55%, transparent), inset 0 1px 0 rgba(255,255,255,0.35)',
          }}
        >
          27
        </div>
        <div className="min-w-0">
          <div className="font-bold text-sm leading-tight truncate">Planner 2027</div>
          <div
            className="text-[11px] flex items-center gap-1.5 min-w-0"
            style={{ color: 'var(--text-subtle)' }}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${SYNC_DOT_CLASS[syncStatus]}`}
              title={syncLabel}
              aria-label={syncLabel}
            />
            <span className="truncate capitalize">{dateLabel}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button
          type="button"
          onClick={() => {
            triggerFeedback('nav');
            openGeminiModal({ autoStartVoice: true });
          }}
          aria-label="Falar comando ao Gemini"
          title="Falar comando por voz"
          className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer active:scale-95 transition"
          style={{
            background: 'var(--glass-strong)',
            border: '1px solid var(--glass-border)',
            color: 'var(--accent)',
          }}
        >
          <Mic className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => {
            triggerFeedback('nav');
            openGeminiModal();
          }}
          className="py-1.5 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 flex-shrink-0 cursor-pointer active:scale-95 transition"
          style={{
            background: 'var(--glass-strong)',
            border: '1px solid var(--glass-border)',
            color: 'var(--text-main)',
          }}
        >
          <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          Gemini
        </button>
      </div>
    </GlassPanel>
  );
}
