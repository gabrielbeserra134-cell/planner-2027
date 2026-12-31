import { useMemo, useState } from 'react';
import { GlassPanel } from '@/components/ui';
import { MONTH_SHORT } from '@/utils/constants';
import { formatHoursHM } from '@/utils/date';

export interface SleepMoodDayPoint {
  day: number;
  dateKey: string;
  sleepHours: number;
  moodScore: number | null;
  moodLabel: string | null;
  moodEmoji: string | null;
}

export interface SleepMoodChartProps {
  month: number;
  points: SleepMoodDayPoint[];
}

const VB_WIDTH = 360;
const VB_HEIGHT = 166;
const PAD_LEFT = 28;
const PAD_RIGHT = 10;
const PAD_TOP = 14;
const PAD_BOTTOM = 22;
const PLOT_W = VB_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_H = VB_HEIGHT - PAD_TOP - PAD_BOTTOM;
const MAX_SLEEP_HOURS = 10;

function sleepToY(hours: number): number {
  const clamped = Math.max(0, Math.min(MAX_SLEEP_HOURS, hours));
  return PAD_TOP + PLOT_H - (clamped / MAX_SLEEP_HOURS) * PLOT_H;
}

function moodToY(score: number): number {
  const clamped = Math.max(1, Math.min(5, score));
  const usableH = PLOT_H - 16;
  return PAD_TOP + 8 + usableH * (1 - (clamped - 1) / 4);
}

