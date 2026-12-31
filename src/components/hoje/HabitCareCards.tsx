import { Flag, Smile, Sparkles } from 'lucide-react';
import { CheckCircle, GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { DailyLog, GoalItem, HabitConfig, MoodId } from '@/types/planner';
import { MOODS } from '@/utils/constants';
import { getDefaultDailyLog, isHabitDone } from '@/utils/selectors';
import { NoSugarCard } from './NoSugarCard';
import { ReadingBookCard } from './ReadingBookCard';
import { SleepClockCard } from './SleepClockCard';
import { SupplementsCard } from './SupplementsCard';
import { WaterGlassCard } from './WaterGlassCard';
import { WorkoutBarbellCard } from './WorkoutBarbellCard';

interface MoodCardProps {
  log: DailyLog;
  dateKey: string;
  onSelectMood: (dateKey: string, mood: MoodId | null) => void;
}

function MoodCard({ log, dateKey, onSelectMood }: MoodCardProps) {
  return (
    <GlassPanel as="article" id="card-humor" className="p-5 flex flex-col justify-between gap-4">
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
          style={{ color: 'var(--accent-mood)' }}
        >
          <Smile className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-base leading-tight">Humor</h3>
          <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
            Como você está hoje?
          </p>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Humor do dia">
        {MOODS.map((mood) => {
          const selected = log.humor === mood.id;
          return (
            <button
              key={mood.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelectMood(dateKey, selected ? null : mood.id)}
              className={`flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl transition cursor-pointer ${
                selected ? 'scale-[1.03]' : 'glass-sub hover:brightness-110'
              }`}
              style={
                selected
                  ? {
                      background: 'var(--accent-mood)',
                      color: 'var(--accent-ink)',
                      boxShadow: '0 0 0 2px var(--focus-ring)',
                    }
                  : undefined
              }
            >
              <span className="text-lg leading-none" aria-hidden="true">
                {mood.emoji}
              </span>
              <span className="text-[10px] font-semibold truncate max-w-full">{mood.label}</span>
            </button>
          );
        })}
      </div>
    </GlassPanel>
  );
}

interface NextStepsCardProps {
  goals: GoalItem[];
  onCompleteStep: (goalId: string, stepId: string) => void;
}

function NextStepsCard({ goals, onCompleteStep }: NextStepsCardProps) {
  const nextSteps: Array<{ gid: string; sid: string; text: string; goalTitle: string }> = [];

  for (const goal of goals) {
    if (goal.type !== 'quantity') {
      const pendingStep = goal.steps?.find((s) => !s.done);
      if (pendingStep) {
        nextSteps.push({
          gid: goal.id,
          sid: pendingStep.id,
          text: pendingStep.text,
          goalTitle: goal.title,
        });
      }
    }
  }

  const visibleSteps = nextSteps.slice(0, 3);

  return (
    <GlassPanel as="article" className="p-5 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
          style={{ color: 'var(--accent)' }}
        >
          <Flag className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-base leading-tight">Próximos passos</h3>
          <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
            Das suas metas de 2027
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {visibleSteps.length > 0 ? (
          visibleSteps.map((item) => (
            <div
              key={`${item.gid}-${item.sid}`}
              className="flex items-start gap-2.5 glass-sub px-3 py-2"
            >
              <CheckCircle
                size="sm"
                checked={false}
                onClick={() => onCompleteStep(item.gid, item.sid)}
                aria-label={`Concluir passo "${item.text}"`}
                className="mt-0.5"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium truncate">{item.text}</div>
                <div className="text-[10px] truncate" style={{ color: 'var(--text-subtle)' }}>
                  {item.goalTitle}
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="text-xs py-2" style={{ color: 'var(--text-subtle)' }}>
            Todos os passos pendentes foram concluídos!
          </div>
        )}
      </div>
    </GlassPanel>
  );
}

interface ExtraHabitsCardProps {
  extraHabits: HabitConfig[];
  log: DailyLog;
  dateKey: string;
  onToggleExtra: (dateKey: string, habitId: string) => void;
  onAdjustExtraNumber: (dateKey: string, habitId: string, delta: number) => void;
}

function ExtraHabitsCard({
  extraHabits,
  log,
  dateKey,
  onToggleExtra,
  onAdjustExtraNumber,
}: ExtraHabitsCardProps) {
  if (!extraHabits.length) return null;

  return (
    <GlassPanel as="article" className="p-5 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
          style={{ color: 'var(--accent)' }}
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-base leading-tight">Meus hábitos</h3>
          <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>
            Adicionados por você
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {extraHabits.map((habit) => {
          const done = isHabitDone(habit, log);
          const currentVal = Number(log[habit.id] || 0);

          return (
            <div
              key={habit.id}
              id={`card-${habit.id}`}
              className="flex items-center justify-between gap-2 glass-sub px-3 py-2.5"
            >
              <div className="text-xs font-semibold truncate min-w-0">{habit.name}</div>
              {habit.type === 'toggle' ? (
                <CheckCircle
                  checked={done}
                  onClick={() => onToggleExtra(dateKey, habit.id)}
                  aria-label={`Alternar hábito ${habit.name}`}
                />
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAdjustExtraNumber(dateKey, habit.id, -1)}
                    disabled={currentVal <= 0}
                    aria-label={`Diminuir ${habit.name}`}
                    className="w-6 h-6 rounded glass-sub text-xs font-bold flex items-center justify-center hover:brightness-110 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    −
                  </button>
                  <span className="text-xs font-bold tabular-nums">
                    {currentVal}/{habit.target} {habit.unit}
                  </span>
                  <button
                    type="button"
                    onClick={() => onAdjustExtraNumber(dateKey, habit.id, 1)}
                    aria-label={`Aumentar ${habit.name}`}
                    className="w-6 h-6 rounded glass-sub text-xs font-bold flex items-center justify-center hover:brightness-110 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </GlassPanel>
  );
}

export function HabitCareCards() {
  const selectedDateKey = usePlannerStore((s) => s.selectedDateKey);
  const habits = usePlannerStore((s) => s.habits);
  const supplements = usePlannerStore((s) => s.supplements);
  const noSugarBestRecord = usePlannerStore((s) => s.noSugarBestRecord);
  const dailyLogs = usePlannerStore((s) => s.dailyLogs);
  const goals = usePlannerStore((s) => s.goals);

  const adjustSleep = usePlannerStore((s) => s.adjustSleep);
  const addWater = usePlannerStore((s) => s.addWater);
  const setWaterLiters = usePlannerStore((s) => s.setWaterLiters);
  const toggleWorkout = usePlannerStore((s) => s.toggleWorkout);
  const toggleSupplementForDay = usePlannerStore((s) => s.toggleSupplementForDay);
  const toggleNoSugarOk = usePlannerStore((s) => s.toggleNoSugarOk);
  const markNoSugarBroke = usePlannerStore((s) => s.markNoSugarBroke);
  const setMood = usePlannerStore((s) => s.setMood);
  const addReading = usePlannerStore((s) => s.addReading);
  const toggleGoalStep = usePlannerStore((s) => s.toggleGoalStep);
  const toggleCustomHabit = usePlannerStore((s) => s.toggleCustomHabit);
  const adjustCustomHabitNumber = usePlannerStore((s) => s.adjustCustomHabitNumber);
  const showToast = usePlannerStore((s) => s.showToast);

  const activeHabits = habits.filter((h) => h.active);
  const log = dailyLogs[selectedDateKey]
    ? { ...getDefaultDailyLog(), ...dailyLogs[selectedDateKey] }
    : getDefaultDailyLog();

  const sonoHabit = activeHabits.find((h) => h.id === 'sono');
  const aguaHabit = activeHabits.find((h) => h.id === 'agua');
  const treinoHabit = activeHabits.find((h) => h.id === 'treino');
  const supHabit = activeHabits.find((h) => h.id === 'suplementos');
  const noSugarHabit = activeHabits.find((h) => h.id === 'sem_acucar');
  const humorHabit = activeHabits.find((h) => h.id === 'humor');
  const leituraHabit = activeHabits.find((h) => h.id === 'leitura');
  const extraHabits = activeHabits.filter((h) => !h.builtin);

  const handleCompleteStep = (goalId: string, stepId: string) => {
    toggleGoalStep(goalId, stepId);
    showToast('Passo concluído!');
  };

  return (
    <section
      aria-label="Cuidados do dia"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
    >
      {sonoHabit ? (
        <SleepClockCard
          habit={sonoHabit}
          log={log}
          dateKey={selectedDateKey}
          onAdjustSleep={adjustSleep}
        />
      ) : null}

      {aguaHabit ? (
        <WaterGlassCard
          habit={aguaHabit}
          log={log}
          dateKey={selectedDateKey}
          onAddWater={addWater}
          onSetWaterLiters={setWaterLiters}
        />
      ) : null}

      {treinoHabit ? (
        <WorkoutBarbellCard
          habit={treinoHabit}
          log={log}
          dateKey={selectedDateKey}
          dailyLogs={dailyLogs}
          onToggleWorkout={toggleWorkout}
        />
      ) : null}

      {supHabit ? (
        <SupplementsCard
          supplements={supplements}
          log={log}
          dateKey={selectedDateKey}
          onToggleSupplement={toggleSupplementForDay}
        />
      ) : null}

      {noSugarHabit ? (
        <NoSugarCard
          dailyLogs={dailyLogs}
          dateKey={selectedDateKey}
          storedBestRecord={noSugarBestRecord}
          onToggleOk={toggleNoSugarOk}
          onMarkBroke={markNoSugarBroke}
        />
      ) : null}

      {humorHabit ? (
        <MoodCard log={log} dateKey={selectedDateKey} onSelectMood={setMood} />
      ) : null}

      {leituraHabit ? (
        <ReadingBookCard
          habit={leituraHabit}
          log={log}
          dateKey={selectedDateKey}
          dailyLogs={dailyLogs}
          onAddReading={addReading}
        />
      ) : null}

      <NextStepsCard goals={goals} onCompleteStep={handleCompleteStep} />

      <ExtraHabitsCard
        extraHabits={extraHabits}
        log={log}
        dateKey={selectedDateKey}
        onToggleExtra={toggleCustomHabit}
        onAdjustExtraNumber={adjustCustomHabitNumber}
      />
    </section>
  );
}
