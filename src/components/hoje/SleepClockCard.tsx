import { Moon } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import type { DailyLog, HabitConfig } from '@/types/planner';
import { formatHoursHM, minsToHHMM } from '@/utils/date';
import { triggerHaptic } from '@/utils/haptics';
import { getEffectiveHabitTarget, getSleepWeeklyHealth } from '@/utils/selectors';
import { CareCardHeader } from './CareCardHeader';

export interface SleepClockCardProps {
  habit: HabitConfig;
  log: DailyLog;
  dateKey: string;
  dailyLogs: Record<string, DailyLog>;
  onSetSleepTimes: (dateKey: string, sleepStart: number, sleepWake: number) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function minsToAngle(mins: number): number {
  const norm = ((mins % 1440) + 1440) % 1440;
  return (norm / 1440) * 360;
}

function parseTimeToMins(value: string): number | null {
  const match = value.match(/^(\d{2}):(\d{2})$/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

export function SleepClockCard({
  habit,
  log,
  dateKey,
  dailyLogs,
  onSetSleepTimes,
}: SleepClockCardProps) {
  const sleepHrs = Number(log.sono || 0);
  const sleepTarget = getEffectiveHabitTarget(habit, log);
  const sleepTargetLabel = String(sleepTarget).replace('.', ',');
  const sleepDiffMin = Math.round((sleepTarget - sleepHrs) * 60);
  const isDone = sleepHrs >= sleepTarget;
  const health = getSleepWeeklyHealth(dailyLogs, dateKey, Number(habit.target || 8));

  const baseSubtitle =
    sleepHrs === 0
      ? `Meta de ${sleepTargetLabel}h por noite`
      : sleepDiffMin > 0
        ? `Faltaram ${sleepDiffMin} ${sleepDiffMin === 1 ? 'minuto' : 'minutos'} para ${sleepTargetLabel} horas`
        : `Meta de ${sleepTargetLabel}h batida!`;
  const subtitle = log.minimalMode ? `${baseSubtitle} (meta leve)` : baseSubtitle;

  const cx = 96;
  const cy = 96;
  const radius = 70;

  const startAngle = minsToAngle(log.sleepStart);
  const endAngle = minsToAngle(log.sleepWake);
  const sweepDeg = ((endAngle - startAngle) + 360) % 360 || 360;

  const startPt = polarToCartesian(cx, cy, radius, startAngle);
  const endPt = polarToCartesian(cx, cy, radius, endAngle);
  const largeArcFlag = sweepDeg > 180 ? 1 : 0;

  const arcPath =
    sweepDeg >= 359.5
      ? `M ${cx} ${cy - radius} A ${radius} ${radius} 0 1 1 ${cx - 0.1} ${cy - radius}`
      : `M ${startPt.x.toFixed(2)} ${startPt.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${endPt.x.toFixed(2)} ${endPt.y.toFixed(2)}`;

  const handleTimeChange = (which: 'start' | 'wake', value: string) => {
    const mins = parseTimeToMins(value);
    if (mins === null) return;
    triggerHaptic('tap');
    if (which === 'start') {
      onSetSleepTimes(dateKey, mins, log.sleepWake);
    } else {
      onSetSleepTimes(dateKey, log.sleepStart, mins);
    }
  };

  return (
    <GlassPanel
      as="article"
      id="card-sono"
      className="p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4"
    >
      <CareCardHeader
        icon={<Moon className="w-5 h-5" aria-hidden="true" />}
        iconBg="var(--accent-sleep)"
        title="Sono"
        subtitle={subtitle}
        done={isDone}
      />

      {/* Relógio Circular 24h */}
      <div className="flex justify-center py-0.5">
        <div className="relative w-[176px] h-[176px] sm:w-[186px] sm:h-[186px] flex items-center justify-center">
          <svg
            viewBox="0 0 192 192"
            className="w-full h-full"
            aria-label={`Relógio de sono de ${minsToHHMM(log.sleepStart)} até ${minsToHHMM(log.sleepWake)}`}
          >
            {/* Trilha 24h robusta */}
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              stroke="var(--ring-track)"
              strokeWidth="22"
              fill="none"
            />

            {/* Mostrador interno */}
            <circle
              cx={cx}
              cy={cy}
              r="56"
              fill="var(--input-bg)"
              stroke="var(--glass-border)"
              strokeWidth="1"
            />

            {/* Marcações discretas das 24 horas dentro do mostrador */}
            {Array.from({ length: 24 }, (_, h) => {
              const ang = (h / 24) * 360;
              const isMajor = h % 6 === 0;
              if (isMajor) {
                const inner = polarToCartesian(cx, cy, 46, ang);
                const outer = polarToCartesian(cx, cy, 50.5, ang);
                return (
                  <line
                    key={h}
                    x1={inner.x}
                    y1={inner.y}
                    x2={outer.x}
                    y2={outer.y}
                    stroke="var(--text-muted)"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                );
              }
              const dot = polarToCartesian(cx, cy, 48, ang);
              return (
                <circle
                  key={h}
                  cx={dot.x}
                  cy={dot.y}
                  r="1.2"
                  fill="var(--text-subtle)"
                  opacity="0.7"
                />
              );
            })}

            {/* Arco preenchido Dormi às -> Acordei às */}
            <path
              d={arcPath}
              stroke="var(--accent-sleep)"
              strokeWidth="22"
              strokeLinecap="round"
              fill="none"
              className="transition-all duration-300"
              style={{ opacity: sleepHrs > 0 ? 1 : 0.45 }}
            />

            {/* Marcador de Lua no início (Dormi às) */}
            <g transform={`translate(${startPt.x}, ${startPt.y})`}>
              <circle r="9" fill="#140c1c" />
              <path
                d="M-1.1 -4.1a4 4 0 1 0 5.1 5.1 3.1 3.1 0 0 1-5.1-5.1z"
                fill="#f8fafc"
              />
            </g>

            {/* Marcador de despertar no fim (Acordei às) */}
            <g transform={`translate(${endPt.x}, ${endPt.y})`}>
              <circle r="9" fill="var(--accent)" />
              <circle r="3.2" fill="#140c1c" />
            </g>
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-2xl sm:text-[26px] font-extrabold tabular-nums leading-none">
              {formatHoursHM(sleepHrs)}
            </span>
            <span
              className="text-[11px] font-semibold mt-1"
              style={{ color: 'var(--text-subtle)' }}
            >
              de sono
            </span>
          </div>
        </div>
      </div>

      {health.loggedDays > 0 ? (
        <div className="grid grid-cols-2 gap-2" aria-label="Resumo circadiano dos últimos 7 dias">
          <div className="glass-sub px-2.5 py-2 rounded-xl flex flex-col gap-0.5 min-w-0">
            <span
              className="text-[10px] font-semibold uppercase tracking-wide truncate"
              style={{ color: 'var(--text-subtle)' }}
            >
              Regularidade
            </span>
            <div className="flex items-baseline gap-1 min-w-0 flex-wrap leading-tight">
              <span className="text-xs font-bold tabular-nums">
                {health.regularityLabel ?? 'Coletando'}
              </span>
              {health.bedtimeSpreadMins !== null ? (
                <span
                  className="text-[10px] font-semibold tabular-nums"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  ±{health.bedtimeSpreadMins}min
                </span>
              ) : null}
            </div>
          </div>

          <div className="glass-sub px-2.5 py-2 rounded-xl flex flex-col gap-0.5 min-w-0">
            <span
              className="text-[10px] font-semibold uppercase tracking-wide truncate"
              style={{ color: 'var(--text-subtle)' }}
            >
              Saldo 7d
            </span>
            <span
              className="text-xs font-bold tabular-nums leading-tight truncate"
              style={{
                color:
                  health.debtHours < 0.5
                    ? 'var(--accent)'
                    : 'color-mix(in srgb, #f59e0b 65%, var(--text-main))',
              }}
            >
              {health.debtHours < 0.5
                ? 'Sem dívida'
                : `Dívida: ${formatHoursHM(health.debtHours)}`}
            </span>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label
            htmlFor={`sleep-start-${dateKey}`}
            className="text-xs font-semibold block mb-1.5"
            style={{ color: 'var(--text-muted)' }}
          >
            Dormi às
          </label>
          <input
            id={`sleep-start-${dateKey}`}
            type="time"
            value={minsToHHMM(log.sleepStart)}
            onChange={(e) => handleTimeChange('start', e.target.value)}
            className="pill-input w-full px-3 py-2 text-xs sm:text-sm font-bold tabular-nums cursor-pointer"
          />
        </div>

        <div>
          <label
            htmlFor={`sleep-wake-${dateKey}`}
            className="text-xs font-semibold block mb-1.5"
            style={{ color: 'var(--text-muted)' }}
          >
            Acordei às
          </label>
          <input
            id={`sleep-wake-${dateKey}`}
            type="time"
            value={minsToHHMM(log.sleepWake)}
            onChange={(e) => handleTimeChange('wake', e.target.value)}
            className="pill-input w-full px-3 py-2 text-xs sm:text-sm font-bold tabular-nums cursor-pointer"
          />
        </div>
      </div>
    </GlassPanel>
  );
}
