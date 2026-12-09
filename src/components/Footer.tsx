import React from 'react';
import { GraduationCap } from 'lucide-react';
import {
  InfoCenterSectionId,
  XEUSAR_CONTACT_EMAIL,
  GENERAL_CONTACT_MAILTO
} from '../data/legalAndInfoData.ts';

interface FooterProps {
  onOpenLibrary: () => void;
  onOpenUpload: () => void;
  onOpenCodeDrawer: () => void;
  onOpenSupabaseModal: () => void;
  onOpenInfoCenter?: (section?: InfoCenterSectionId) => void;
  onOpenPrivacyPolicy?: () => void;
  onNavigatePath?: (path: string) => void;
}

export const Footer: React.FC<FooterProps> = ({
  onOpenLibrary,
  onOpenUpload,
  onOpenInfoCenter,
  onOpenPrivacyPolicy,
  onNavigatePath,
}) => {
  const handleAnchor = (
    e: React.MouseEvent<HTMLAnchorElement>,
    path: string,
    fallback?: () => void
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (onNavigatePath) {
      onNavigatePath(path);
    } else if (fallback) {
      fallback();
    }
  };

  return (
    <footer className="py-8 sm:py-10 px-4 sm:px-6 lg:px-8 pb-24 md:pb-10 border-t border-white/10 bg-[#030305]/90 backdrop-blur-xl font-outfit text-white relative z-10">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6">
        <div className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left">
          <a
            href="/"
            onClick={(e) => handleAnchor(e, '/')}
            className="flex items-center gap-2.5"
          >
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#00f0ff] to-blue-600 shadow-[0_0_15px_rgba(0,240,255,0.4)] flex items-center justify-center">
              <GraduationCap className="w-4 h-4 text-black" />
            </div>
            <span className="font-display font-extrabold tracking-tight text-sm bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent">
              Xeusar
            </span>
          </a>
          <span className="text-white/45 text-xs sm:ml-2">
            Academic Learning &amp; Study Archive
          </span>
        </div>

        <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:gap-5 text-xs text-white/60">
          <a
            href="/library"
            onClick={(e) => handleAnchor(e, '/library', onOpenLibrary)}
            className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
          >
            Study Library
          </a>
          <a
            href="/past-papers"
            onClick={(e) => handleAnchor(e, '/past-papers', onOpenLibrary)}
            className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
          >
            Past Papers
          </a>
          <a
            href="/subject/mathematics"
            onClick={(e) => handleAnchor(e, '/subject/mathematics', onOpenLibrary)}
            className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
          >
            Mathematics
          </a>
          <a
            href="/subject/english"
            onClick={(e) => handleAnchor(e, '/subject/english', onOpenLibrary)}
            className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
          >
            English
          </a>
          <button
            type="button"
            onClick={onOpenUpload}
            className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
          >
            Share Notes
          </button>
          {onOpenInfoCenter && (
            <>
              <a
                href="/about"
                onClick={(e) => handleAnchor(e, '/about', () => onOpenInfoCenter('about'))}
                className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
              >
                About Us
              </a>
              <a
                href="/faq"
                onClick={(e) => handleAnchor(e, '/faq', () => onOpenInfoCenter('faq'))}
                className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
              >
                FAQs
              </a>
              <a
                href="/terms"
                onClick={(e) => handleAnchor(e, '/terms', () => onOpenInfoCenter('terms'))}
                className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
              >
                Terms &amp; Conditions
              </a>
              <a
                href="/copyright"
                onClick={(e) => handleAnchor(e, '/copyright', () => onOpenInfoCenter('copyright'))}
                className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
              >
                Copyright Policy
              </a>
            </>
          )}
          {onOpenPrivacyPolicy && (
            <a
              href="/privacy"
              onClick={(e) => handleAnchor(e, '/privacy', onOpenPrivacyPolicy)}
              className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
            >
              Privacy Policy
            </a>
          )}
          <a
            href={GENERAL_CONTACT_MAILTO}
            className="min-h-[36px] px-2 py-1.5 text-[#00f0ff] hover:text-cyan-200 font-jetbrains transition-colors inline-flex items-center"
          >
            {XEUSAR_CONTACT_EMAIL}
          </a>
        </nav>
      </div>
    </footer>
  );
};
