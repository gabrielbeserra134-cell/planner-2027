import { useMemo } from 'react';
import { Moon, Sparkles, Target, Zap } from 'lucide-react';
import { GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import { analyzeBodyMindPatterns, type PlannerInsight } from '@/utils/insights';

const CATEGORY_ICON: Record<PlannerInsight['category'], typeof Moon> = {
  sono: Moon,
  energia: Zap,
  habitos: Sparkles,
  foco: Target,
};

const TONE_COLOR: Record<PlannerInsight['tone'], string> = {
  positive: '#10b981',
  caution: '#f59e0b',
  neutral: 'var(--accent)',
};

const ANALYZE_PROMPT =
  'Analise meus padrões de sono, humor, energia e hábitos dos últimos 30 dias e me dê 3 recomendações práticas para melhorar meu mês.';

export function InsightsCard() {
  const dailyLogs = usePlannerStore((s) => s.dailyLogs);
  const tasks = usePlannerStore((s) => s.tasks);
  const habits = usePlannerStore((s) => s.habits);
  const goals = usePlannerStore((s) => s.goals);
  const selectedDateKey = usePlannerStore((s) => s.selectedDateKey);
  const openGeminiWithPrompt = usePlannerStore((s) => s.openGeminiWithPrompt);

  const insights = useMemo(
    () => analyzeBodyMindPatterns({ dailyLogs, tasks, habits, goals }, selectedDateKey, 30),
    [dailyLogs, tasks, habits, goals, selectedDateKey]
  );

  return (
    <GlassPanel as="section" className="p-5 flex flex-col gap-3.5 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-bold text-base">Padrões do seu corpo e mente</h2>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Cruzamento automático dos últimos 30 dias
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {insights.map((insight, idx) => {
          const Icon = CATEGORY_ICON[insight.category];
          const toneColor = TONE_COLOR[insight.tone];
          const spanFull =
            insights.length === 1 || (insights.length % 2 === 1 && idx === insights.length - 1);

          return (
            <article
              key={insight.id}
              className={`glass-sub p-3.5 flex items-start gap-3 min-w-0 ${
                spanFull ? 'md:col-span-2' : ''
              }`}
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  background: `color-mix(in srgb, ${toneColor} 16%, transparent)`,
                  color: toneColor,
                }}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
              </div>

              <div className="min-w-0 flex-1 flex flex-col gap-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: toneColor }}
                    aria-hidden="true"
                  />
                  <h3 className="text-xs sm:text-sm font-bold leading-snug tabular-nums">
                    {insight.title}
                  </h3>
                </div>
                <p
                  className="text-xs leading-relaxed tabular-nums"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {insight.detail}
                </p>
              </div>
            </article>
          );
        })}
      </div>

      <div
        className="pt-2 border-t flex flex-wrap items-center justify-end gap-3"
        style={{ borderColor: 'var(--glass-border)' }}
      >
        <button
          type="button"
          onClick={() => openGeminiWithPrompt(ANALYZE_PROMPT)}
          className="btn-accent px-4 py-2 text-xs font-semibold inline-flex items-center justify-center gap-2 w-full sm:w-auto cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          Analisar com o Gemini
        </button>
      </div>
    </GlassPanel>
  );
}
