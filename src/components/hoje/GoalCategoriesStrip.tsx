import { HabitIcon } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import { CATEGORY_COLORS, CATEGORY_ICONS, GOAL_CATEGORIES } from '@/utils/constants';
import { getCategoryProgress } from '@/utils/selectors';

export function GoalCategoriesStrip() {
  const goals = usePlannerStore((s) => s.goals);
  const jumpToGoalCategory = usePlannerStore((s) => s.jumpToGoalCategory);

  return (
    <section
      aria-label="Categorias de metas 2027"
      className="grid grid-cols-6 lg:grid-cols-5 gap-2.5 sm:gap-3"
    >
      {GOAL_CATEGORIES.map((category, idx) => {
        const pct = getCategoryProgress(goals, category);
        const color = CATEGORY_COLORS[category];

        return (
          <button
            key={category}
            type="button"
            onClick={() => jumpToGoalCategory(category)}
            className={`glass-panel p-3 sm:p-3.5 text-left hover:brightness-105 transition cursor-pointer min-w-0 relative overflow-hidden flex flex-col justify-between gap-2.5 ${
              idx < 3 ? 'col-span-2 lg:col-span-1' : 'col-span-3 lg:col-span-1'
            }`}
          >
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 pointer-events-none transition-all duration-500"
              style={{
                height: `${pct}%`,
                background: `color-mix(in srgb, ${color} 20%, transparent)`,
              }}
            />

            <div className="relative z-10">
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm"
                style={{
                  background: color,
                  color: 'var(--cat-ink)',
                }}
              >
                <HabitIcon name={CATEGORY_ICONS[category]} className="w-4 h-4" />
              </div>
            </div>

            <div className="relative z-10 flex flex-col gap-1 min-w-0">
              <span className="text-xs sm:text-sm font-semibold leading-tight truncate">
                {category}
              </span>
              <span className="text-lg sm:text-xl font-extrabold tabular-nums leading-none">
                {pct}%
              </span>
            </div>
          </button>
        );
      })}
    </section>
  );
}
