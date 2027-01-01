import { useEffect } from 'react';
import { usePlannerStore } from '@/store/usePlannerStore';
import { PALETTES } from '@/utils/constants';
import type { ToneMode } from '@/types/planner';

export function resolveEffectiveTone(tone: ToneMode, autoDark: boolean, hour: number = new Date().getHours()): ToneMode {
  if (autoDark && (hour >= 18 || hour < 6)) {
    return 'escuro';
  }
  return tone;
}

/**
 * Sincroniza `data-style`, `data-tone`, `data-palette` no <html> e <body>,
 * além de atualizar dinamicamente `<meta name="theme-color">` para o PWA.
 */
export function useThemeSync(): void {
  const style = usePlannerStore((s) => s.settings.style);
  const tone = usePlannerStore((s) => s.settings.tone);
  const autoDark = usePlannerStore((s) => s.settings.autoDark);
  const palette = usePlannerStore((s) => s.settings.palette);
  const animationsEnabled = usePlannerStore((s) => s.settings.animationsEnabled !== false);

  useEffect(() => {
    const apply = () => {
      const effectiveTone = resolveEffectiveTone(tone, autoDark);
      const targets = [document.documentElement, document.body];
      for (const el of targets) {
        el.setAttribute('data-style', style);
        el.setAttribute('data-tone', effectiveTone);
        el.setAttribute('data-palette', palette);
        el.setAttribute('data-motion', animationsEnabled ? 'on' : 'off');
      }

      const paletteMeta = PALETTES.find((p) => p.id === palette) ?? PALETTES[0];
      const themeColor =
        effectiveTone === 'claro' ? paletteMeta.themeColorLight : paletteMeta.themeColorDark;

      let metaTag = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (!metaTag) {
        metaTag = document.createElement('meta');
        metaTag.name = 'theme-color';
        document.head.appendChild(metaTag);
      }
      metaTag.content = themeColor;
    };

    apply();

    if (!autoDark) return;
    const interval = window.setInterval(apply, 60_000);
    return () => window.clearInterval(interval);
  }, [style, tone, autoDark, palette, animationsEnabled]);
}
