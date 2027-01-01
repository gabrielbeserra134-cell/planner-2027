import { Check, Pill } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import type { DailyLog, SupplementItem, SupplementShift } from '@/types/planner';
import { SUPPLEMENT_SHIFTS } from '@/utils/constants';
import { triggerFeedback } from '@/utils/feedback';
import {
  formatSupplementDaysLabel,
  getSupplementsForDate,
  getTakenSupplementsCount,
} from '@/utils/selectors';
import { CareCardHeader } from './CareCardHeader';

export interface SupplementsCardProps {
  supplements: SupplementItem[];
  log: DailyLog;
  dateKey: string;
  onToggleSupplement: (dateKey: string, supplementId: string) => void;
  onMarkShift: (dateKey: string, shift: SupplementShift, done: boolean) => void;
}

const SHIFT_LABEL_MAP = new Map(SUPPLEMENT_SHIFTS.map((s) => [s.id, s.label]));

function formatSupplementBadge(item: SupplementItem): string {
  const parts: string[] = [];
  const shiftLabel = item.shift ? SHIFT_LABEL_MAP.get(item.shift) : undefined;
  if (shiftLabel) parts.push(shiftLabel);
  if (item.time) parts.push(item.time);
  const daysLabel = formatSupplementDaysLabel(item.days);
  if (daysLabel) parts.push(daysLabel);
  return parts.length ? parts.join(' · ') : 'Diário';
}

export function SupplementsCard({
  supplements,
  log,
  dateKey,
  onToggleSupplement,
  onMarkShift,
}: SupplementsCardProps) {
  const scheduled = getSupplementsForDate(supplements, dateKey);
  const takenMap = log.suplementos ?? {};
  const takenCount = getTakenSupplementsCount(log, supplements, dateKey);
  const totalCount = scheduled.length;
  const hasAnyShift = scheduled.some(
    (item) => item.shift === 'manha' || item.shift === 'tarde' || item.shift === 'noite'
  );

  const shiftGroups: Array<{
    key: SupplementShift | 'outros';
    shift?: SupplementShift;
    label: string;
    items: SupplementItem[];
  }> = hasAnyShift
    ? [
        ...SUPPLEMENT_SHIFTS.map((s) => ({
          key: s.id,
          shift: s.id,
          label: s.label,
          items: scheduled.filter((item) => item.shift === s.id),
        })),
        {
          key: 'outros' as const,
          label: 'Outros',
          items: scheduled.filter((item) => !item.shift),
        },
      ].filter((group) => group.items.length > 0)
    : [];

  const subtitle =
    supplements.length === 0
      ? 'Adicione itens em Do seu jeito'
      : totalCount === 0
        ? 'Sem suplementos hoje'
        : takenCount >= totalCount
          ? 'Todos tomados hoje!'
          : `${takenCount} de ${totalCount} tomados`;

  const renderSupplementButton = (item: SupplementItem) => {
    const taken = Boolean(takenMap[item.id]);
    const badge = formatSupplementBadge(item);

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          triggerFeedback(taken ? 'uncheck' : 'check');
          onToggleSupplement(dateKey, item.id);
        }}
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
            className="w-5 h-5 rounded-md flex items-center justify-center shrink-0"
            style={
              taken
                ? {
                    background: 'rgba(255,255,255,0.22)',
                    border: '1.8px solid transparent',
                    color: 'var(--accent-ink)',
                  }
                : {
                    background: 'color-mix(in srgb, var(--text-main) 5%, transparent)',
                    border: '1.8px solid var(--control-border)',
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
  };

  return (
    <GlassPanel
      as="article"
      id="card-suplementos"
      className="p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4"
    >
      <CareCardHeader
        icon={<Pill className="w-5 h-5" aria-hidden="true" />}
        iconBg="var(--accent-supplements)"
        title="Suplementos"
        subtitle={subtitle}
        done={totalCount > 0 ? takenCount >= totalCount : true}
        rightExtra={
          totalCount > 0 ? (
            <span
              className="text-xs font-extrabold tabular-nums px-2 py-0.5 rounded-full glass-sub shrink-0"
              style={{
                color: takenCount >= totalCount ? 'var(--accent-supplements)' : 'var(--text-main)',
              }}
            >
              {takenCount}/{totalCount}
            </span>
          ) : null
        }
      />

      {totalCount > 0 ? (
        hasAnyShift ? (
          <div className="flex flex-col gap-3">
            {shiftGroups.map((group) => {
              const allTaken = group.items.every((item) => Boolean(takenMap[item.id]));
              return (
                <div key={group.key} className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-bold uppercase tracking-wide"
                      style={{ color: 'var(--text-subtle)' }}
                    >
                      {group.label}
                    </span>
                    {group.shift ? (
                      <button
                        type="button"
                        onClick={() => {
                          triggerFeedback(allTaken ? 'uncheck' : 'success');
                          onMarkShift(dateKey, group.shift!, !allTaken);
                        }}
                        aria-pressed={allTaken}
                        className="px-2.5 py-1 rounded-full text-[11px] font-bold transition cursor-pointer hover:brightness-110 active:scale-[0.97] shrink-0"
                        style={
                          allTaken
                            ? {
                                background: 'var(--accent-supplements)',
                                color: 'var(--accent-ink)',
                              }
                            : {
                                background: 'var(--sub-bg)',
                                border: '1px solid var(--glass-border)',
                                color: 'var(--text-main)',
                              }
                        }
                      >
                        {allTaken ? '✓ Tomados' : 'Tomei todos'}
                      </button>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {group.items.map(renderSupplementButton)}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {scheduled.map(renderSupplementButton)}
          </div>
        )
      ) : (
        <div className="glass-sub p-4 text-center text-xs" style={{ color: 'var(--text-subtle)' }}>
          {supplements.length === 0
            ? 'Nenhum suplemento configurado ainda.'
            : 'Nenhum suplemento programado para este dia da semana.'}
        </div>
      )}
    </GlassPanel>
  );
}
