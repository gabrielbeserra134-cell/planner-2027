import { useMemo } from 'react';
import { PieChart } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import { CATEGORY_COLORS, GOAL_CATEGORIES } from '@/utils/constants';
import { getCategoryProgress } from '@/utils/selectors';

export function LifeBalanceChart() {
  const goals = usePlannerStore((s) => s.goals);
  const jumpToGoalCategory = usePlannerStore((s) => s.jumpToGoalCategory);

  const items = useMemo(
    () =>
      GOAL_CATEGORIES.map((category) => ({
        category,
        pct: getCategoryProgress(goals, category),
        color: CATEGORY_COLORS[category],
      })),
    [goals]
  );

  const totalPct = useMemo(() => items.reduce((sum, it) => sum + it.pct, 0), [items]);
  const avgPct = Math.round(totalPct / GOAL_CATEGORIES.length);
  const lowest = useMemo(
    () => [...items].sort((a, b) => a.pct - b.pct)[0],
    [items]
  );

  const size = 152;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;
  const gap = 5;

  // Se todas as áreas estiverem em 0%, exibe 5 arcos neutros iguais para manter a leitura visual.
  const hasProgress = totalPct > 0;
  let runningOffset = 0;

  return (
    <GlassPanel as="section" className="p-5 flex flex-col justify-between gap-4 min-w-0 h-full">
      <div className="flex items-start gap-2.5">
        <div
          className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
          style={{ color: 'var(--accent)' }}
        >
          <PieChart className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 className="font-bold text-base leading-tight">Equilíbrio das 5 áreas</h2>
          <p className="text-xs leading-snug" style={{ color: 'var(--text-subtle)' }}>
            Distribuição do avanço nas suas metas de 2027
          </p>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div className="relative w-[152px] h-[152px] shrink-0">
          <svg
            width={size}
            height={size}
            viewBox={`0 0 ${size} ${size}`}
            className="-rotate-90"
            role="img"
            aria-label={`Equilíbrio médio das 5 áreas: ${avgPct}%`}
          >
            <circle
              cx={center}
              cy={center}
              r={radius}
              fill="none"
              stroke="var(--ring-track)"
              strokeWidth={strokeWidth}
            />

            {items.map((item) => {
              const weight = hasProgress ? item.pct / totalPct : 1 / items.length;
              const rawLen = weight * circumference;
              if (rawLen <= 0.5) return null;
              const visibleLen = Math.max(2, rawLen - gap);
              const dashOffset = -runningOffset;
              runningOffset += rawLen;

              return (
                <circle
                  key={item.category}
                  cx={center}
                  cy={center}
                  r={radius}
                  fill="none"
                  stroke={hasProgress ? item.color : 'var(--ring-track)'}
                  strokeWidth={strokeWidth}
                  strokeLinecap="butt"
                  strokeDasharray={`${visibleLen} ${circumference - visibleLen}`}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-500"
                  opacity={hasProgress ? 1 : 0.7}
                />
              );
            })}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
            <span className="text-2xl font-extrabold tabular-nums leading-none">{avgPct}%</span>
            <span
              className="text-[11px] font-medium mt-1"
              style={{ color: 'var(--text-subtle)' }}
            >
              equilíbrio
            </span>
          </div>
        </div>

        <div className="flex-1 w-full flex flex-col gap-2 min-w-0">
          {items.map((item) => (
            <button
              key={item.category}
              type="button"
              onClick={() => jumpToGoalCategory(item.category)}
              className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl glass-sub hover:brightness-110 transition cursor-pointer text-left min-w-0"
            >
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ background: item.color }}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold truncate w-[68px] shrink-0">
                {item.category}
              </span>
              <span
                className="flex-1 h-1.5 rounded-full overflow-hidden min-w-[32px]"
                style={{ background: 'var(--ring-track)' }}
                aria-hidden="true"
              >
                <span
                  className="block h-full rounded-full transition-all duration-500"
                  style={{ width: `${item.pct}%`, background: item.color }}
                />
              </span>
              <span className="text-xs font-extrabold tabular-nums shrink-0 w-9 text-right">
                {item.pct}%
              </span>
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {!hasProgress
          ? 'Dê o primeiro passo em qualquer meta de 2027 para acender o seu gráfico de equilíbrio.'
          : lowest && lowest.pct < avgPct - 10
            ? `Área que merece mais carinho agora: ${lowest.category} (${lowest.pct}%).`
            : 'Todas as 5 áreas estão caminhando em bom equilíbrio!'}
      </p>
    </GlassPanel>
  );
}