export function SleepMoodChart({ month, points }: SleepMoodChartProps) {
  const [activeDay, setActiveDay] = useState<number | null>(null);

  const daysCount = Math.max(1, points.length);
  const slotW = PLOT_W / daysCount;
  const barW = Math.max(3.5, Math.min(10, slotW * 0.62));
  const monthShort = MONTH_SHORT[month];

  const hasAnyData = useMemo(
    () => points.some((p) => p.sleepHours > 0 || p.moodScore !== null),
    [points]
  );

  const moodCoords = useMemo(() => {
    const coords: Array<{ day: number; x: number; y: number }> = [];
    points.forEach((p, idx) => {
      if (p.moodScore !== null) {
        coords.push({
          day: p.day,
          x: PAD_LEFT + (idx + 0.5) * slotW,
          y: moodToY(p.moodScore),
        });
      }
    });
    return coords;
  }, [points, slotW]);

  const moodLinePath = useMemo(() => {
    if (moodCoords.length < 2) return '';
    return moodCoords
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(2)} ${pt.y.toFixed(2)}`)
      .join(' ');
  }, [moodCoords]);

  const activeIndex = activeDay !== null ? points.findIndex((p) => p.day === activeDay) : -1;
  const activePoint = activeIndex >= 0 ? points[activeIndex] : null;

  const tooltipAlignClass = useMemo(() => {
    if (activeIndex < 0) return '';
    const ratio = activeIndex / Math.max(1, daysCount - 1);
    return ratio < 0.5 ? 'right-0' : 'left-7';
  }, [activeIndex, daysCount]);

  return (
    <GlassPanel as="section" className="p-5 sm:p-6 flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-bold text-base leading-tight">Sono e humor</h2>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-subtle)' }}>
            Passe o mouse ou toque em um dia para detalhes
          </p>
        </div>

        <div
          className="flex items-center gap-3 text-[11px]"
          style={{ color: 'var(--text-subtle)' }}
        >
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-[3px] inline-block"
              style={{ background: 'var(--ring-fill)', opacity: 0.75 }}
              aria-hidden="true"
            />
            Sono
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full inline-block"
              style={{ background: 'var(--accent)' }}
              aria-hidden="true"
            />
            Humor
          </span>
        </div>
      </div>

      <div
        className="relative pt-1"
        onMouseLeave={() => setActiveDay(null)}
      >
        {activePoint ? (
          <div
            role="status"
            aria-live="polite"
            className={`absolute top-0 z-10 pointer-events-none px-3 py-2 rounded-xl text-xs shadow-lg border ${tooltipAlignClass}`}
            style={{
              background: 'var(--modal-bg)',
              borderColor: 'var(--glass-border)',
              color: 'var(--text-main)',
              minWidth: '154px',
            }}
          >
            <div className="font-bold text-[11px] mb-1 tabular-nums">
              Dia {activePoint.day} de {monthShort}
            </div>
            <div className="flex items-center justify-between gap-3 text-[11px]">
              <span style={{ color: 'var(--text-subtle)' }}>Sono</span>
              <span className="font-semibold tabular-nums">
                {activePoint.sleepHours > 0 ? formatHoursHM(activePoint.sleepHours) : 'Sem registro'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3 text-[11px] mt-0.5">
              <span style={{ color: 'var(--text-subtle)' }}>Humor</span>
              <span className="font-semibold">
                {activePoint.moodLabel
                  ? `${activePoint.moodEmoji ? `${activePoint.moodEmoji} ` : ''}${activePoint.moodLabel}`
                  : 'Sem registro'}
              </span>
            </div>
          </div>
        ) : null}

        <svg
          viewBox={`0 0 ${VB_WIDTH} ${VB_HEIGHT}`}
          className="w-full h-auto block select-none overflow-visible"
          role="img"
          aria-label="Gráfico de barras de horas de sono e linha de humor ao longo do mês"
        >
          {/* Linhas de grade horizontais (0h, 5h, 10h) */}
          {[0, 5, 10].map((hr) => {
            const y = sleepToY(hr);
            return (
              <g key={hr}>
                <line
                  x1={PAD_LEFT}
                  x2={VB_WIDTH - PAD_RIGHT}
                  y1={y}
                  y2={y}
                  stroke="var(--glass-border)"
                  strokeWidth="1"
                  strokeDasharray={hr === 0 ? undefined : '2 3'}
                />
                <text
                  x={PAD_LEFT - 5}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="9"
                  fill="var(--text-subtle)"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {hr}h
                </text>
              </g>
            );
          })}

          {/* Destaque da coluna ativa */}
          {activeIndex >= 0 ? (
            <rect
              x={PAD_LEFT + activeIndex * slotW}
              y={PAD_TOP}
              width={slotW}
              height={PLOT_H}
              rx="3"
              fill="var(--ring-track)"
              fillOpacity="0.45"
            />
          ) : null}

          {/* Barras de sono (0..10h) */}
          {points.map((point, idx) => {
            const cx = PAD_LEFT + (idx + 0.5) * slotW;
            const isActive = point.day === activeDay;
            const hasSleep = point.sleepHours > 0;
            const barTop = hasSleep ? sleepToY(point.sleepHours) : PAD_TOP + PLOT_H - 3;
            const barHeight = Math.max(3, PAD_TOP + PLOT_H - barTop);

            return (
              <rect
                key={`bar-${point.dateKey}`}
                x={cx - barW / 2}
                y={barTop}
                width={barW}
                height={barHeight}
                rx="2"
                fill={hasSleep ? 'var(--ring-fill)' : 'var(--ring-track)'}
                fillOpacity={hasSleep ? (isActive ? 0.95 : 0.65) : 0.55}
              />
            );
          })}

          {/* Linha de humor (1..5) */}
          {moodLinePath ? (
            <path
              d={moodLinePath}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity="0.82"
            />
          ) : null}

          {/* Pontos de humor */}
          {moodCoords.map((pt) => {
            const isActive = pt.day === activeDay;
            return (
              <circle
                key={`mood-${pt.day}`}
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 4.4 : 2.9}
                fill="var(--accent)"
                stroke="var(--modal-bg)"
                strokeWidth="1.3"
              />
            );
          })}

          {/* Rótulos do eixo X */}
          {points.map((point, idx) => {
            const showTick =
              point.day === 1 ||
              point.day === daysCount ||
              (point.day % 5 === 0 && daysCount - point.day >= 2);
            if (!showTick) return null;
            const cx = PAD_LEFT + (idx + 0.5) * slotW;
            return (
              <text
                key={`tick-${point.day}`}
                x={cx}
                y={VB_HEIGHT - 5}
                textAnchor="middle"
                fontSize="9"
                fill={point.day === activeDay ? 'var(--text-main)' : 'var(--text-subtle)'}
                fontWeight={point.day === activeDay ? 700 : 500}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {point.day}
              </text>
            );
          })}

          {/* Áreas interativas por dia (mouse + toque + teclado) */}
          {points.map((point, idx) => {
            const label = `Dia ${point.day} de ${monthShort}: sono ${
              point.sleepHours > 0 ? formatHoursHM(point.sleepHours) : 'sem registro'
            }, humor ${point.moodLabel ?? 'sem registro'}`;

            return (
              <rect
                key={`hit-${point.dateKey}`}
                x={PAD_LEFT + idx * slotW}
                y={PAD_TOP}
                width={slotW}
                height={PLOT_H + PAD_BOTTOM}
                fill="transparent"
                className="cursor-pointer outline-none"
                tabIndex={0}
                role="button"
                aria-label={label}
                onMouseEnter={() => setActiveDay(point.day)}
                onFocus={() => setActiveDay(point.day)}
                onBlur={() => setActiveDay((prev) => (prev === point.day ? null : prev))}
                onClick={() =>
                  setActiveDay((prev) => (prev === point.day ? null : point.day))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveDay((prev) => (prev === point.day ? null : point.day));
                  } else if (e.key === 'Escape') {
                    setActiveDay(null);
                  }
                }}
              />
            );
          })}
        </svg>
      </div>

      {!hasAnyData ? (
        <p className="text-[11px] text-center" style={{ color: 'var(--text-subtle)' }}>
          Ainda sem registros de sono ou humor neste mês.
        </p>
      ) : null}
    </GlassPanel>
  );
}
