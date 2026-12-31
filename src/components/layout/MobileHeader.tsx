import { Sparkles } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import { formatLongDatePtBr } from '@/utils/date';

export function MobileHeader() {
  const selectedDateKey = usePlannerStore((s) => s.selectedDateKey);
  const setGeminiModalOpen = usePlannerStore((s) => s.setGeminiModalOpen);
  const dateLabel = formatLongDatePtBr(selectedDateKey);

  return (
    <GlassPanel
      as="header"
      className="lg:hidden flex items-center justify-between px-4 py-3 gap-2"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center font-extrabold text-xs flex-shrink-0"
          style={{
            background: 'var(--glass-strong)',
            border: '1px solid var(--glass-border)',
          }}
        >
          27
        </div>
        <div className="min-w-0">
          <div className="font-bold text-sm leading-tight truncate">Planner 2027</div>
          <div className="text-[11px] truncate capitalize" style={{ color: 'var(--text-subtle)' }}>
            {dateLabel}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setGeminiModalOpen(true)}
        className="py-1.5 px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 flex-shrink-0 cursor-pointer"
        style={{
          background: 'var(--glass-strong)',
          border: '1px solid var(--glass-border)',
          color: 'var(--text-main)',
        }}
      >
        <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
        Gemini
      </button>
    </GlassPanel>
  );
}
