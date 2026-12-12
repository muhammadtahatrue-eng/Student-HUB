import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

export type AuthModalMode = 'signin' | 'signup';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: AuthModalMode;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'signin',
}) => {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);

  useEffect(() => {
    if (isOpen && (initialMode === 'signin' || initialMode === 'signup')) {
      setMode(initialMode);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0A1019]/85 backdrop-blur-md font-outfit"
      onClick={onClose}
    >
      {/* Login / Sign Up Window (Ready for future updates) */}
      <div
        className="relative w-full max-w-md min-h-[420px] sm:min-h-[500px] max-h-[90dvh] bg-[#101826] border-t sm:border border-white/[0.08] rounded-t-[14px] sm:rounded-[14px] shadow-[0_25px_80px_rgba(0,0,0,0.8)] overflow-hidden flex flex-col pb-[env(safe-area-inset-bottom)]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'signin' ? 'Log In Window' : 'Sign Up Window'}
      >
        {/* Minimal Window Header with Login / Sign Up Switcher & Close Button */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08] bg-[#162033]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('signin')}
              className={`min-h-[44px] px-4 py-1.5 rounded-[10px] text-[14px] font-semibold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                mode === 'signin'
                  ? 'bg-[#38E1F2] text-[#04222A]'
                  : 'text-[#8C9BB3] hover:text-[#EEF3FA]'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`min-h-[44px] px-4 py-1.5 rounded-[10px] text-[14px] font-semibold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2 ${
                mode === 'signup'
                  ? 'bg-[#38E1F2] text-[#04222A]'
                  : 'text-[#8C9BB3] hover:text-[#EEF3FA]'
              }`}
            >
              Sign Up
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close window"
            className="w-11 h-11 rounded-[10px] bg-[#101826] border border-white/[0.08] hover:border-white/[0.16] flex items-center justify-center text-[#8C9BB3] hover:text-[#EEF3FA] transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38E1F2] focus-visible:outline-offset-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Empty Window Canvas for Login & Sign Up */}
        <div className="flex-1 bg-[#101826]" />
      </div>
    </div>
  );
};
