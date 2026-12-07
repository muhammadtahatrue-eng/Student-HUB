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
}

export const Footer: React.FC<FooterProps> = ({
  onOpenLibrary,
  onOpenUpload,
  onOpenInfoCenter,
  onOpenPrivacyPolicy,
}) => {
  return (
    <footer className="py-8 sm:py-10 px-4 sm:px-6 lg:px-8 pb-24 md:pb-10 border-t border-white/[0.08] bg-[#07090d] font-outfit text-white relative z-10">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6">
        <div className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-white/10 border border-white/15 flex items-center justify-center">
              <GraduationCap className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-display font-bold tracking-tight text-sm text-white">
              Xeusar
            </span>
          </div>
          <span className="text-[#7e8899] text-xs sm:ml-2">
            Academic Learning &amp; Study Archive
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:gap-5 text-xs text-white/60">
          <button
            type="button"
            onClick={onOpenLibrary}
            className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
          >
            Study Library
          </button>
          <button
            type="button"
            onClick={onOpenUpload}
            className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
          >
            Share Notes
          </button>
          {onOpenInfoCenter && (
            <>
              <button
                type="button"
                onClick={() => onOpenInfoCenter('about')}
                className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
              >
                About Us
              </button>
              <button
                type="button"
                onClick={() => onOpenInfoCenter('faq')}
                className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
              >
                FAQs
              </button>
              <button
                type="button"
                onClick={() => onOpenInfoCenter('terms')}
                className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
              >
                Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => onOpenInfoCenter('copyright')}
                className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
              >
                Copyright Policy
              </button>
            </>
          )}
          {onOpenPrivacyPolicy && (
            <button
              type="button"
              onClick={onOpenPrivacyPolicy}
              className="min-h-[36px] px-2 py-1.5 hover:text-white transition-colors cursor-pointer inline-flex items-center"
            >
              Privacy Policy
            </button>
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
