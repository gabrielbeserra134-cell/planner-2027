import { Moon } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import type { DailyLog, HabitConfig } from '@/types/planner';
import { formatHoursHM, minsToHHMM } from '@/utils/date';

export interface SleepClockCardProps {
  habit: HabitConfig;
  log: DailyLog;
  dateKey: string;
  onAdjustSleep: (dateKey: string, which: 'start' | 'wake', deltaMins: number) => void;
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

export function SleepClockCard({ habit, log, dateKey, onAdjustSleep }: SleepClockCardProps) {
  const sleepHrs = Number(log.sono || 0);
  const sleepTarget = habit.target || 8;
  const sleepTargetLabel = String(sleepTarget).replace('.', ',');
  const sleepDiffMin = Math.round((sleepTarget - sleepHrs) * 60);

  const subtitle =
    sleepHrs === 0
      ? `Meta de ${sleepTargetLabel}h por noite`
      : sleepDiffMin > 0
        ? `Faltaram ${sleepDiffMin} ${sleepDiffMin === 1 ? 'minuto' : 'minutos'} para ${sleepTargetLabel} horas.`
        : `Meta de ${sleepTargetLabel}h batida!`;

  const cx = 88;
  const cy = 88;
  const radius = 64;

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

  const cardinals = [
    { label: '0', x: cx, y: 12 },
    { label: '6', x: 164, y: cy + 3 },
    { label: '12', x: cx, y: 170 },
    { label: '18', x: 12, y: cy + 3 },
  ];

  return (
    <GlassPanel as="article" id="card-sono" className="p-5 flex flex-col justify-between gap-4">
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
          style={{ color: 'var(--accent-sleep)' }}
        >
          <Moon className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-base leading-tight">Sono</h3>
          <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
            {subtitle}
          </p>
        </div>
      </div>

      {/* Relógio Circular 24h */}
      <div className="flex justify-center py-0.5">
        <div className="relative w-[176px] h-[176px] flex items-center justify-center">
          <svg
            viewBox="0 0 176 176"
            className="w-[176px] h-[176px]"
            aria-label={`Relógio de sono de ${minsToHHMM(log.sleepStart)} até ${minsToHHMM(log.sleepWake)}`}
          >
            {/* Marcações de 24h */}
            {Array.from({ length: 24 }, (_, h) => {
              const ang = (h / 24) * 360;
              const isMajor = h % 6 === 0;
              const inner = polarToCartesian(cx, cy, isMajor ? 52 : 55, ang);
              const outer = polarToCartesian(cx, cy, 58, ang);
              return (
                <line
                  key={h}
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                  stroke={isMajor ? 'var(--text-muted)' : 'var(--ring-track)'}
                  strokeWidth={isMajor ? 1.8 : 1}
                  strokeLinecap="round"
                />
              );
            })}

            {/* Rótulos cardinais 0, 6, 12, 18 */}
            {cardinals.map((c) => (
              <text
                key={c.label}
                x={c.x}
                y={c.y}
                textAnchor="middle"
                fill="var(--text-subtle)"
                fontSize="10"
                fontWeight="700"
              >
                {c.label}
              </text>
            ))}

            {/* Trilha 24h */}
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              stroke="var(--ring-track)"
              strokeWidth="10"
              fill="none"
            />

            {/* Arco preenchido Dormi às -> Acordei às */}
            <path
              d={arcPath}
              stroke="var(--accent-sleep)"
              strokeWidth="10"
              strokeLinecap="round"
              fill="none"
              className="transition-all duration-300"
              style={{ opacity: sleepHrs > 0 ? 1 : 0.45 }}
            />

            {/* Marcador de Lua no início (Dormi às) */}
            <g transform={`translate(${startPt.x}, ${startPt.y})`}>
              <circle r="8.5" fill="var(--modal-bg)" stroke="var(--accent-sleep)" strokeWidth="2" />
              <path
                d="M-1.2 -3.8a3.8 3.8 0 1 0 4.8 4.8 2.9 2.9 0 0 1-4.8-4.8z"
                fill="var(--accent-sleep)"
              />
            </g>

            {/* Marcador de Sol no fim (Acordei às) */}
            <g transform={`translate(${endPt.x}, ${endPt.y})`}>
              <circle r="8.5" fill="var(--modal-bg)" stroke="var(--accent-sleep)" strokeWidth="2" />
              <circle r="2.7" fill="var(--accent-sleep)" />
              <g stroke="var(--accent-sleep)" strokeWidth="1.2" strokeLinecap="round">
                <line x1="0" y1="-5" x2="0" y2="-4" />
                <line x1="0" y1="4" x2="0" y2="5" />
                <line x1="-5" y1="0" x2="-4" y2="0" />
                <line x1="4" y1="0" x2="5" y2="0" />
              </g>
            </g>
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-2xl font-extrabold tabular-nums leading-none">
              {formatHoursHM(sleepHrs)}
            </span>
            <span className="text-[11px] tabular-nums mt-1" style={{ color: 'var(--text-subtle)' }}>
              de {sleepTargetLabel}h00
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="glass-sub p-2.5">
          <div className="text-[10px] mb-1.5" style={{ color: 'var(--text-subtle)' }}>
            Dormi às
          </div>
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => onAdjustSleep(dateKey, 'start', -15)}
              aria-label="Diminuir horário de dormir em 15 minutos"
              className="w-7 h-7 rounded-lg hover:bg-[var(--glass-bg-hover)] font-bold transition cursor-pointer"
            >
              −
            </button>
            <span className="text-xs font-bold tabular-nums">{minsToHHMM(log.sleepStart)}</span>
            <button
              type="button"
              onClick={() => onAdjustSleep(dateKey, 'start', 15)}
              aria-label="Aumentar horário de dormir em 15 minutos"
              className="w-7 h-7 rounded-lg hover:bg-[var(--glass-bg-hover)] font-bold transition cursor-pointer"
            >
              +
            </button>
          </div>
        </div>

        <div className="glass-sub p-2.5">
          <div className="text-[10px] mb-1.5" style={{ color: 'var(--text-subtle)' }}>
            Acordei às
          </div>
          <div className="flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => onAdjustSleep(dateKey, 'wake', -15)}
              aria-label="Diminuir horário de acordar em 15 minutos"
              className="w-7 h-7 rounded-lg hover:bg-[var(--glass-bg-hover)] font-bold transition cursor-pointer"
            >
              −
            </button>
            <span className="text-xs font-bold tabular-nums">{minsToHHMM(log.sleepWake)}</span>
            <button
              type="button"
              onClick={() => onAdjustSleep(dateKey, 'wake', 15)}
              aria-label="Aumentar horário de acordar em 15 minutos"
              className="w-7 h-7 rounded-lg hover:bg-[var(--glass-bg-hover)] font-bold transition cursor-pointer"
            >
              +
            </button>
          </div>
        </div>
      </div>
    </GlassPanel>
  );
}
