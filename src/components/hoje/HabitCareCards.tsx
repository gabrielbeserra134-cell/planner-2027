import { BatteryLow, Flag, Flame, Smile, Sparkles, Zap } from 'lucide-react';
import { CheckCircle, GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { DailyLog, EnergyLevel, GoalItem, HabitConfig, MoodId } from '@/types/planner';
import { MOODS, WEEKDAY_LETTER } from '@/utils/constants';
import { addDays, getStartOfWeek, parseDateKey, toDateKey } from '@/utils/date';
import { triggerFeedback } from '@/utils/feedback';
import { getDefaultDailyLog, isHabitDone } from '@/utils/selectors';
import { CareCardHeader } from './CareCardHeader';
import { NoSugarCard } from './NoSugarCard';
import { ReadingBookCard } from './ReadingBookCard';
import { SleepClockCard } from './SleepClockCard';
import { SupplementsCard } from './SupplementsCard';
import { WaterGlassCard } from './WaterGlassCard';
import { WorkoutBarbellCard } from './WorkoutBarbellCard';

const MOOD_BAR_HEIGHTS: Record<number, number> = {
  1: 12,
  2: 18,
  3: 24,
  4: 32,
  5: 40,
};

function getMoodBarColor(score: number): string {
  if (score >= 4) return 'var(--accent-mood)';
  if (score === 3) return 'color-mix(in srgb, var(--accent-mood) 60%, var(--accent-sleep))';
  return 'var(--accent-sleep)';
}

const ENERGY_OPTIONS: ReadonlyArray<{
  id: EnergyLevel;
  label: string;
  icon: typeof BatteryLow;
}> = [
  { id: 'baixa', label: 'Baixa', icon: BatteryLow },
  { id: 'media', label: 'Média', icon: Zap },
  { id: 'alta', label: 'Alta', icon: Flame },
];

interface MoodCardProps {
  log: DailyLog;
  dateKey: string;
  dailyLogs: Record<string, DailyLog>;
  onSelectMood: (dateKey: string, mood: MoodId | null) => void;
  onSelectEnergy: (dateKey: string, energy: EnergyLevel | null) => void;
}

function MoodCard({ log, dateKey, dailyLogs, onSelectMood, onSelectEnergy }: MoodCardProps) {
  const selectedMood = MOODS.find((m) => m.id === log.humor);
  const wkStart = getStartOfWeek(parseDateKey(dateKey));

  return (
    <GlassPanel
      as="article"
      id="card-humor"
      className="p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4"
    >
      <CareCardHeader
        icon={<Smile className="w-5 h-5" aria-hidden="true" />}
        iconBg="var(--accent-mood)"
        title="Humor"
        subtitle={selectedMood ? `Hoje: ${selectedMood.label}` : 'Como foi até agora?'}
        done={Boolean(log.humor)}
      />

      <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Humor do dia">
        {MOODS.map((mood) => {
          const selected = log.humor === mood.id;
          return (
            <button
              key={mood.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => {
                triggerFeedback(selected ? 'uncheck' : 'check');
                onSelectMood(dateKey, selected ? null : mood.id);
              }}
              className="flex flex-col items-center gap-1.5 py-1 transition cursor-pointer bg-transparent border-0 text-inherit active:scale-[0.96]"
            >
              <span
                className="w-11 h-11 rounded-full flex items-center justify-center transition-all"
                style={
                  selected
                    ? {
                        background: 'var(--accent-mood)',
                        color: 'var(--accent-ink)',
                        boxShadow: '0 0 0 2px var(--focus-ring)',
                      }
                    : {
                        background: 'var(--ring-track)',
                        color: 'var(--text-main)',
                      }
                }
              >
                <span className="text-xl leading-none" aria-hidden="true">
                  {mood.emoji}
                </span>
              </span>
              <span
                className="text-[11px] font-semibold truncate max-w-full"
                style={{ color: selected ? 'var(--text-main)' : 'var(--text-muted)' }}
              >
                {mood.label}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="pt-3 border-t flex flex-col gap-2"
        style={{ borderColor: 'var(--glass-border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold" style={{ color: 'var(--text-subtle)' }}>
            Energia física
          </span>
          {log.energia ? (
            <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
              {ENERGY_OPTIONS.find((opt) => opt.id === log.energia)?.label}
            </span>
          ) : null}
        </div>
        <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Energia física do dia">
          {ENERGY_OPTIONS.map(({ id, label, icon: Icon }) => {
            const active = log.energia === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  triggerFeedback(active ? 'uncheck' : 'check');
                  onSelectEnergy(dateKey, active ? null : id);
                }}
                className="px-2 py-1.5 rounded-full border text-xs font-semibold flex items-center justify-center gap-1 min-w-0 transition cursor-pointer hover:brightness-105 active:scale-[0.97]"
                style={
                  active
                    ? {
                        background: 'var(--accent-mood)',
                        borderColor: 'var(--accent-mood)',
                        color: 'var(--accent-ink)',
                      }
                    : {
                        background: 'var(--sub-bg)',
                        borderColor: 'var(--glass-border)',
                        color: 'var(--text-main)',
                      }
                }
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        className="pt-3.5 border-t grid grid-cols-7 gap-2"
        style={{ borderColor: 'var(--glass-border)' }}
        aria-label="Evolução do humor na semana"
      >
        {WEEKDAY_LETTER.map((letter, idx) => {
          const dk = toDateKey(addDays(wkStart, idx));
          const dayMoodId = dailyLogs[dk]?.humor;
          const dayMood = dayMoodId ? MOODS.find((m) => m.id === dayMoodId) : undefined;
          const isSelected = dk === dateKey;

          return (
            <div key={dk} className="flex flex-col items-center gap-1.5">
              <div className="h-11 w-full flex items-end justify-center">
                {dayMood ? (
                  <span
                    title={`${dk}: ${dayMood.label}`}
                    className="w-full max-w-[28px] rounded-md transition-all duration-300"
                    style={{
                      height: `${MOOD_BAR_HEIGHTS[dayMood.score] ?? 20}px`,
                      background: getMoodBarColor(dayMood.score),
                      boxShadow: isSelected ? '0 0 0 1.5px var(--focus-ring)' : undefined,
                    }}
                  />
                ) : (
                  <span
                    title={`${dk}: sem registro`}
                    className="w-full max-w-[26px] h-[3px] rounded-full"
                    style={{ background: 'var(--ring-track)' }}
                  />
                )}
              </div>
              <span
                className="text-[11px] font-bold leading-none"
                style={{ color: isSelected ? 'var(--text-main)' : 'var(--text-subtle)' }}
              >
                {letter}
              </span>
            </div>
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
    <GlassPanel as="article" className="p-4 sm:p-5 flex flex-col gap-3">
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
                <div className="text-xs font-medium whitespace-normal break-words leading-snug">
                  {item.text}
                </div>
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
    <GlassPanel as="article" className="p-4 sm:p-5 flex flex-col gap-3">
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

  const sleepStepMins = usePlannerStore((s) => (s.settings.sleepStepMins === 15 ? 15 : 10));
  const adjustSleep = usePlannerStore((s) => s.adjustSleep);
  const setSleepTimes = usePlannerStore((s) => s.setSleepTimes);
  const addWater = usePlannerStore((s) => s.addWater);
  const setWaterLiters = usePlannerStore((s) => s.setWaterLiters);
  const toggleWorkout = usePlannerStore((s) => s.toggleWorkout);
  const toggleSupplementForDay = usePlannerStore((s) => s.toggleSupplementForDay);
  const markSupplementsByShift = usePlannerStore((s) => s.markSupplementsByShift);
  const toggleNoSugarOk = usePlannerStore((s) => s.toggleNoSugarOk);
  const markNoSugarBroke = usePlannerStore((s) => s.markNoSugarBroke);
  const setMood = usePlannerStore((s) => s.setMood);
  const setEnergy = usePlannerStore((s) => s.setEnergy);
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

  const handleToggleWorkout = (dateKey: string) => {
    toggleWorkout(dateKey);
  };

  const handleAddReading = (dateKey: string, deltaPages: number) => {
    addReading(dateKey, deltaPages);
  };

  const handleSetMood = (dateKey: string, mood: MoodId | null) => {
    setMood(dateKey, mood);
  };

  const handleToggleNoSugarOk = (dateKey: string) => {
    toggleNoSugarOk(dateKey);
  };

  const handleToggleCustomHabit = (dateKey: string, habitId: string) => {
    toggleCustomHabit(dateKey, habitId);
  };

  return (
    <section
      aria-label="Cuidados do dia"
      className="stagger-children grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-5"
    >
      {sonoHabit ? (
        <SleepClockCard
          habit={sonoHabit}
          log={log}
          dateKey={selectedDateKey}
          dailyLogs={dailyLogs}
          sleepStepMins={sleepStepMins}
          onAdjustSleep={adjustSleep}
          onSetSleepTimes={setSleepTimes}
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
          onToggleWorkout={handleToggleWorkout}
        />
      ) : null}

      {supHabit ? (
        <SupplementsCard
          supplements={supplements}
          log={log}
          dateKey={selectedDateKey}
          onToggleSupplement={toggleSupplementForDay}
          onMarkShift={markSupplementsByShift}
        />
      ) : null}

      {noSugarHabit ? (
        <NoSugarCard
          dailyLogs={dailyLogs}
          dateKey={selectedDateKey}
          storedBestRecord={noSugarBestRecord}
          onToggleOk={handleToggleNoSugarOk}
          onMarkBroke={markNoSugarBroke}
        />
      ) : null}

      {humorHabit ? (
        <MoodCard
          log={log}
          dateKey={selectedDateKey}
          dailyLogs={dailyLogs}
          onSelectMood={handleSetMood}
          onSelectEnergy={setEnergy}
        />
      ) : null}

      {leituraHabit ? (
        <ReadingBookCard
          habit={leituraHabit}
          log={log}
          dateKey={selectedDateKey}
          dailyLogs={dailyLogs}
          onAddReading={handleAddReading}
        />
      ) : null}

      <NextStepsCard goals={goals} onCompleteStep={handleCompleteStep} />

      <ExtraHabitsCard
        extraHabits={extraHabits}
        log={log}
        dateKey={selectedDateKey}
        onToggleExtra={handleToggleCustomHabit}
        onAdjustExtraNumber={adjustCustomHabitNumber}
      />
    </section>
  );
}
