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
import { type ComponentType, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePlannerStore } from '@/store/usePlannerStore';
import type { BuiltinTabId, TabId } from '@/types/planner';
import { DEFAULT_SCREEN_PREFS, LOCKED_VISIBLE_TABS, NAV_ITEMS } from '@/utils/constants';
import { triggerFeedback } from '@/utils/feedback';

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
  const [drawerMounted, setDrawerMounted] = useState(false);
  const [drawerExiting, setDrawerExiting] = useState(false);
  const [indicator, setIndicator] = useState<{ left: number; width: number; ready: boolean }>({
    left: 6,
    width: 0,
    ready: false,
  });

  const navRef = useRef<HTMLElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const drawerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
  const primaryActiveIndex = primaryEntries.findIndex((item) => item.id === activeTab);
  const activeSlotIndex =
    primaryActiveIndex >= 0
      ? primaryActiveIndex
      : useMoreMenu && (isOverflowActive || moreOpen)
        ? 4
        : 0;

  const measureIndicator = useCallback(() => {
    const btn = buttonRefs.current[activeSlotIndex];
    if (!btn) return;
    setIndicator({
      left: btn.offsetLeft,
      width: btn.offsetWidth,
      ready: btn.offsetWidth > 0,
    });
  }, [activeSlotIndex]);

  useLayoutEffect(() => {
    measureIndicator();
  }, [measureIndicator, colCount, visibleEntries.length, activeTab, moreOpen]);

  useEffect(() => {
    window.addEventListener('resize', measureIndicator);
    return () => window.removeEventListener('resize', measureIndicator);
  }, [measureIndicator]);

  useEffect(() => {
    if (drawerTimerRef.current) clearTimeout(drawerTimerRef.current);
    if (moreOpen && useMoreMenu) {
      setDrawerMounted(true);
      setDrawerExiting(false);
    } else if (drawerMounted) {
      setDrawerExiting(true);
      drawerTimerRef.current = setTimeout(() => {
        setDrawerMounted(false);
        setDrawerExiting(false);
      }, 190);
    }
    return () => {
      if (drawerTimerRef.current) clearTimeout(drawerTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moreOpen, useMoreMenu]);

  return (
    <>
      {useMoreMenu && drawerMounted ? (
        <div
          className={`lg:hidden fixed inset-0 z-30 bg-black/40 backdrop-blur-xs ${
            drawerExiting ? 'modal-backdrop-out' : ''
          }`}
          style={!drawerExiting ? { animation: 'modalBackdropIn 160ms ease-out both' } : undefined}
          onClick={() => setMoreOpen(false)}
        >
          <div
            className={`fixed left-3 right-3 bottom-[84px] bottom-nav-frosted p-4 flex flex-col gap-2 ${
              drawerExiting ? 'drawer-slide-down' : 'drawer-slide-up'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1 pb-1">
              <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>
                Mais telas
              </span>
              <button
                type="button"
                onClick={() => {
                  triggerFeedback('nav');
                  setMoreOpen(false);
                }}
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
                      triggerFeedback('nav');
                      setActiveTab(id);
                      setMoreOpen(false);
                    }}
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition cursor-pointer glass-sub active:scale-[0.97]"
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
        ref={navRef}
        aria-label="Navegação mobile"
        className="lg:hidden fixed bottom-3 left-3 right-3 bottom-nav-frosted px-1.5 py-1.5 grid gap-0.5 items-center z-40 overflow-hidden"
        style={{
          gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
          paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom, 0px))',
        }}
      >
        {indicator.ready ? (
          <div
            aria-hidden="true"
            className="absolute top-1.5 left-0 rounded-xl pointer-events-none flex justify-center"
            style={{
              width: `${indicator.width}px`,
              bottom: 'calc(0.375rem + env(safe-area-inset-bottom, 0px))',
              transform: `translate3d(${indicator.left}px, 0, 0)`,
              transition:
                'transform 400ms cubic-bezier(0.22, 1.26, 0.36, 1), width 300ms ease',
              background: 'color-mix(in srgb, var(--accent) 26%, var(--glass-strong))',
              border: '1px solid color-mix(in srgb, var(--accent) 42%, transparent)',
              boxShadow:
                '0 4px 16px -4px color-mix(in srgb, var(--accent) 48%, transparent), inset 0 1px 0 rgba(255, 255, 255, 0.2)',
            }}
          >
            <span
              className="w-7 h-[3px] rounded-full -mt-[1px]"
              style={{
                background: 'var(--accent)',
                boxShadow: '0 0 10px var(--accent)',
              }}
            />
          </div>
        ) : null}

        {primaryEntries.map(({ id, mobileLabel, Icon }, idx) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              ref={(el) => {
                buttonRefs.current[idx] = el;
              }}
              type="button"
              onClick={() => {
                triggerFeedback('nav');
                setMoreOpen(false);
                setActiveTab(id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] transition-all duration-200 cursor-pointer min-w-0 active:scale-[0.92] bg-transparent border-0 ${
                isActive ? 'font-bold -translate-y-[1px]' : 'font-medium'
              }`}
              style={{
                color: isActive ? 'var(--text-main)' : 'var(--text-muted)',
              }}
            >
              <Icon
                key={isActive ? `${id}-on` : `${id}-off`}
                className={`w-4 h-4 flex-shrink-0 ${isActive ? 'nav-icon-pop' : ''}`}
                style={isActive ? { color: 'var(--accent)' } : undefined}
                aria-hidden="true"
              />
              <span className="truncate max-w-full">{mobileLabel}</span>
            </button>
          );
        })}

        {useMoreMenu ? (
          <button
            ref={(el) => {
              buttonRefs.current[4] = el;
            }}
            type="button"
            onClick={() => {
              triggerFeedback('nav');
              setMoreOpen((v) => !v);
            }}
            aria-expanded={moreOpen}
            className={`relative z-10 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[10px] transition-all duration-200 cursor-pointer min-w-0 active:scale-[0.92] bg-transparent border-0 ${
              isOverflowActive || moreOpen ? 'font-bold -translate-y-[1px]' : 'font-medium'
            }`}
            style={{
              color: isOverflowActive || moreOpen ? 'var(--text-main)' : 'var(--text-muted)',
            }}
          >
            <MoreHorizontal
              key={isOverflowActive || moreOpen ? 'more-on' : 'more-off'}
              className={`w-4 h-4 flex-shrink-0 ${
                isOverflowActive || moreOpen ? 'nav-icon-pop' : ''
              }`}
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
