import React, { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export const BackToTopButton: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    let rafId: number | null = null;

    const checkScroll = () => {
      const scrollY = Math.max(
        0,
        window.scrollY || document.documentElement.scrollTop || 0
      );
      setIsVisible(scrollY > 300);
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        checkScroll();
        rafId = null;
      });
    };

    checkScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  if (!isVisible) return null;

  const scrollToTop = () => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top"
      title="Back to top"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:bottom-6 right-4 sm:right-6 z-40 w-11 h-11 rounded-full bg-[#101826] border border-white/[0.16] text-[#EEF3FA] hover:border-[#38E1F2] hover:bg-[#38E1F2] hover:text-[#04222A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-[3px] shadow-[0_12px_28px_rgba(0,0,0,0.65)] flex items-center justify-center transition-colors duration-150 cursor-pointer"
    >
      <ArrowUp className="w-4 h-4" />
    </button>
  );
};
