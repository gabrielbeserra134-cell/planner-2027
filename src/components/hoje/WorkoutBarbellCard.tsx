import { Dumbbell } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import type { DailyLog, HabitConfig } from '@/types/planner';
import { WEEKDAY_LETTER } from '@/utils/constants';
import { addDays, getStartOfWeek, parseDateKey, toDateKey } from '@/utils/date';
import { countWeeklyWorkouts } from '@/utils/selectors';

export interface WorkoutBarbellCardProps {
  habit: HabitConfig;
  log: DailyLog;
  dateKey: string;
  dailyLogs: Record<string, DailyLog>;
  onToggleWorkout: (dateKey: string) => void;
}

export function WorkoutBarbellCard({
  habit,
  log,
  dateKey,
  dailyLogs,
  onToggleWorkout,
}: WorkoutBarbellCardProps) {
  const selectedDate = parseDateKey(dateKey);
  const wkStart = getStartOfWeek(selectedDate);
  const wkTreinos = countWeeklyWorkouts(dailyLogs, selectedDate);
  const wkTarget = Math.max(1, habit.target || 6);

  // Anilhas simétricas (3 pares progressivos até atingir a meta semanal)
  const ratio = Math.min(1, wkTreinos / wkTarget);
  const litPlates = Math.round(ratio * 3);

  const leftPlates = [
    { x: 18, y: 20, w: 9, h: 32, threshold: 3 },
    { x: 30, y: 15, w: 10, h: 42, threshold: 2 },
    { x: 43, y: 10, w: 11, h: 52, threshold: 1 },
  ];

  const rightPlates = [
    { x: 186, y: 10, w: 11, h: 52, threshold: 1 },
    { x: 200, y: 15, w: 10, h: 42, threshold: 2 },
    { x: 213, y: 20, w: 9, h: 32, threshold: 3 },
  ];

  return (
    <GlassPanel as="article" id="card-treino" className="p-5 flex flex-col justify-between gap-4">
      <div className="flex items-center gap-3">
        <div
          className="w-9 h-9 rounded-xl glass-sub flex items-center justify-center shrink-0"
          style={{ color: 'var(--accent-workout)' }}
        >
          <Dumbbell className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h3 className="font-bold text-base leading-tight">Treino</h3>
          <p className="text-xs tabular-nums" style={{ color: 'var(--text-subtle)' }}>
            Meta de {wkTarget}x na semana
          </p>
        </div>
      </div>

      {/* Haltere estilizado com anilhas progressivas + contador central */}
      <div className="flex flex-col items-center gap-1 py-0.5">
        <svg
          viewBox="0 0 240 72"
          className="w-full max-w-[240px] h-auto"
          aria-label={`Barra de treino: ${wkTreinos} de ${wkTarget} na semana`}
        >
          {/* Haste horizontal */}
          <rect
            x="8"
            y="33"
            width="224"
            height="6"
            rx="3"
            fill="var(--ring-track)"
          />
          <rect
            x="56"
            y="33"
            width="128"
            height="6"
            rx="3"
            fill={wkTreinos > 0 ? 'var(--accent-workout)' : 'var(--ring-track)'}
            opacity={wkTreinos > 0 ? 0.45 : 1}
          />

          {/* Anilhas esquerda e direita */}
          {[...leftPlates, ...rightPlates].map((plate, idx) => {
            const active = litPlates >= plate.threshold;
            return (
              <rect
                key={idx}
                x={plate.x}
                y={plate.y}
                width={plate.w}
                height={plate.h}
                rx="4"
                fill={active ? 'var(--accent-workout)' : 'var(--ring-track)'}
                stroke={active ? 'var(--accent-workout)' : 'var(--glass-border)'}
                strokeWidth="1"
                className="transition-all duration-300"
              />
            );
          })}

          {/* Badge central com contador */}
          <rect
            x="84"
            y="18"
            width="72"
            height="36"
            rx="12"
            fill="var(--modal-bg)"
            stroke="var(--glass-border)"
            strokeWidth="1.5"
          />
          <text
            x="120"
            y="41"
            textAnchor="middle"
            fill="var(--text-main)"
            fontSize="15"
            fontWeight="800"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {wkTreinos} de {wkTarget}
          </text>
        </svg>
      </div>

      <div className="flex justify-center gap-1.5" role="group" aria-label="Treinos da semana">
        {WEEKDAY_LETTER.map((letter, idx) => {
          const dk = toDateKey(addDays(wkStart, idx));
          const done = Boolean(dailyLogs[dk]?.treino);
          const isSelected = dk === dateKey;

          return (
            <button
              key={dk}
              type="button"
              onClick={() => onToggleWorkout(dk)}
              aria-pressed={done}
              aria-label={`Alternar treino de ${dk}`}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-bold transition cursor-pointer"
              style={{
                background: done ? 'var(--accent-workout)' : 'var(--ring-track)',
                color: done ? 'var(--accent-ink)' : 'var(--text-subtle)',
                boxShadow: isSelected ? '0 0 0 2px var(--focus-ring)' : undefined,
              }}
            >
              {letter}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onToggleWorkout(dateKey)}
        className={`w-full py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
          log.treino ? 'glass-sub hover:brightness-110' : 'hover:brightness-105 active:scale-[0.98]'
        }`}
        style={
          log.treino
            ? undefined
            : { background: 'var(--accent-workout)', color: 'var(--accent-ink)' }
        }
      >
        {log.treino ? 'Desmarcar treino de hoje' : 'Treinei hoje'}
      </button>
    </GlassPanel>
  );
}
