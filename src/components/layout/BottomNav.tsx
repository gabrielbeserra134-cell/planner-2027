import {
  BookOpenCheck,
  CalendarDays,
  Grid3x3,
  ListChecks,
  MoreHorizontal,
  SlidersHorizontal,
  StickyNote,
  Sun,
  Target,
  X,
  type LucideProps,
} from 'lucide-react';
import { type ComponentType, useState } from 'react';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { BuiltinTabId, TabId } from '@/types/planner';
import { DEFAULT_SCREEN_PREFS, LOCKED_VISIBLE_TABS, NAV_ITEMS } from '@/utils/constants';

const TAB_ICONS: Record<BuiltinTabId, ComponentType<LucideProps>> = {
  hoje: Sun,
  metas: Target,
  semana: CalendarDays,
  mes: Grid3x3,
  revisao: BookOpenCheck,
  ajustes: SlidersHorizontal,
};

export function BottomNav() {
  const [moreOpen, setMoreOpen] = useState(false);

  const activeTab = usePlannerStore((s) => s.activeTab);
  const setActiveTab = usePlannerStore((s) => s.setActiveTab);
  const screenPrefs = usePlannerStore((s) => s.screenPrefs);
  const customScreens = usePlannerStore((s) => s.customScreens);

  const lockedSet = new Set<BuiltinTabId>(LOCKED_VISIBLE_TABS);

  const visibleEntries: Array<{
    id: TabId;
    label: string;
    mobileLabel: string;
    Icon: ComponentType<LucideProps>;
  }> = [
    ...NAV_ITEMS.filter((item) => lockedSet.has(item.id) || (screenPrefs[item.id]?.visible ?? true)).map(
      (item) => {
        const customLabel = screenPrefs[item.id]?.label;
        const isRenamed = customLabel && customLabel !== DEFAULT_SCREEN_PREFS[item.id].label;
        return {
          id: item.id as TabId,
          label: customLabel ?? item.label,
          mobileLabel: isRenamed ? customLabel : item.mobileLabel,
          Icon: TAB_ICONS[item.id],
        };
      }
    ),
    ...customScreens
      .filter((scr) => scr.visible)
      .map((scr) => ({
        id: scr.id as TabId,
        label: scr.name,
        mobileLabel: scr.name,
        Icon: scr.type === 'checklist' ? ListChecks : StickyNote,
      })),
  ];

  const useMoreMenu = visibleEntries.length > 6;
  const primaryEntries = useMoreMenu ? visibleEntries.slice(0, 4) : visibleEntries;
  const overflowEntries = useMoreMenu ? visibleEntries.slice(4) : [];
  const isOverflowActive = overflowEntries.some((item) => item.id === activeTab);

  const colCount = useMoreMenu ? 5 : Math.max(1, primaryEntries.length);

  return (
    <>
      {useMoreMenu && moreOpen ? (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/40 backdrop-blur-xs"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="fixed left-3 right-3 bottom-[84px] bottom-nav-frosted p-4 flex flex-col gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                Mais telas
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Fechar menu"
                className="p-1 rounded-lg hover:bg-[var(--glass-bg-hover)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {overflowEntries.map(({ id, label, Icon }) => {
                const isActive = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setMoreOpen(false);
                    }}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer glass-sub"
                    style={
                      isActive
                        ? {
                            background: 'var(--accent)',
                            borderColor: 'var(--accent)',
                            color: 'var(--accent-ink)',
                          }
                        : undefined
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}

      <nav
        aria-label="Navegação mobile"
        className="lg:hidden fixed bottom-3 left-3 right-3 bottom-nav-frosted px-1.5 py-1.5 grid gap-0.5 items-center z-40"
        style={{
          gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
          paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom, 0px))',
        }}
      >
        {primaryEntries.map(({ id, mobileLabel, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setMoreOpen(false);
                setActiveTab(id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] transition cursor-pointer min-w-0 ${
                isActive ? 'font-semibold' : 'font-medium'
              }`}
              style={{
                background: isActive
                  ? 'color-mix(in srgb, var(--accent) 18%, var(--glass-strong))'
                  : 'transparent',
                color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
              }}
            >
              <Icon
                className="w-4 h-4 flex-shrink-0"
                style={isActive ? { color: 'var(--accent)' } : undefined}
                aria-hidden="true"
              />
              <span className="truncate max-w-full">{mobileLabel}</span>
            </button>
          );
        })}

        {useMoreMenu ? (
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] transition cursor-pointer min-w-0 ${
              isOverflowActive || moreOpen ? 'font-semibold' : 'font-medium'
            }`}
            style={{
              background:
                isOverflowActive || moreOpen
                  ? 'color-mix(in srgb, var(--accent) 18%, var(--glass-strong))'
                  : 'transparent',
              color:
                isOverflowActive || moreOpen ? 'var(--text-main)' : 'var(--text-muted)',
            }}
          >
            <MoreHorizontal
              className="w-4 h-4 flex-shrink-0"
              style={isOverflowActive || moreOpen ? { color: 'var(--accent)' } : undefined}
              aria-hidden="true"
            />
            <span className="truncate max-w-full">Mais</span>
          </button>
        ) : null}
      </nav>
    </>
  );
}
