import { useState, useEffect } from 'react';

export type ScreenOrientation = 'portrait' | 'square' | 'landscape';
export type TaskbarDensity = 'compact' | 'balanced' | 'spacious';

export interface ScreenLayoutInfo {
  width: number;
  height: number;
  aspectRatio: number;
  orientation: ScreenOrientation;
  density: TaskbarDensity;
  isUltraNarrow: boolean;
  isShortLandscape: boolean;
}

function computeScreenLayout(): ScreenLayoutInfo {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 800,
      aspectRatio: 1.6,
      orientation: 'landscape',
      density: 'spacious',
      isUltraNarrow: false,
      isShortLandscape: false
    };
  }

  const width = Math.max(1, window.innerWidth);
  const height = Math.max(1, window.innerHeight);
  const aspectRatio = Number((width / height).toFixed(2));

  const orientation: ScreenOrientation =
    aspectRatio < 0.85 ? 'portrait' : aspectRatio > 1.2 ? 'landscape' : 'square';

  const isUltraNarrow = width < 390;
  const isShortLandscape = aspectRatio > 1.3 && height < 520;

  let density: TaskbarDensity = 'spacious';
  if (width < 480 || height < 540 || isUltraNarrow || isShortLandscape) {
    density = 'compact';
  } else if (width < 1024 || height < 740) {
    density = 'balanced';
  }

  return {
    width,
    height,
    aspectRatio,
    orientation,
    density,
    isUltraNarrow,
    isShortLandscape
  };
}

export function useScreenLayout(): ScreenLayoutInfo {
  const [layout, setLayout] = useState<ScreenLayoutInfo>(computeScreenLayout);

  useEffect(() => {
    let rafId: number | null = null;

    const handleResize = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        setLayout(computeScreenLayout());
        rafId = null;
      });
    };

    handleResize();
    window.addEventListener('resize', handleResize, { passive: true });
    window.addEventListener('orientationchange', handleResize, { passive: true });
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return layout;
}
