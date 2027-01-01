import { CandyOff, Flame } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import type { DailyLog } from '@/types/planner';
import { NO_SUGAR_MILESTONES } from '@/utils/constants';
import { getNoSugarStats } from '@/utils/selectors';
import { triggerFeedback } from '@/utils/feedback';
import { CareCardHeader } from './CareCardHeader';

export interface NoSugarCardProps {
  dailyLogs: Record<string, DailyLog>;
  dateKey: string;
  storedBestRecord: number;
  onToggleOk: (dateKey: string) => void;
  onMarkBroke: (dateKey: string) => void;
}

export function NoSugarCard({
  dailyLogs,
  dateKey,
  storedBestRecord,
  onToggleOk,
  onMarkBroke,
}: NoSugarCardProps) {
  const stats = getNoSugarStats(dailyLogs, dateKey, storedBestRecord);
  const { todayStatus, currentStreak, bestRecord, nextMilestone, last14Days } = stats;

  const isNewRecord = currentStreak > 0 && currentStreak >= bestRecord;
  const daysToBeat = Math.max(0, bestRecord - currentStreak);

  let subtitle = 'Comece hoje sua sequência';
  if (todayStatus === 'broke') {
    subtitle =
      bestRecord > 0
        ? `Recomeçando • seu recorde é ${bestRecord} ${bestRecord === 1 ? 'dia' : 'dias'}`
        : 'Tudo bem, amanhã começa de novo';
  } else if (isNewRecord) {
    subtitle =
      currentStreak === 1
        ? 'Primeiro dia marcado!'
        : `Novo recorde pessoal! (${bestRecord} dias)`;
  } else if (bestRecord > currentStreak) {
    subtitle = `Faltam ${daysToBeat} ${daysToBeat === 1 ? 'dia' : 'dias'} para bater seu recorde de ${bestRecord}`;
  }

  return (
    <GlassPanel
      as="article"
      id="card-sem_acucar"
      className="p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4"
    >
      <CareCardHeader
        icon={<CandyOff className="w-5 h-5" aria-hidden="true" />}
        iconBg="var(--accent-nosugar)"
        title="Sem açúcar"
        subtitle={subtitle}
        done={todayStatus === 'ok'}
        rightExtra={
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full glass-sub text-[10px] font-bold tabular-nums shrink-0"
            style={{ color: 'var(--text-muted)' }}
            title="Recorde histórico"
          >
            <Flame
              className="w-3 h-3"
              style={{ color: 'var(--accent-nosugar)' }}
              aria-hidden="true"
            />
            {bestRecord}d
          </span>
        }
      />

      {/* Contador grande */}
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-extrabold tabular-nums leading-none">{currentStreak}</span>
        <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
          {currentStreak === 1 ? 'dia sem açúcar' : 'dias sem açúcar'}
        </span>
      </div>

      {/* Mini grade dos últimos 14 dias */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px]" style={{ color: 'var(--text-subtle)' }}>
          <span>Últimos 14 dias</span>
          {nextMilestone ? (
            <span className="tabular-nums">Próximo marco: {nextMilestone}d</span>
          ) : (
            <span>Todos os marcos batidos!</span>
          )}
        </div>
        <div className="grid grid-cols-14 gap-1" aria-label="Últimos 14 dias sem açúcar">
          {last14Days.map((item) => {
            const bg =
              item.status === 'ok'
                ? 'var(--accent-nosugar)'
                : item.status === 'broke'
                  ? '#f43f5e'
                  : 'var(--ring-track)';
            return (
              <span
                key={item.dateKey}
                title={`Dia ${item.day}: ${
                  item.status === 'ok' ? 'Sem açúcar' : item.status === 'broke' ? 'Comi açúcar' : 'Sem registro'
                }`}
                className="h-4 rounded-[4px] transition-colors"
                style={{
                  background: bg,
                  opacity: item.status === 'broke' ? 0.8 : 1,
                  boxShadow:
                    item.dateKey === dateKey ? 'inset 0 0 0 1.5px var(--text-main)' : undefined,
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Marcos progressivos */}
      <div className="flex items-center justify-between gap-1" aria-label="Marcos do desafio">
        {NO_SUGAR_MILESTONES.map((milestone) => {
          const reached = currentStreak >= milestone;
          const isNext = nextMilestone === milestone;

          return (
            <div
              key={milestone}
              className="flex-1 py-1 rounded-full text-center text-[10px] font-bold tabular-nums border transition"
              style={
                reached
                  ? {
                      background: 'var(--accent-nosugar)',
                      borderColor: 'var(--accent-nosugar)',
                      color: 'var(--accent-ink)',
                    }
                  : isNext
                    ? {
                        background: 'var(--sub-bg)',
                        borderColor: 'var(--accent-nosugar)',
                        color: 'var(--text-main)',
                      }
                    : {
                        background: 'var(--ring-track)',
                        borderColor: 'transparent',
                        color: 'var(--text-subtle)',
                      }
              }
            >
              {milestone}
            </div>
          );
        })}
      </div>

      {/* Ações */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => {
            triggerFeedback(todayStatus === 'ok' ? 'uncheck' : 'check');
            onToggleOk(dateKey);
          }}
          aria-pressed={todayStatus === 'ok'}
          className={`py-2.5 px-3 rounded-xl text-xs font-semibold transition cursor-pointer ${
            todayStatus === 'ok'
              ? 'glass-sub hover:brightness-110'
              : 'hover:brightness-105 active:scale-[0.98]'
          }`}
          style={
            todayStatus === 'ok'
              ? {
                  borderColor: 'var(--accent-nosugar)',
                  boxShadow: '0 0 0 1.5px var(--accent-nosugar)',
                }
              : {
                  background: 'var(--accent-nosugar)',
                  color: 'var(--accent-ink)',
                }
          }
        >
          {todayStatus === 'ok' ? '✓ Fiquei sem hoje' : 'Hoje fiquei sem'}
        </button>

        <button
          type="button"
          onClick={() => {
            triggerFeedback('toggle-off');
            onMarkBroke(dateKey);
          }}
          aria-pressed={todayStatus === 'broke'}
          className="py-2.5 px-3 rounded-xl text-xs font-semibold glass-sub hover:brightness-110 transition cursor-pointer"
          style={
            todayStatus === 'broke'
              ? {
                  borderColor: '#f43f5e',
                  color: '#f43f5e',
                }
              : undefined
          }
        >
          Comi
        </button>
      </div>
    </GlassPanel>
  );
}
