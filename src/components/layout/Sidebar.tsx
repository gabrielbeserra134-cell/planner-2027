import {
  BookOpenCheck,
  CalendarDays,
  Grid3x3,
  ListChecks,
  Mic,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Sun,
  Target,
  type LucideProps,
} from 'lucide-react';
import { type ComponentType, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { GlassPanel } from '@/components/ui';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { BuiltinTabId, SyncStatus, TabId } from '@/types/planner';
import { LOCKED_VISIBLE_TABS, NAV_ITEMS } from '@/utils/constants';
import { triggerFeedback } from '@/utils/feedback';

const TAB_ICONS: Record<BuiltinTabId, ComponentType<LucideProps>> = {
  hoje: Sun,
  metas: Target,
  semana: CalendarDays,
  mes: Grid3x3,
  revisao: BookOpenCheck,
  ajustes: SlidersHorizontal,
};

const SYNC_DOT_CLASS: Record<SyncStatus, string> = {
  ok: 'bg-emerald-400',
  syncing: 'bg-amber-400 animate-pulse',
  err: 'bg-rose-400',
  local: 'bg-sky-300',
};

export function Sidebar() {
  const activeTab = usePlannerStore((s) => s.activeTab);
  const setActiveTab = usePlannerStore((s) => s.setActiveTab);
  const userName = usePlannerStore((s) => s.settings.name);
  const screenPrefs = usePlannerStore((s) => s.screenPrefs);
  const customScreens = usePlannerStore((s) => s.customScreens);
  const syncStatus = usePlannerStore((s) => s.syncStatus);
  const syncLabel = usePlannerStore((s) => s.syncLabel);
  const openGeminiModal = usePlannerStore((s) => s.openGeminiModal);

  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [indicator, setIndicator] = useState<{ top: number; height: number; ready: boolean }>({
    top: 0,
    height: 0,
    ready: false,
  });

  const lockedSet = new Set<BuiltinTabId>(LOCKED_VISIBLE_TABS);

  const navEntries: Array<{
    id: TabId;
    label: string;
    Icon: ComponentType<LucideProps>;
  }> = [
    ...NAV_ITEMS.filter((item) => lockedSet.has(item.id) || (screenPrefs[item.id]?.visible ?? true)).map(
      (item) => ({
        id: item.id as TabId,
        label: screenPrefs[item.id]?.label ?? item.label,
        Icon: TAB_ICONS[item.id],
      })
    ),
    ...customScreens
      .filter((scr) => scr.visible)
      .map((scr) => ({
        id: scr.id as TabId,
        label: scr.name,
        Icon: scr.type === 'checklist' ? ListChecks : StickyNote,
      })),
  ];

  const activeIdx = navEntries.findIndex((entry) => entry.id === activeTab);

  const measureIndicator = useCallback(() => {
    const el = activeIdx >= 0 ? itemRefs.current[activeIdx] : null;
    if (!el) {
      setIndicator((prev) => ({ ...prev, ready: false }));
      return;
    }
    setIndicator({
      top: el.offsetTop,
      height: el.offsetHeight,
      ready: el.offsetHeight > 0,
    });
  }, [activeIdx]);

  useLayoutEffect(() => {
    measureIndicator();
  }, [measureIndicator, navEntries.length, activeTab]);

  useEffect(() => {
    window.addEventListener('resize', measureIndicator);
    return () => window.removeEventListener('resize', measureIndicator);
  }, [measureIndicator]);

  return (
    <aside className="hidden lg:block w-[238px] flex-shrink-0">
      <GlassPanel className="p-4 flex flex-col gap-5 sticky top-6 min-h-[calc(100vh-3rem)]">
        <div className="flex items-center gap-3 px-1">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center font-extrabold text-sm flex-shrink-0 shadow-md"
            style={{
              background:
                'linear-gradient(135deg, var(--accent), color-mix(in srgb, var(--accent) 68%, var(--bg-grad-3)))',
              color: 'var(--accent-ink)',
              boxShadow:
                '0 8px 20px -6px color-mix(in srgb, var(--accent) 55%, transparent), inset 0 1px 0 rgba(255,255,255,0.35)',
            }}
          >
            27
          </div>
          <div className="min-w-0">
            <div className="font-bold text-[15px] leading-tight truncate">Planner 2027</div>
            <div className="text-[11px] truncate" style={{ color: 'var(--text-subtle)' }}>
              {userName} • feito com Gemini
            </div>
          </div>
        </div>

        <nav className="relative flex flex-col gap-1" aria-label="Navegação principal">
          {indicator.ready ? (
            <div
              aria-hidden="true"
              className="absolute left-0 right-0 rounded-[14px] pointer-events-none flex items-center"
              style={{
                height: `${indicator.height}px`,
                transform: `translate3d(0, ${indicator.top}px, 0)`,
                transition:
                  'transform 360ms cubic-bezier(0.22, 1.24, 0.36, 1), height 240ms ease',
                background: 'color-mix(in srgb, var(--accent) 16%, var(--glass-strong))',
                border: '1px solid color-mix(in srgb, var(--accent) 32%, transparent)',
                boxShadow: '0 6px 18px rgba(0, 0, 0, 0.10)',
              }}
            >
              <span
                className="w-[3px] h-5 rounded-full ml-1"
                style={{
                  background: 'var(--accent)',
                  boxShadow: '0 0 8px var(--accent)',
                }}
              />
            </div>
          ) : null}

          {navEntries.map(({ id, label, Icon }, idx) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => {
                  triggerFeedback('nav');
                  setActiveTab(id);
                }}
                className={`relative z-10 nav-btn !bg-transparent !border-transparent !shadow-none ${
                  isActive ? '!text-[var(--text-main)] !font-semibold' : ''
                }`}
                aria-current={isActive ? 'page' : undefined}
              >
                <Icon
                  key={isActive ? `${id}-side-on` : `${id}-side-off`}
                  className={`w-4 h-4 flex-shrink-0 ${isActive ? 'nav-icon-pop' : ''}`}
                  style={isActive ? { color: 'var(--accent)' } : undefined}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div
          className="mt-auto flex flex-col gap-2.5 pt-4 border-t"
          style={{ borderColor: 'var(--glass-border)' }}
        >
          <div
            className="flex items-center justify-between px-2 text-[11px]"
            style={{ color: 'var(--text-subtle)' }}
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${SYNC_DOT_CLASS[syncStatus]}`} />
              <span className="truncate">{syncLabel}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                triggerFeedback('nav');
                setActiveTab('ajustes');
              }}
              className="hover:underline font-medium cursor-pointer flex-shrink-0"
              style={{ color: 'var(--text-muted)' }}
            >
              Sync
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                triggerFeedback('nav');
                openGeminiModal();
              }}
              className="flex-1 min-w-0 py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition hover:brightness-110 active:scale-[0.97] cursor-pointer"
              style={{
                background: 'var(--glass-strong)',
                border: '1px solid var(--glass-border)',
                color: 'var(--text-main)',
              }}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate">Pedir ao Gemini</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerFeedback('nav');
                openGeminiModal({ autoStartVoice: true });
              }}
              aria-label="Falar comando ao Gemini"
              title="Falar comando por voz"
              className="w-9 h-[38px] rounded-xl flex items-center justify-center shrink-0 transition hover:brightness-110 active:scale-[0.95] cursor-pointer"
              style={{
                background: 'var(--glass-strong)',
                border: '1px solid var(--glass-border)',
                color: 'var(--accent)',
              }}
            >
              <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </GlassPanel>
    </aside>
  );
}
