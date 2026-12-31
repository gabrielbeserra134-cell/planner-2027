import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { GlassPanel, HabitIcon } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { GoalCategory } from '@/types/planner';
import { CATEGORY_ICONS, GOAL_CATEGORIES } from '@/utils/constants';
import { getCategoryProgress, getGoalProgress } from '@/utils/selectors';
import { GoalCard } from './GoalCard';
import { ModalNovaMeta } from './ModalNovaMeta';

export function MetasView() {
  const goals = usePlannerStore((s) => s.goals);
  const selectedGoalCategory = usePlannerStore((s) => s.selectedGoalCategory);
  const setSelectedGoalCategory = usePlannerStore((s) => s.setSelectedGoalCategory);
  const deleteGoal = usePlannerStore((s) => s.deleteGoal);
  const toggleGoalStep = usePlannerStore((s) => s.toggleGoalStep);
  const addGoalStep = usePlannerStore((s) => s.addGoalStep);
  const updateGoalStep = usePlannerStore((s) => s.updateGoalStep);
  const deleteGoalStep = usePlannerStore((s) => s.deleteGoalStep);
  const adjustGoalQuantity = usePlannerStore((s) => s.adjustGoalQuantity);

  const [isModalOpen, setIsModalOpen] = useState(false);

  const completedCount = useMemo(
    () => goals.filter((goal) => getGoalProgress(goal) === 100).length,
    [goals]
  );

  const visibleGoals = useMemo(
    () =>
      selectedGoalCategory === 'Todas'
        ? goals
        : goals.filter((goal) => goal.category === selectedGoalCategory),
    [goals, selectedGoalCategory]
  );

  const handleToggleCategory = (category: GoalCategory) => {
    setSelectedGoalCategory(selectedGoalCategory === category ? 'Todas' : category);
  };

  const defaultModalCategory: GoalCategory =
    selectedGoalCategory === 'Todas' ? 'Saúde' : selectedGoalCategory;

  return (
    <div className="flex flex-col gap-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Metas 2027</h1>
          <p className="text-xs sm:text-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
            {goals.length} {goals.length === 1 ? 'meta' : 'metas'} no ano, {completedCount}{' '}
            {completedCount === 1 ? 'completa' : 'completas'}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedGoalCategory !== 'Todas' ? (
            <button
              type="button"
              onClick={() => setSelectedGoalCategory('Todas')}
              className="glass-sub px-3 py-2 text-xs font-semibold cursor-pointer hover:brightness-110"
            >
              Todas
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="btn-accent px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Nova meta
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {GOAL_CATEGORIES.map((category) => {
          const pct = getCategoryProgress(goals, category);
          const active = selectedGoalCategory === category;

          return (
            <button
              key={category}
              type="button"
              aria-pressed={active}
              onClick={() => handleToggleCategory(category)}
              className="glass-panel p-3.5 text-left transition cursor-pointer hover:brightness-110 min-w-0"
              style={
                active
                  ? {
                      borderColor: 'var(--accent)',
                      boxShadow: '0 0 0 2px var(--accent), var(--card-shadow)',
                    }
                  : undefined
              }
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="flex items-center gap-2 text-xs font-semibold min-w-0">
                  <HabitIcon
                    name={CATEGORY_ICONS[category]}
                    className="w-4 h-4 flex-shrink-0"
                    style={{ color: 'var(--accent)' }}
                  />
                  <span className="truncate">{category}</span>
                </span>
                <span className="text-xs font-bold tabular-nums flex-shrink-0">{pct}%</span>
              </div>

              <div
                className="h-1.5 rounded-full overflow-hidden"
                style={{ background: 'var(--ring-track)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%`, background: 'var(--accent)' }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {visibleGoals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {visibleGoals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onDelete={deleteGoal}
              onToggleStep={toggleGoalStep}
              onAddStep={addGoalStep}
              onUpdateStep={updateGoalStep}
              onDeleteStep={deleteGoalStep}
              onAdjustQuantity={adjustGoalQuantity}
            />
          ))}
        </div>
      ) : (
        <GlassPanel as="section" className="p-8 text-center flex flex-col items-center gap-3">
          <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
            {selectedGoalCategory === 'Todas'
              ? 'Você ainda não cadastrou metas para 2027.'
              : `Nenhuma meta cadastrada em ${selectedGoalCategory} ainda.`}
          </p>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="btn-accent px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Criar primeira meta
          </button>
        </GlassPanel>
      )}

      <ModalNovaMeta
        open={isModalOpen}
        defaultCategory={defaultModalCategory}
        onClose={() => setIsModalOpen(false)}
      />
    </div>
  );
}
