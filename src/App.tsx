import { useEffect } from 'react';
import { AjustesView } from '@/components/ajustes';
import { CustomScreenView } from '@/components/custom';
import { GeminiModal } from '@/components/gemini';
import { HojeView } from '@/components/hoje';
import { BottomNav, FloatingMicButton, MobileHeader, Sidebar, Toast } from '@/components/layout';
import { MesView } from '@/components/mes';
import { MetasView } from '@/components/metas';
import { RevisaoView } from '@/components/revisao';
import { SemanaView } from '@/components/semana';
import { useThemeSync } from '@/hooks/useThemeSync';
import { initFirebaseSync } from '@/services/firebaseSync';
import { usePlannerStore } from '@/store/usePlannerStore';

const BUILTIN_TABS = new Set(['hoje', 'metas', 'semana', 'mes', 'revisao', 'ajustes']);

export function App() {
  useThemeSync();
  const activeTab = usePlannerStore((s) => s.activeTab);
  const customScreens = usePlannerStore((s) => s.customScreens);

  useEffect(() => {
    const cleanup = initFirebaseSync();
    return cleanup;
  }, []);

  const isCustomScreen = !BUILTIN_TABS.has(activeTab) && customScreens.some((s) => s.id === activeTab);

  return (
    <>
      <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-3 sm:py-4 lg:py-6 flex gap-4 sm:gap-5 min-h-screen">
        <Sidebar />

        <main className="flex-1 min-w-0 flex flex-col gap-3.5 sm:gap-5 pb-[92px] lg:pb-0">
          <MobileHeader />

          {activeTab === 'hoje' && <HojeView />}
          {activeTab === 'metas' && <MetasView />}
          {activeTab === 'semana' && <SemanaView />}
          {activeTab === 'mes' && <MesView />}
          {activeTab === 'revisao' && <RevisaoView />}
          {activeTab === 'ajustes' && <AjustesView />}
          {isCustomScreen && <CustomScreenView screenId={activeTab} />}
          {!BUILTIN_TABS.has(activeTab) && !isCustomScreen && <HojeView />}
        </main>
      </div>

      <BottomNav />
      <FloatingMicButton />
      <GeminiModal />
      <Toast />
    </>
  );
}

export default App;
