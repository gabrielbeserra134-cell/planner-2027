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
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
    >
      {GOAL_CATEGORIES.map((category) => {
        const pct = getCategoryProgress(goals, category);
        const color = CATEGORY_COLORS[category];

        return (
          <button
            key={category}
            type="button"
            onClick={() => jumpToGoalCategory(category)}
            className="glass-panel px-3.5 py-3 flex flex-col gap-2 text-left hover:brightness-105 transition cursor-pointer min-w-0"
          >
            <div className="flex items-center justify-between gap-2 w-full min-w-0">
              <span className="flex items-center gap-2 text-xs font-semibold truncate min-w-0">
                <HabitIcon
                  name={CATEGORY_ICONS[category]}
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color }}
                />
                <span className="truncate">{category}</span>
              </span>
              <span className="text-xs font-bold tabular-nums shrink-0">{pct}%</span>
            </div>

            <div
              className="h-1.5 w-full rounded-full overflow-hidden"
              style={{ background: 'var(--ring-track)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, background: color }}
              />
            </div>
          </button>
        );
      })}
    </section>
  );
}
