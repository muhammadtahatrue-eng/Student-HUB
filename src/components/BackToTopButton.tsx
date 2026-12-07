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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Back to top"
      title="Back to top"
      className="fixed bottom-24 md:bottom-6 right-4 md:right-6 z-40 w-11 h-11 rounded-full bg-[#0d1016]/90 border border-white/20 text-white hover:border-[#00f0ff] hover:text-[#00f0ff] hover:bg-[#131822] hover:shadow-[0_0_22px_rgba(0,240,255,0.3)] backdrop-blur-md shadow-2xl flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95 animate-in fade-in slide-in-from-bottom-3 pb-0"
    >
      <ArrowUp className="w-5 h-5" />
    </button>
  );
};
