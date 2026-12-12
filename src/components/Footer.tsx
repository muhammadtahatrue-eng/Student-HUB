import React from 'react';
import { GraduationCap } from 'lucide-react';
import {
  InfoCenterSectionId,
  XEUSAR_CONTACT_EMAIL,
  GENERAL_CONTACT_MAILTO
} from '../data/legalAndInfoData.ts';
import { useScreenLayout } from '../lib/useScreenLayout.ts';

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
  const { isMobile, isDesktop } = useScreenLayout();

  const handleLinkClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    cb: () => void
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    cb();
  };

  const linkClass =
    'block w-fit py-1 text-[15px] text-[#8C9BB3] hover:text-[#EEF3FA] transition-colors cursor-pointer rounded';

  return (
    <footer className="relative z-10 border-t border-white/[0.08] bg-[#0A1019] font-outfit text-[#8C9BB3] text-[15px] pt-14 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-16">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 md:pr-20">
        <div
          className={`grid gap-8 ${
            isMobile
              ? 'grid-cols-1'
              : isDesktop
              ? 'grid-cols-[2fr_1fr_1fr_1fr]'
              : 'grid-cols-2'
          }`}
        >
          {/* Column 1: Brand & Email */}
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 text-[#EEF3FA] font-semibold text-[18px] tracking-[0.02em]">
              <span className="grid place-items-center w-8 h-8 rounded-[9px] bg-[#EEF3FA] text-[#0A1019] shrink-0">
                <GraduationCap className="w-[18px] h-[18px]" />
              </span>
              <span>Xeusar</span>
            </div>
            <p className="mt-3 mb-1.5 text-[15px] text-[#8C9BB3] leading-relaxed max-w-[36ch]">
              Academic learning and collaboration platform.
            </p>
            <a
              href={GENERAL_CONTACT_MAILTO}
              className="inline-block py-1 text-[15px] text-[#38E1F2] hover:underline rounded break-all"
            >
              {XEUSAR_CONTACT_EMAIL}
            </a>
          </div>

          {/* Column 2: Platform */}
          <div className="min-w-0">
            <h4 className="text-[#EEF3FA] text-[14px] font-semibold mb-3">
              Platform
            </h4>
            <nav aria-label="Platform links">
              <a
                href="/library"
                onClick={e => handleLinkClick(e, onOpenLibrary)}
                className={linkClass}
              >
                Study Library
              </a>
              <button
                type="button"
                onClick={onOpenUpload}
                className={`${linkClass} text-left`}
              >
                Share notes
              </button>
              {onOpenApps && (
                <a
                  href="/apps"
                  onClick={e => handleLinkClick(e, onOpenApps)}
                  className={linkClass}
                >
                  PDF editor
                </a>
              )}
            </nav>
          </div>

          {/* Column 3: Company */}
          <div className="min-w-0">
            <h4 className="text-[#EEF3FA] text-[14px] font-semibold mb-3">
              Company
            </h4>
            <nav aria-label="Company links">
              {onOpenInfoCenter ? (
                <>
                  <a
                    href="/about"
                    onClick={e => handleLinkClick(e, () => onOpenInfoCenter('about'))}
                    className={linkClass}
                  >
                    About us
                  </a>
                  <a
                    href="/faq"
                    onClick={e => handleLinkClick(e, () => onOpenInfoCenter('faq'))}
                    className={linkClass}
                  >
                    FAQs
                  </a>
                </>
              ) : (
                <a href="/about" className={linkClass}>
                  About us
                </a>
              )}
            </nav>
          </div>

          {/* Column 4: Legal */}
          <div className="min-w-0">
            <h4 className="text-[#EEF3FA] text-[14px] font-semibold mb-3">
              Legal
            </h4>
            <nav aria-label="Legal links">
              {onOpenInfoCenter && (
                <>
                  <a
                    href="/terms"
                    onClick={e => handleLinkClick(e, () => onOpenInfoCenter('terms'))}
                    className={linkClass}
                  >
                    Terms and conditions
                  </a>
                  <a
                    href="/copyright"
                    onClick={e => handleLinkClick(e, () => onOpenInfoCenter('copyright'))}
                    className={linkClass}
                  >
                    Copyright policy
                  </a>
                </>
              )}
              {onOpenPrivacyPolicy && (
                <a
                  href="/privacy"
                  onClick={e => handleLinkClick(e, onOpenPrivacyPolicy)}
                  className={linkClass}
                >
                  Privacy policy
                </a>
              )}
            </nav>
          </div>
        </div>
      </div>
    </footer>
  );
};
