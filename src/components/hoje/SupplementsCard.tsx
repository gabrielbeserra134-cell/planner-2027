import { Check, Pill } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import type { DailyLog, SupplementItem } from '@/types/planner';
import { SUPPLEMENT_SHIFTS } from '@/utils/constants';
import { getTakenSupplementsCount } from '@/utils/selectors';

export interface SupplementsCardProps {
  supplements: SupplementItem[];
  log: DailyLog;
  dateKey: string;
  onToggleSupplement: (dateKey: string, supplementId: string) => void;
}

const SHIFT_LABEL_MAP = new Map(SUPPLEMENT_SHIFTS.map((s) => [s.id, s.label]));

function formatSupplementBadge(item: SupplementItem): string {
  const shiftLabel = item.shift ? SHIFT_LABEL_MAP.get(item.shift) : undefined;
  if (shiftLabel && item.time) return `${shiftLabel} · ${item.time}`;
  if (shiftLabel) return shiftLabel;
  if (item.time) return item.time;
  return 'Diário';
}

export function SupplementsCard({
  supplements,
  log,
  dateKey,
  onToggleSupplement,
}: SupplementsCardProps) {
  const takenMap = log.suplementos ?? {};
  const takenCount = getTakenSupplementsCount(log, supplements);
  const totalCount = supplements.length;

  return (
    <GlassPanel
      as="article"
      id="card-suplementos"
      className="p-5 flex flex-col justify-between gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
            style={{ color: 'var(--accent-supplements)' }}
          >
            <Pill className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="font-bold text-base leading-tight">Suplementos</h3>
            <p className="text-xs tabular-nums" style={{ color: 'var(--text-subtle)' }}>
              {totalCount === 0
                ? 'Adicione itens em Do seu jeito'
                : takenCount >= totalCount
                  ? 'Todos tomados hoje!'
                  : `${takenCount} de ${totalCount} tomados`}
            </p>
          </div>
        </div>

        {totalCount > 0 ? (
          <span
            className="text-xs font-extrabold tabular-nums px-2.5 py-1 rounded-full glass-sub shrink-0"
            style={{ color: takenCount >= totalCount ? 'var(--accent-supplements)' : 'var(--text-main)' }}
          >
            {takenCount}/{totalCount}
          </span>
        ) : null}
      </div>

      {totalCount > 0 ? (
        <div className="grid grid-cols-2 gap-2.5">
          {supplements.map((item) => {
            const taken = Boolean(takenMap[item.id]);
            const badge = formatSupplementBadge(item);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleSupplement(dateKey, item.id)}
                aria-pressed={taken}
                className="p-3 rounded-2xl border text-left flex flex-col justify-between gap-2 min-h-[76px] transition cursor-pointer hover:brightness-105 active:scale-[0.98]"
                style={
                  taken
                    ? {
                        background: 'var(--accent-supplements)',
                        borderColor: 'var(--accent-supplements)',
                        color: 'var(--accent-ink)',
                      }
                    : {
                        background: 'var(--sub-bg)',
                        borderColor: 'var(--glass-border)',
                        color: 'var(--text-main)',
                      }
                }
              >
                <div className="flex items-start justify-between gap-1.5 w-full">
                  <span className="text-xs font-bold leading-snug line-clamp-2">{item.name}</span>
                  <span
                    className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 border"
                    style={
                      taken
                        ? {
                            background: 'rgba(255,255,255,0.22)',
                            borderColor: 'transparent',
                            color: 'var(--accent-ink)',
                          }
                        : {
                            background: 'transparent',
                            borderColor: 'var(--glass-border)',
                          }
                    }
                  >
                    {taken ? <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" /> : null}
                  </span>
                </div>

                <span
                  className="text-[10px] font-semibold tabular-nums truncate"
                  style={{
                    color: taken ? 'var(--accent-ink)' : 'var(--text-subtle)',
                    opacity: taken ? 0.9 : 1,
                  }}
                >
                  {badge}
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="glass-sub p-4 text-center text-xs" style={{ color: 'var(--text-subtle)' }}>
          Nenhum suplemento configurado ainda.
        </div>
      )}
    </GlassPanel>
  );
}
