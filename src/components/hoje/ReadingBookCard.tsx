import { useId } from 'react';
import { BookOpen } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import type { DailyLog, HabitConfig } from '@/types/planner';
import { getLast7ReadingDays } from '@/utils/selectors';
import { triggerFeedback } from '@/utils/feedback';
import { CareCardHeader } from './CareCardHeader';

export interface ReadingBookCardProps {
  habit: HabitConfig;
  log: DailyLog;
  dateKey: string;
  dailyLogs: Record<string, DailyLog>;
  onAddReading: (dateKey: string, deltaPages: number) => void;
}

export function ReadingBookCard({
  habit,
  log,
  dateKey,
  dailyLogs,
  onAddReading,
}: ReadingBookCardProps) {
  const clipId = useId();
  const pages = Number(log.leitura || 0);
  const targetPages = Math.max(1, habit.target || 20);
  const left = Math.max(0, targetPages - pages);
  const ratio = Math.min(1, pages / targetPages);
  const rhythmDots = getLast7ReadingDays(dailyLogs, dateKey, targetPages);

  const handleDelta = (delta: number) => {
    if (delta < 0) {
      triggerFeedback('uncheck');
    } else if (pages < targetPages && pages + delta >= targetPages) {
      triggerFeedback('celebrate');
    } else {
      triggerFeedback('check');
    }
    onAddReading(dateKey, delta);
  };

  return (
    <GlassPanel
      as="article"
      id="card-leitura"
      className="p-4 sm:p-5 flex flex-col justify-between gap-3.5 sm:gap-4"
    >
      <CareCardHeader
        icon={<BookOpen className="w-5 h-5" aria-hidden="true" />}
        iconBg="var(--accent-reading)"
        title="Leitura"
        subtitle={
          left > 0
            ? `Faltam ${left} ${left === 1 ? 'página' : 'páginas'} de ${targetPages}`
            : `Meta de ${targetPages} páginas concluída!`
        }
        done={pages >= targetPages}
      />

      <div className="flex items-center gap-4 py-1">
        {/* Livro aberto SVG + 7 bolinhas de ritmo abaixo */}
        <div className="flex flex-col items-center gap-2.5 shrink-0">
          <svg
            viewBox="0 0 112 76"
            className="w-[104px] h-[70px]"
            aria-hidden="true"
          >
            <defs>
              <clipPath id={clipId}>
                <path d="M12 16 Q34 10 56 18 Q78 10 100 16 L100 62 Q78 56 56 64 Q34 56 12 62 Z" />
              </clipPath>
            </defs>

            {/* Capa / base */}
            <path
              d="M8 19 Q34 13 56 21 Q78 13 104 19 L104 66 Q78 60 56 68 Q34 60 8 66 Z"
              fill="var(--ring-track)"
              stroke="var(--glass-border)"
              strokeWidth="1.5"
            />

            {/* Páginas abertas */}
            <path
              d="M12 16 Q34 10 56 18 Q78 10 100 16 L100 62 Q78 56 56 64 Q34 56 12 62 Z"
              fill="var(--sub-bg)"
              stroke="var(--text-muted)"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />

            {/* Preenchimento proporcional à meta diária */}
            <rect
              x="12"
              y="10"
              width={88 * ratio}
              height="56"
              fill="var(--accent-reading)"
              opacity="0.24"
              clipPath={`url(#${clipId})`}
              className="transition-all duration-300"
            />

            {/* Sombra da lombada */}
            <line
              x1="56"
              y1="18"
              x2="56"
              y2="64"
              stroke="var(--text-muted)"
              strokeWidth="1.5"
              opacity="0.65"
            />

            {/* Linhas sutis de texto */}
            <g stroke="var(--text-subtle)" strokeWidth="1.3" strokeLinecap="round" opacity="0.55">
              <path d="M20 26 Q34 23 48 27" fill="none" />
              <path d="M20 34 Q34 31 48 35" fill="none" />
              <path d="M20 42 Q34 39 48 43" fill="none" />
              <path d="M20 50 Q32 48 44 51" fill="none" />
              <path d="M64 27 Q78 23 92 26" fill="none" />
              <path d="M64 35 Q78 31 92 34" fill="none" />
              <path d="M64 43 Q78 39 92 42" fill="none" />
              <path d="M64 51 Q76 48 88 50" fill="none" />
            </g>

            {/* Marcador de página */}
            <path
              d="M78 14 L78 34 L82 30 L86 34 L86 14 Z"
              fill="var(--accent-reading)"
            />
          </svg>

          {/* 7 bolinhas de ritmo semanal */}
          <div className="flex items-center gap-1" aria-label="Ritmo dos últimos 7 dias">
            {rhythmDots.map((dot) => (
              <div key={dot.dateKey} className="flex flex-col items-center gap-0.5">
                <span
                  title={`${dot.dateKey}: ${dot.pages} páginas`}
                  className="w-2.5 h-2.5 rounded-full transition-colors"
                  style={{
                    background: dot.metTarget
                      ? 'var(--accent-reading)'
                      : dot.pages > 0
                        ? 'color-mix(in srgb, var(--accent-reading) 45%, transparent)'
                        : 'var(--ring-track)',
                    boxShadow: dot.isSelected ? '0 0 0 1.5px var(--focus-ring)' : undefined,
                  }}
                />
                <span className="text-[8px] font-semibold" style={{ color: 'var(--text-subtle)' }}>
                  {dot.letter}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0">
          <div className="text-3xl font-extrabold tabular-nums leading-none">
            {pages}{' '}
            <span className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
              {pages === 1 ? 'página' : 'páginas'}
            </span>
          </div>
          <div className="text-xs mt-1.5 tabular-nums" style={{ color: 'var(--text-subtle)' }}>
            {left > 0 ? `Faltam ${left} de ${targetPages}` : 'Ritmo em dia!'}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => handleDelta(1)}
          className="glass-sub px-3 py-2 text-xs font-semibold hover:brightness-110 cursor-pointer active:scale-[0.96]"
        >
          +1
        </button>
        <button
          type="button"
          onClick={() => handleDelta(5)}
          className="px-3.5 py-2 text-xs font-semibold rounded-xl cursor-pointer transition hover:brightness-105 active:scale-[0.96]"
          style={{ background: 'var(--accent-reading)', color: 'var(--accent-ink)' }}
        >
          +5
        </button>
        <button
          type="button"
          onClick={() => handleDelta(10)}
          className="glass-sub px-3 py-2 text-xs font-semibold hover:brightness-110 cursor-pointer active:scale-[0.96]"
        >
          +10
        </button>
        <button
          type="button"
          onClick={() => handleDelta(-1)}
          disabled={pages <= 0}
          className="glass-sub px-3 py-2 text-xs hover:brightness-110 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.96]"
        >
          −1
        </button>
      </div>
    </GlassPanel>
  );
}
