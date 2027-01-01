import { useRef } from 'react';
import { Moon } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import type { DailyLog, HabitConfig, SleepStepMins } from '@/types/planner';
import { formatHoursHM, minsToHHMM } from '@/utils/date';
import { triggerFeedback } from '@/utils/feedback';
import { getEffectiveHabitTarget, getSleepWeeklyHealth } from '@/utils/selectors';
import { CareCardHeader } from './CareCardHeader';

export interface SleepClockCardProps {
  habit: HabitConfig;
  log: DailyLog;
  dateKey: string;
  dailyLogs: Record<string, DailyLog>;
  sleepStepMins: SleepStepMins;
  onAdjustSleep: (dateKey: string, which: 'start' | 'wake', deltaMins: number) => void;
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

function unwrapAngle(prev: number, target: number): number {
  const delta = ((target - prev + 540) % 360) - 180;
  return prev + delta;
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
  sleepStepMins,
  onAdjustSleep,
  onSetSleepTimes,
}: SleepClockCardProps) {
  const sleepHrs = Number(log.sono || 0);
  const sleepTarget = getEffectiveHabitTarget(habit, log);
  const sleepTargetLabel = String(sleepTarget).replace('.', ',');
  const sleepDiffMin = Math.round((sleepTarget - sleepHrs) * 60);
  const isDone = sleepHrs >= sleepTarget;
  const health = getSleepWeeklyHealth(dailyLogs, dateKey, Number(habit.target || 8));

  const subtitleBase =
    sleepHrs === 0
      ? `Meta de ${sleepTargetLabel}h por noite`
      : sleepDiffMin > 0
        ? `Faltaram ${sleepDiffMin} ${sleepDiffMin === 1 ? 'minuto' : 'minutos'} para ${sleepTargetLabel} horas`
        : `Meta de ${sleepTargetLabel}h batida!`;
  const subtitle = log.minimalMode ? `${subtitleBase} (meta leve)` : subtitleBase;

  const cx = 96;
  const cy = 96;
  const radius = 70;
  const circumference = 2 * Math.PI * radius;

  const rawStartAngle = minsToAngle(log.sleepStart);
  const rawEndAngle = minsToAngle(log.sleepWake);

  const startDegRef = useRef<number>(rawStartAngle);
  const endDegRef = useRef<number>(rawEndAngle);
  startDegRef.current = unwrapAngle(startDegRef.current, rawStartAngle);
  endDegRef.current = unwrapAngle(endDegRef.current, rawEndAngle);

  const unwrappedStartDeg = startDegRef.current;
  const unwrappedEndDeg = endDegRef.current;

  const sweepDeg = ((rawEndAngle - rawStartAngle) + 360) % 360 || 360;
  const arcLen = Math.max(2, (sweepDeg / 360) * circumference);

  const handleAdjust = (which: 'start' | 'wake', dir: -1 | 1) => {
    triggerFeedback(dir > 0 ? 'toggle-on' : 'toggle-off');
    onAdjustSleep(dateKey, which, dir * sleepStepMins);
  };

  const handleTimeChange = (which: 'start' | 'wake', value: string) => {
    const mins = parseTimeToMins(value);
    if (mins === null) return;
    triggerFeedback('nav');
    if (which === 'start') {
      onSetSleepTimes(dateKey, mins, log.sleepWake);
    } else {
      onSetSleepTimes(dateKey, log.sleepStart, mins);
    }
  };

  const easeCurve = 'cubic-bezier(0.22, 1, 0.36, 1)';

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

      {/* Relógio Circular 24h com arco e marcadores deslizantes */}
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

            {/* Arco preenchido Dormi às -> Acordei às (interpolação fluida via stroke-dasharray + rotate) */}
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              stroke="var(--accent-sleep)"
              strokeWidth="22"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${arcLen} ${circumference}`}
              style={{
                opacity: sleepHrs > 0 ? 1 : 0.45,
                transform: `rotate(${unwrappedStartDeg - 90}deg)`,
                transformOrigin: `${cx}px ${cy}px`,
                transition: `transform 380ms ${easeCurve}, stroke-dasharray 380ms ${easeCurve}, opacity 250ms ease`,
              }}
            />

            {/* Marcador de Lua no início (Dormi às) */}
            <g
              style={{
                transform: `rotate(${unwrappedStartDeg}deg)`,
                transformOrigin: `${cx}px ${cy}px`,
                transition: `transform 380ms ${easeCurve}`,
              }}
            >
              <g transform={`translate(${cx}, ${cy - radius})`}>
                <circle r="9" fill="#140c1c" />
                <g
                  style={{
                    transform: `rotate(${-unwrappedStartDeg}deg)`,
                    transition: `transform 380ms ${easeCurve}`,
                  }}
                >
                  <path
                    d="M-1.1 -4.1a4 4 0 1 0 5.1 5.1 3.1 3.1 0 0 1-5.1-5.1z"
                    fill="#f8fafc"
                  />
                </g>
              </g>
            </g>

            {/* Marcador de despertar no fim (Acordei às) */}
            <g
              style={{
                transform: `rotate(${unwrappedEndDeg}deg)`,
                transformOrigin: `${cx}px ${cy}px`,
                transition: `transform 380ms ${easeCurve}`,
              }}
            >
              <g transform={`translate(${cx}, ${cy - radius})`}>
                <circle r="9" fill="var(--accent)" />
                <circle r="3.2" fill="#140c1c" />
              </g>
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
        <div className="grid grid-cols-2 gap-2" aria-label="Saúde do sono na semana">
          <div className="glass-sub px-2.5 py-2 flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] font-semibold" style={{ color: 'var(--text-subtle)' }}>
              Regularidade
            </span>
            <div className="flex items-baseline gap-1 min-w-0">
              <span className="text-xs font-bold truncate">
                {health.regularityLabel ?? 'Coletando'}
              </span>
              {health.bedtimeSpreadMins !== null ? (
                <span
                  className="text-[10px] tabular-nums shrink-0"
                  style={{ color: 'var(--text-subtle)' }}
                >
                  ±{health.bedtimeSpreadMins}m
                </span>
              ) : null}
            </div>
          </div>

          <div className="glass-sub px-2.5 py-2 flex flex-col gap-0.5 min-w-0">
            <span className="text-[10px] font-semibold" style={{ color: 'var(--text-subtle)' }}>
              Saldo 7d
            </span>
            <span
              className="text-xs font-bold tabular-nums truncate"
              style={{
                color:
                  health.debtHours < 0.5
                    ? 'var(--accent)'
                    : 'color-mix(in srgb, #f59e0b 65%, var(--text-main))',
              }}
            >
              {health.debtHours < 0.5 ? 'Sem dívida' : `Dívida: ${formatHoursHM(health.debtHours)}`}
            </span>
          </div>
        </div>
      ) : null}

      {/* Controles − / horário editável / + (passo configurável em Do seu jeito: 10 ou 15 min) */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center justify-between mb-1.5 px-0.5">
            <label
              htmlFor={`sleep-start-${dateKey}`}
              className="text-xs font-semibold"
              style={{ color: 'var(--text-muted)' }}
            >
              Dormi às
            </label>
            <span
              className="text-[10px] font-medium tabular-nums"
              style={{ color: 'var(--text-subtle)' }}
            >
              ±{sleepStepMins}m
            </span>
          </div>
          <div className="glass-sub p-1 flex items-center justify-between gap-0.5">
            <button
              type="button"
              onClick={() => handleAdjust('start', -1)}
              aria-label={`Diminuir horário de dormir em ${sleepStepMins} minutos`}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-base font-bold hover:bg-[var(--glass-bg-hover)] active:scale-90 transition cursor-pointer shrink-0"
            >
              −
            </button>
            <input
              id={`sleep-start-${dateKey}`}
              type="time"
              value={minsToHHMM(log.sleepStart)}
              onChange={(e) => handleTimeChange('start', e.target.value)}
              className="sleep-time-input flex-1 min-w-0 bg-transparent border-0 text-center text-xs sm:text-sm font-extrabold tabular-nums outline-none cursor-pointer"
              style={{ color: 'var(--text-main)' }}
            />
            <button
              type="button"
              onClick={() => handleAdjust('start', 1)}
              aria-label={`Aumentar horário de dormir em ${sleepStepMins} minutos`}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-base font-bold hover:bg-[var(--glass-bg-hover)] active:scale-90 transition cursor-pointer shrink-0"
            >
              +
            </button>
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between mb-1.5 px-0.5">
            <label
              htmlFor={`sleep-wake-${dateKey}`}
              className="text-xs font-semibold"
              style={{ color: 'var(--text-muted)' }}
            >
              Acordei às
            </label>
            <span
              className="text-[10px] font-medium tabular-nums"
              style={{ color: 'var(--text-subtle)' }}
            >
              ±{sleepStepMins}m
            </span>
          </div>
          <div className="glass-sub p-1 flex items-center justify-between gap-0.5">
            <button
              type="button"
              onClick={() => handleAdjust('wake', -1)}
              aria-label={`Diminuir horário de acordar em ${sleepStepMins} minutos`}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-base font-bold hover:bg-[var(--glass-bg-hover)] active:scale-90 transition cursor-pointer shrink-0"
            >
              −
            </button>
            <input
              id={`sleep-wake-${dateKey}`}
              type="time"
              value={minsToHHMM(log.sleepWake)}
              onChange={(e) => handleTimeChange('wake', e.target.value)}
              className="sleep-time-input flex-1 min-w-0 bg-transparent border-0 text-center text-xs sm:text-sm font-extrabold tabular-nums outline-none cursor-pointer"
              style={{ color: 'var(--text-main)' }}
            />
            <button
              type="button"
              onClick={() => handleAdjust('wake', 1)}
              aria-label={`Aumentar horário de acordar em ${sleepStepMins} minutos`}
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-base font-bold hover:bg-[var(--glass-bg-hover)] active:scale-90 transition cursor-pointer shrink-0"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </GlassPanel>
  );
}
