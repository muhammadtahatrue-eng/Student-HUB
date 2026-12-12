import React from 'react';
import { GraduationCap } from 'lucide-react';
import {
  InfoCenterSectionId,
  XEUSAR_CONTACT_EMAIL,
  GENERAL_CONTACT_MAILTO
} from '../data/legalAndInfoData.ts';

interface FooterProps {
  onOpenLibrary: () => void;
  onOpenApps?: () => void;
  onOpenUpload: () => void;
  onOpenCodeDrawer: () => void;
  onOpenSupabaseModal: () => void;
  onOpenInfoCenter?: (section?: InfoCenterSectionId) => void;
  onOpenPrivacyPolicy?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onOpenLibrary,
  onOpenApps,
  onOpenUpload,
  onOpenInfoCenter,
  onOpenPrivacyPolicy,
}) => {
  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    cb: () => void
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    cb();
  };

  return (
    <footer className="py-8 sm:py-12 px-4 sm:px-6 pb-24 md:pb-12 border-t border-white/10 bg-black font-outfit text-white relative z-10">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6">
        <div className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-white rounded flex items-center justify-center">
              <GraduationCap className="w-3.5 h-3.5 text-black" />
            </div>
            <span className="font-black tracking-tighter uppercase text-sm text-white">
              Xeusar
            </span>
          </div>
          <span className="text-white/40 text-xs sm:ml-2">
            Academic Learning &amp; Collaboration Platform
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:gap-5 text-xs text-white/60">
          <a
            href="/library"
            onClick={e => handleLinkClick(e, onOpenLibrary)}
            className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
          >
            Study Library
          </a>
          {onOpenApps && (
            <a
              href="/apps"
              onClick={e => handleLinkClick(e, onOpenApps)}
              className="min-h-[36px] px-2 py-1.5 hover:text-cyan-300 transition-colors cursor-pointer inline-flex items-center"
            >
              Apps &amp; PDF Editor
            </a>
          )}
          <button
            type="button"
            onClick={onOpenUpload}
            className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
          >
            Share Notes
          </button>
          {onOpenInfoCenter && (
            <>
              <a
                href="/about"
                onClick={e => handleLinkClick(e, () => onOpenInfoCenter('about'))}
                className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
              >
                About Us
              </a>
              <a
                href="/faq"
                onClick={e => handleLinkClick(e, () => onOpenInfoCenter('faq'))}
                className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
              >
                FAQs
              </a>
              <a
                href="/terms"
                onClick={e => handleLinkClick(e, () => onOpenInfoCenter('terms'))}
                className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
              >
                Terms &amp; Conditions
              </a>
              <a
                href="/copyright"
                onClick={e => handleLinkClick(e, () => onOpenInfoCenter('copyright'))}
                className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
              >
                Copyright Policy
              </a>
            </>
          )}
          {onOpenPrivacyPolicy && (
            <a
              href="/privacy"
              onClick={e => handleLinkClick(e, onOpenPrivacyPolicy)}
              className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
            >
              Privacy Policy
            </a>
          )}
          <a
            href={GENERAL_CONTACT_MAILTO}
            className="min-h-[36px] px-2 py-1.5 text-cyan-300/85 hover:text-cyan-200 font-jetbrains transition-colors inline-flex items-center"
          >
            {XEUSAR_CONTACT_EMAIL}
          </a>
        </div>
      </div>
    </footer>
  );
};
