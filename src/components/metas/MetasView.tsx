import { useMemo, useState } from 'react';
import { Plus, Target } from 'lucide-react';
import { GlassPanel, HabitIcon } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { GoalCategory, GoalItem } from '@/types/planner';
import { CATEGORY_COLORS, CATEGORY_ICONS, GOAL_CATEGORIES } from '@/utils/constants';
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
  const [editingGoal, setEditingGoal] = useState<GoalItem | null>(null);

  const completedCount = useMemo(
    () => goals.filter((goal) => getGoalProgress(goal) === 100).length,
    [goals]
  );

  const overallProgress = useMemo(() => {
    if (!goals.length) return 0;
    return Math.round(goals.reduce((sum, g) => sum + getGoalProgress(g), 0) / goals.length);
  }, [goals]);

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

  const handleOpenCreateModal = () => {
    setEditingGoal(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (goal: GoalItem) => {
    setEditingGoal(goal);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingGoal(null);
  };

  const defaultModalCategory: GoalCategory =
    selectedGoalCategory === 'Todas' ? 'Saúde' : selectedGoalCategory;

  return (
    <div className="flex flex-col gap-3.5 sm:gap-5 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Metas 2027</h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-xs sm:text-sm tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {goals.length} {goals.length === 1 ? 'meta' : 'metas'} no ano, {completedCount}{' '}
              {completedCount === 1 ? 'completa' : 'completas'}.
            </p>
            {goals.length > 0 ? (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-bold tabular-nums px-2.5 py-0.5 rounded-full glass-sub"
                style={{ color: 'var(--accent)' }}
              >
                <Target className="w-3 h-3" aria-hidden="true" />
                {overallProgress}% geral
              </span>
            ) : null}
          </div>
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
            onClick={handleOpenCreateModal}
            className="btn-accent px-4 py-2 text-xs sm:text-sm inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Nova meta
          </button>
        </div>
      </div>

      <div className="grid grid-cols-6 lg:grid-cols-5 gap-2.5 sm:gap-3">
        {GOAL_CATEGORIES.map((category, idx) => {
          const pct = getCategoryProgress(goals, category);
          const active = selectedGoalCategory === category;
          const catColor = CATEGORY_COLORS[category];

          return (
            <button
              key={category}
              type="button"
              aria-pressed={active}
              onClick={() => handleToggleCategory(category)}
              className={`glass-panel p-3 sm:p-3.5 text-left transition cursor-pointer hover:brightness-110 min-w-0 relative overflow-hidden flex flex-col justify-between gap-2.5 ${
                idx < 3 ? 'col-span-2 lg:col-span-1' : 'col-span-3 lg:col-span-1'
              }`}
              style={
                active
                  ? {
                      borderColor: catColor,
                      boxShadow: `0 0 0 2px ${catColor}, var(--card-shadow)`,
                    }
                  : undefined
              }
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 pointer-events-none transition-all duration-500"
                style={{
                  height: `${pct}%`,
                  background: `color-mix(in srgb, ${catColor} 20%, transparent)`,
                }}
              />

              <div className="relative z-10">
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm"
                  style={{
                    background: catColor,
                    color: 'var(--cat-ink)',
                  }}
                >
                  <HabitIcon name={CATEGORY_ICONS[category]} className="w-4 h-4" />
                </div>
              </div>

              <div className="relative z-10 flex flex-col gap-1 min-w-0">
                <span className="text-xs sm:text-sm font-semibold truncate">{category}</span>
                <span className="text-lg sm:text-xl font-extrabold tabular-nums leading-none">
                  {pct}%
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {visibleGoals.length > 0 ? (
        <div className="stagger-children grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
          {visibleGoals.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onEdit={handleOpenEditModal}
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
            onClick={handleOpenCreateModal}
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
        editingGoal={editingGoal}
        onClose={handleCloseModal}
      />
    </div>
  );
}
