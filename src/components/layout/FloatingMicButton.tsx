import { Mic } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { usePlannerStore } from '@/store/usePlannerStore';
import { triggerFeedback } from '@/utils/feedback';
import { triggerHaptic } from '@/utils/haptics';

const MIC_POS_STORAGE_KEY = 'planner2027_mic_pos_v1';
const BUTTON_SIZE = 52;
const EDGE_MARGIN = 8;
const BOTTOM_SAFE_GAP = 86; // mantém acima da barra inferior mobile
const DRAG_THRESHOLD_PX = 8;

interface MicPosition {
  x: number;
  y: number;
}

interface StoredRatio {
  xRatio: number;
  yRatio: number;
}

function clampPosition(x: number, y: number): MicPosition {
  if (typeof window === 'undefined') return { x: 16, y: 660 };
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - BUTTON_SIZE - EDGE_MARGIN);
  const maxY = Math.max(EDGE_MARGIN, window.innerHeight - BUTTON_SIZE - BOTTOM_SAFE_GAP);
  return {
    x: Math.max(EDGE_MARGIN, Math.min(maxX, x)),
    y: Math.max(EDGE_MARGIN, Math.min(maxY, y)),
  };
}

function getDefaultPosition(): MicPosition {
  if (typeof window === 'undefined') return { x: 16, y: 660 };
  // Posição inicial embaixo à esquerda (fácil alcance do polegar esquerdo)
  return clampPosition(16, window.innerHeight - BUTTON_SIZE - 96);
}

function loadInitialPosition(): MicPosition {
  if (typeof window === 'undefined') return { x: 16, y: 660 };
  try {
    const raw = localStorage.getItem(MIC_POS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredRatio>;
      if (
        typeof parsed.xRatio === 'number' &&
        typeof parsed.yRatio === 'number' &&
        Number.isFinite(parsed.xRatio) &&
        Number.isFinite(parsed.yRatio)
      ) {
        const usableW = Math.max(1, window.innerWidth - BUTTON_SIZE - EDGE_MARGIN * 2);
        const usableH = Math.max(1, window.innerHeight - BUTTON_SIZE - BOTTOM_SAFE_GAP - EDGE_MARGIN);
        return clampPosition(
          EDGE_MARGIN + parsed.xRatio * usableW,
          EDGE_MARGIN + parsed.yRatio * usableH
        );
      }
    }
  } catch {
    // fallback silencioso para posição padrão
  }
  return getDefaultPosition();
}

function savePositionRatio(pos: MicPosition): void {
  if (typeof window === 'undefined') return;
  try {
    const usableW = Math.max(1, window.innerWidth - BUTTON_SIZE - EDGE_MARGIN * 2);
    const usableH = Math.max(1, window.innerHeight - BUTTON_SIZE - BOTTOM_SAFE_GAP - EDGE_MARGIN);
    const ratio: StoredRatio = {
      xRatio: Math.max(0, Math.min(1, (pos.x - EDGE_MARGIN) / usableW)),
      yRatio: Math.max(0, Math.min(1, (pos.y - EDGE_MARGIN) / usableH)),
    };
    localStorage.setItem(MIC_POS_STORAGE_KEY, JSON.stringify(ratio));
  } catch {
    // fallback silencioso
  }
}

export function FloatingMicButton() {
  const isGeminiModalOpen = usePlannerStore((s) => s.isGeminiModalOpen);
  const isFocusModalOpen = usePlannerStore((s) => s.isFocusModalOpen);
  const isCloseDayOpen = usePlannerStore((s) => s.isCloseDayOpen);
  const openGeminiModal = usePlannerStore((s) => s.openGeminiModal);

  const [pos, setPos] = useState<MicPosition>(() => loadInitialPosition());
  const [isDragging, setIsDragging] = useState(false);

  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    const handleResize = () => {
      setPos(loadInitialPosition());
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handlePointerDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      dragStateRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        originX: pos.x,
        originY: pos.y,
        moved: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [pos.x, pos.y]
  );

  const handlePointerMove = useCallback((e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      drag.moved = true;
      setIsDragging(true);
      triggerHaptic('tap');
    }

    if (drag.moved) {
      setPos(clampPosition(drag.originX + dx, drag.originY + dy));
    }
  }, []);

  const finishPointer = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>, cancelled = false) => {
      const drag = dragStateRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      dragStateRef.current = null;
      setIsDragging(false);

      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }

      if (drag.moved) {
        const finalPos = clampPosition(
          drag.originX + (e.clientX - drag.startX),
          drag.originY + (e.clientY - drag.startY)
        );
        setPos(finalPos);
        savePositionRatio(finalPos);
      } else if (!cancelled) {
        triggerFeedback('nav');
        openGeminiModal({ autoStartVoice: true });
      }
    },
    [openGeminiModal]
  );

  if (isGeminiModalOpen || isFocusModalOpen || isCloseDayOpen) {
    return null;
  }

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishPointer(e, false)}
      onPointerCancel={(e) => finishPointer(e, true)}
      aria-label="Falar comando ao Gemini (segure e arraste para mover)"
      title="Toque para falar com o Gemini ou arraste para mover"
      className={`lg:hidden fixed z-40 rounded-full flex items-center justify-center btn-accent select-none ${
        isDragging ? 'scale-105 cursor-grabbing' : 'cursor-grab'
      }`}
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${BUTTON_SIZE}px`,
        height: `${BUTTON_SIZE}px`,
        touchAction: 'none',
        border: '1.5px solid color-mix(in srgb, white 55%, transparent)',
        boxShadow: isDragging
          ? '0 16px 34px rgba(0, 0, 0, 0.36), 0 0 0 4px color-mix(in srgb, var(--accent) 28%, transparent)'
          : '0 10px 26px rgba(0, 0, 0, 0.28), 0 0 0 2px color-mix(in srgb, var(--accent) 20%, transparent)',
        transition: isDragging ? 'none' : 'transform 0.15s ease, box-shadow 0.18s ease',
      }}
    >
      <Mic className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}
