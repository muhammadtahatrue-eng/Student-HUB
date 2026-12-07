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
    <footer className="py-8 sm:py-10 px-4 sm:px-6 lg:px-8 pb-24 md:pb-10 border-t border-white/10 bg-[#030305]/90 backdrop-blur-xl font-outfit text-white relative z-10">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-5 sm:gap-6">
        <div className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-[#00f0ff] to-blue-600 shadow-[0_0_15px_rgba(0,240,255,0.4)] flex items-center justify-center">
              <GraduationCap className="w-4 h-4 text-black" />
            </div>
            <span className="font-display font-extrabold tracking-tight text-sm bg-gradient-to-r from-white to-cyan-200 bg-clip-text text-transparent">
              Xeusar
            </span>
          </div>
          <span className="text-white/45 text-xs sm:ml-2">
            Academic Learning &amp; Study Archive
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 sm:gap-5 text-xs text-white/60">
          <button
            type="button"
            onClick={onOpenLibrary}
            className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
          >
            Study Library
          </button>
          <button
            type="button"
            onClick={onOpenUpload}
            className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
          >
            Share Notes
          </button>
          {onOpenInfoCenter && (
            <>
              <button
                type="button"
                onClick={() => onOpenInfoCenter('about')}
                className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
              >
                About Us
              </button>
              <button
                type="button"
                onClick={() => onOpenInfoCenter('faq')}
                className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
              >
                FAQs
              </button>
              <button
                type="button"
                onClick={() => onOpenInfoCenter('terms')}
                className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
              >
                Terms &amp; Conditions
              </button>
              <button
                type="button"
                onClick={() => onOpenInfoCenter('copyright')}
                className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
              >
                Copyright Policy
              </button>
            </>
          )}
          {onOpenPrivacyPolicy && (
            <button
              type="button"
              onClick={onOpenPrivacyPolicy}
              className="min-h-[36px] px-2 py-1.5 hover:text-[#00f0ff] transition-colors cursor-pointer inline-flex items-center"
            >
              Privacy Policy
            </button>
          )}
          <a
            href={GENERAL_CONTACT_MAILTO}
            className="min-h-[36px] px-2 py-1.5 text-[#00f0ff] hover:text-cyan-200 font-jetbrains transition-colors inline-flex items-center"
          >
            {XEUSAR_CONTACT_EMAIL}
          </a>
        </div>
      </div>
    </footer>
  );
};
