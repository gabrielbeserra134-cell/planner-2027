import { useId } from 'react';
import { Droplets } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import type { DailyLog, HabitConfig } from '@/types/planner';
import { toDateKey } from '@/utils/date';
import { triggerFeedback } from '@/utils/feedback';
import { getEffectiveHabitTarget, getWaterPaceProgress } from '@/utils/selectors';
import { CareCardHeader } from './CareCardHeader';

export interface WaterGlassCardProps {
  habit: HabitConfig;
  log: DailyLog;
  dateKey: string;
  onAddWater: (dateKey: string, deltaLiters: number) => void;
  onSetWaterLiters: (
    dateKey: string,
    liters: number,
    options?: { withUndo?: boolean; label?: string }
  ) => void;
}

export function WaterGlassCard({
  habit,
  log,
  dateKey,
  onAddWater,
  onSetWaterLiters,
}: WaterGlassCardProps) {
  const clipId = useId();
  const waterL = Number(log.agua || 0);
  const waterTarget = getEffectiveHabitTarget(habit, log);
  const waterRatio = Math.max(0, Math.min(1, waterL / Math.max(0.25, waterTarget)));
  const remainingL = Math.max(0, Math.round((waterTarget - waterL) * 100) / 100);
  const cupsLeft = Math.max(0, Math.ceil((waterTarget - waterL) / 0.25));

  const isToday = dateKey === toDateKey(new Date());
  const pace = isToday ? getWaterPaceProgress() : null;

  // Coordenadas do interior do copo no viewBox 0 0 88 112
  const topY = 14;
  const bottomY = 102;
  const usableHeight = bottomY - topY;
  const fillHeight = waterRatio * usableHeight;
  const waterSurfaceY = bottomY - fillHeight;
  const paceY = pace ? bottomY - pace.ratio * usableHeight : null;
  const showPaceLine =
    pace !== null && paceY !== null && pace.ratio > 0.05 && pace.ratio < 0.98;

  const paceNote =
    pace && waterL < waterTarget
      ? pace.isEveningCutoff
        ? 'À noite, evite excessos para proteger seu sono'
        : pace.ratio > 0.05
          ? `Ritmo agora: ~${pace.expectedLiters(waterTarget).toFixed(2).replace('.', ',')} L`
          : null
      : null;

  const handleAddWater = (delta: number) => {
    const next = waterL + delta;
    triggerFeedback(waterL < waterTarget && next + 1e-6 >= waterTarget ? 'celebrate' : 'water');
    onAddWater(dateKey, delta);
  };

  return (
    <GlassPanel
      as="article"
      id="card-agua"
      className="p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4"
    >
      <CareCardHeader
        icon={<Droplets className="w-5 h-5" aria-hidden="true" />}
        iconBg="var(--accent-water)"
        title="Água"
        subtitle={`Meta de ${String(waterTarget).replace('.', ',')} litros${
          log.minimalMode ? ' (meta leve)' : ''
        }`}
        done={waterL >= waterTarget}
      />

      <div className="flex items-center gap-5 py-1">
        {/* Copo afunilado translúcido com clipPath e onda na superfície */}
        <svg
          viewBox="0 0 88 112"
          className="w-[72px] h-[92px] shrink-0"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={clipId}>
              <path d="M16 14 L72 14 L64 96 Q63 102 56 102 L32 102 Q25 102 24 96 Z" />
            </clipPath>
          </defs>

          {/* Interior translúcido */}
          <path
            d="M16 14 L72 14 L64 96 Q63 102 56 102 L32 102 Q25 102 24 96 Z"
            fill="var(--ring-track)"
            opacity="0.45"
          />

          {/* Líquido animado dentro do clipPath */}
          <g clipPath={`url(#${clipId})`}>
            <g
              style={{
                transform: `translateY(${waterSurfaceY}px)`,
                transition: 'transform 500ms cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            >
              {waterRatio > 0 ? (
                <>
                  <path
                    className="water-wave-anim"
                    d="M0 0 Q12 -4 24 0 T48 0 T72 0 T96 0 T120 0 T144 0 L144 100 L0 100 Z"
                    fill="var(--accent-water)"
                    opacity="0.88"
                  />
                  <path
                    d="M0 2 Q18 5 36 2 T72 2 T108 2 L108 100 L0 100 Z"
                    fill="var(--accent-water)"
                    opacity="0.35"
                  />
                </>
              ) : null}
            </g>
            {showPaceLine && paceY !== null ? (
              <line
                x1="14"
                x2="74"
                y1={paceY}
                y2={paceY}
                stroke="var(--text-main)"
                strokeOpacity="0.45"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
            ) : null}
          </g>

          {/* Marcações discretas de nível */}
          <g stroke="var(--text-subtle)" strokeWidth="1.2" strokeLinecap="round" opacity="0.55">
            <line x1="56" y1="36" x2="64" y2="36" />
            <line x1="54" y1="58" x2="62" y2="58" />
            <line x1="52" y1="80" x2="60" y2="80" />
          </g>

          {/* Brilho especular na borda esquerda */}
          <path
            d="M22 22 L28 92"
            stroke="rgba(255,255,255,0.48)"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Contorno elegante do copo */}
          <path
            d="M15 14 L23 96 Q24 103 32 103 L56 103 Q64 103 65 96 L73 14"
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <ellipse
            cx="44"
            cy="14"
            rx="29"
            ry="3.5"
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="1.6"
            opacity="0.7"
          />
        </svg>

        <div className="min-w-0">
          <div className="text-3xl font-extrabold tabular-nums">
            {waterL.toFixed(2).replace('.', ',')}{' '}
            <span className="text-sm font-semibold" style={{ color: 'var(--text-muted)' }}>
              litros
            </span>
          </div>
          <div className="text-xs mt-1 tabular-nums" style={{ color: 'var(--text-subtle)' }}>
            {remainingL > 0
              ? `Faltam ${remainingL.toFixed(2).replace('.', ',')} L (${cupsLeft} ${
                  cupsLeft === 1 ? 'copo' : 'copos'
                })`
              : 'Meta de água batida!'}
          </div>
          {paceNote ? (
            <div
              className="text-[11px] font-medium mt-1 leading-snug tabular-nums"
              style={{
                color: pace?.isEveningCutoff
                  ? 'color-mix(in srgb, #f59e0b 65%, var(--text-main))'
                  : 'var(--text-muted)',
              }}
            >
              {paceNote}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => handleAddWater(0.25)}
          className="px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer transition hover:brightness-105 active:scale-[0.97]"
          style={{ background: 'var(--accent-water)', color: 'var(--accent-ink)' }}
        >
          Beber um copo
        </button>
        <button
          type="button"
          onClick={() => handleAddWater(0.5)}
          className="glass-sub px-3 py-2 text-xs font-semibold hover:brightness-110 cursor-pointer"
        >
          +500 ml
        </button>
        <button
          type="button"
          onClick={() => {
            triggerFeedback('celebrate');
            onSetWaterLiters(dateKey, waterTarget, {
              withUndo: true,
              label: 'Meta de água preenchida!',
            });
          }}
          disabled={waterL >= waterTarget}
          className="glass-sub px-3 py-2 text-xs font-semibold hover:brightness-110 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          Encher tudo
        </button>
        <button
          type="button"
          onClick={() =>
            onSetWaterLiters(dateKey, 0, {
              withUndo: true,
              label: 'Água zerada.',
            })
          }
          disabled={waterL <= 0}
          className="glass-sub px-3 py-2 text-xs hover:brightness-110 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
        >
          Zerar
        </button>
      </div>
    </GlassPanel>
  );
}
