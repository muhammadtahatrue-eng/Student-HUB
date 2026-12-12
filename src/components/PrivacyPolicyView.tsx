import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Shield,
  Lock,
  Database,
  Server,
  Mail,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Scale,
  Info,
  BookOpen,
  ListFilter,
  ChevronDown
} from 'lucide-react';
import {
  PRIVACY_POLICY_META,
  PRIVACY_POLICY_SECTIONS,
  PRIVACY_INQUIRY_MAILTO,
  ACCOUNT_DELETION_MAILTO,
  XEUSAR_CONTACT_EMAIL,
  GENERAL_CONTACT_MAILTO
} from '../data/privacyPolicyData.ts';
import { InfoCenterSectionId } from '../data/legalAndInfoData.ts';

interface PrivacyPolicyViewProps {
  onBackToHome: () => void;
  onOpenLibrary: () => void;
  onOpenInfoCenter?: (section?: InfoCenterSectionId) => void;
}

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({
  onBackToHome,
  onOpenLibrary,
  onOpenInfoCenter
}) => {
  const [activeSectionId, setActiveSectionId] = useState<string>(
    PRIVACY_POLICY_SECTIONS[0]?.id || 'privacy-3-1'
  );
  const [tocOpen, setTocOpen] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleJumpToSection = (sectionId: string) => {
    setActiveSectionId(sectionId);
    setTocOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Render text with clickable team@xeusar.online links
  const renderFormattedText = (text: string) => {
    const parts = text.split(XEUSAR_CONTACT_EMAIL);

    if (parts.length === 1) {
      return <span>{text}</span>;
    }

    return (
      <>
        {parts.map((part, idx) => (
          <React.Fragment key={idx}>
            {part}
            {idx < parts.length - 1 && (
              <a
                href={GENERAL_CONTACT_MAILTO}
                className="text-[#EEF3FA] hover:text-[#38E1F2] underline underline-offset-4 font-medium rounded px-0.5"
              >
                {XEUSAR_CONTACT_EMAIL}
              </a>
            )}
          </React.Fragment>
        ))}
      </>
    );
  };

  return (
    <div className="relative z-10 max-w-[1160px] w-full mx-auto px-6 pt-6 sm:pt-10 pb-24 md:pb-16 font-outfit text-[#EEF3FA]">
      {/* Top Return & Legal Context Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-6">
        <button
          type="button"
          onClick={onBackToHome}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-[10px] bg-[#101826] hover:bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4 text-[#8C9BB3]" />
          <span>Back to overview</span>
        </button>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[14px] text-[#8C9BB3]">
          {onOpenInfoCenter && (
            <>
              <button
                type="button"
                onClick={() => onOpenInfoCenter('about')}
                className="hover:text-[#EEF3FA] transition-colors cursor-pointer inline-flex items-center gap-1.5 py-1"
              >
                <Info className="w-4 h-4 text-[#8C9BB3]" />
                <span>About Us</span>
              </button>
              <span className="text-white/25">·</span>
              <button
                type="button"
                onClick={() => onOpenInfoCenter('terms')}
                className="hover:text-[#EEF3FA] transition-colors cursor-pointer inline-flex items-center gap-1.5 py-1"
              >
                <Scale className="w-4 h-4 text-[#8C9BB3]" />
                <span>Terms &amp; Conditions</span>
              </button>
              <span className="text-white/25">·</span>
            </>
          )}
          <a
            href={GENERAL_CONTACT_MAILTO}
            className="text-[#EEF3FA] hover:text-[#38E1F2] underline underline-offset-4 rounded px-1 break-all"
          >
            {XEUSAR_CONTACT_EMAIL}
          </a>
        </div>
      </div>

      {/* Hero Banner Header */}
      <header className="rounded-[14px] border border-white/[0.08] bg-[#101826] p-6 sm:p-8 mb-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-white/[0.08] pb-6">
          <div className="space-y-3 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-[14px] font-medium text-[#8C9BB3]">
              <Shield className="w-4 h-4 shrink-0 text-[#38E1F2]" />
              <span>{PRIVACY_POLICY_META.eyebrow}</span>
            </div>
            <h1 className="text-[28px] sm:text-[40px] font-semibold tracking-[-0.03em] text-[#EEF3FA]">
              {PRIVACY_POLICY_META.pageTitle}
            </h1>
            <p className="text-[15px] sm:text-[16px] text-[#8C9BB3] leading-relaxed">
              {PRIVACY_POLICY_META.summary}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[14px] text-[#8C9BB3] shrink-0">
            <span className="px-3 py-1.5 rounded-[8px] bg-[#162033] border border-white/[0.08]">
              Effective <span className="text-[#EEF3FA] font-medium">{PRIVACY_POLICY_META.effectiveDate}</span>
            </span>
            <span className="px-3 py-1.5 rounded-[8px] bg-[#162033] border border-white/[0.08]">
              Updated {PRIVACY_POLICY_META.lastUpdated}
            </span>
          </div>
        </div>

        {/* Key Privacy Highlights Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6">
          <div className="p-4 rounded-[14px] bg-[#162033] border border-white/[0.08] flex items-start gap-3">
            <Lock className="w-4 h-4 text-[#38E1F2] shrink-0 mt-0.5" />
            <div>
              <div className="text-[15px] font-semibold text-[#EEF3FA] mb-1">No sale of personal data</div>
              <p className="text-[14px] text-[#8C9BB3] leading-relaxed">
                Xeusar never sells or rents student personal information to advertisers or data brokers.
              </p>
            </div>
          </div>

          <div className="p-4 rounded-[14px] bg-[#162033] border border-white/[0.08] flex items-start gap-3">
            <Server className="w-4 h-4 text-[#38E1F2] shrink-0 mt-0.5" />
            <div>
              <div className="text-[15px] font-semibold text-[#EEF3FA] mb-1">Verified infrastructure</div>
              <p className="text-[14px] text-[#8C9BB3] leading-relaxed">
                Powered by Supabase (Auth, Database &amp; Storage), Cloudflare (Hosting), and Resend (Email).
              </p>
            </div>
          </div>

          <div className="p-4 rounded-[14px] bg-[#162033] border border-white/[0.08] flex items-start gap-3">
            <Database className="w-4 h-4 text-[#38E1F2] shrink-0 mt-0.5" />
            <div>
              <div className="text-[15px] font-semibold text-[#EEF3FA] mb-1">Essential storage only</div>
              <p className="text-[14px] text-[#8C9BB3] leading-relaxed">
                Uses localStorage &amp; session tokens for authentication and preferences—no ad trackers.
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Layout: Interactive Table of Contents + Full Policy Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Table of Contents Navigation (Sticky on Desktop, Collapsible on Mobile/Tablet) */}
        <aside
          aria-label="Privacy Policy Table of Contents"
          className="lg:col-span-4 lg:sticky lg:top-20 rounded-[14px] border border-white/[0.08] bg-[#101826] p-5"
        >
          <button
            type="button"
            onClick={() => setTocOpen((prev) => !prev)}
            aria-expanded={tocOpen}
            className="lg:hidden w-full flex items-center justify-between gap-2 min-h-[44px] text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <ListFilter className="w-4 h-4 text-[#38E1F2] shrink-0" />
              <span className="text-[15px] font-semibold text-[#EEF3FA]">
                Table of contents (<span className="num">{PRIVACY_POLICY_SECTIONS.length}</span>)
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#8C9BB3] transition-transform ${tocOpen ? 'rotate-180' : ''}`}
            />
          </button>

          <div className="hidden lg:flex items-center gap-2 pb-3 mb-3 border-b border-white/[0.08]">
            <ListFilter className="w-4 h-4 text-[#38E1F2] shrink-0" />
            <h2 className="text-[15px] font-semibold text-[#EEF3FA]">
              Table of contents
            </h2>
          </div>

          <nav
            className={`${tocOpen ? 'grid mt-3 pt-3 border-t border-white/[0.08]' : 'hidden'} lg:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1`}
          >
            {PRIVACY_POLICY_SECTIONS.map((sec) => {
              const isActive = activeSectionId === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handleJumpToSection(sec.id)}
                  className={`w-full min-h-[44px] text-left px-3 rounded-[10px] text-[14px] font-medium transition-colors cursor-pointer flex items-center gap-2.5 ${
                    isActive
                      ? 'bg-[#162033] text-[#EEF3FA] border border-white/[0.16] font-semibold'
                      : 'text-[#8C9BB3] hover:text-[#EEF3FA] hover:bg-[#162033]/60 border border-transparent'
                  }`}
                >
                  <span className="num text-[13px] text-[#8C9BB3] shrink-0">
                    {sec.number}
                  </span>
                  <span className="truncate">{sec.shortTitle}</span>
                </button>
              );
            })}
          </nav>

          {/* Direct Privacy Support Mini Card */}
          <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-2.5">
            <div className="text-[14px] text-[#8C9BB3]">
              Privacy &amp; data requests
            </div>
            <a
              href={PRIVACY_INQUIRY_MAILTO}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-[10px] bg-[#38E1F2] hover:opacity-90 text-[#04222A] text-[14px] font-semibold transition-opacity"
            >
              <Mail className="w-4 h-4" />
              <span>{XEUSAR_CONTACT_EMAIL}</span>
            </a>
          </div>
        </aside>

        {/* Policy Sections Column */}
        <div className="lg:col-span-8 rounded-[14px] border border-white/[0.08] bg-[#101826] p-6 sm:p-8 space-y-8">
          {PRIVACY_POLICY_SECTIONS.map((sec) => (
            <section
              key={sec.id}
              id={sec.id}
              aria-labelledby={`heading-${sec.id}`}
              className="scroll-mt-24 space-y-4 pb-8 border-b border-white/[0.08] last:border-b-0 last:pb-0"
            >
              <h2
                id={`heading-${sec.id}`}
                className="text-[20px] sm:text-[24px] font-semibold tracking-[-0.02em] text-[#EEF3FA] flex items-baseline gap-2.5"
              >
                <span className="text-[#8C9BB3] num text-[16px] shrink-0">
                  {sec.number}
                </span>
                <span>{sec.title}</span>
              </h2>

              <div className="space-y-3.5 text-[15px] text-[#8C9BB3] leading-relaxed">
                {sec.paragraphs.map((p, idx) => (
                  <p key={idx}>{renderFormattedText(p)}</p>
                ))}

                {/* Subsections (e.g., 3.2 Information We Collect & 3.5 How Information Is Shared) */}
                {sec.subsections && (
                  <div className="space-y-4 pt-1">
                    {sec.subsections.map((sub, idx) => (
                      <div
                        key={idx}
                        className="p-5 rounded-[14px] bg-[#162033] border border-white/[0.08] space-y-2"
                      >
                        <h3 className="text-[16px] font-semibold text-[#EEF3FA]">
                          {sub.title}
                        </h3>
                        {sub.description && (
                          <p className="text-[15px] text-[#8C9BB3]">
                            {renderFormattedText(sub.description)}
                          </p>
                        )}
                        {sub.bullets && (
                          <ul className="list-disc list-inside space-y-1.5 pl-1 text-[15px] text-[#8C9BB3]">
                            {sub.bullets.map((b, bIdx) => (
                              <li key={bIdx}>{renderFormattedText(b)}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Standard Bullet List */}
                {sec.bulletIntro && (
                  <p className="font-semibold text-[#EEF3FA] pt-1">{sec.bulletIntro}</p>
                )}

                {sec.bullets && (
                  <ul className="space-y-2 pt-1">
                    {sec.bullets.map((bullet, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2.5 p-3.5 rounded-[10px] bg-[#162033] border border-white/[0.08] text-[15px] text-[#8C9BB3]"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#38E1F2] shrink-0 mt-1" />
                        <span>{renderFormattedText(bullet)}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {/* Third-Party Service Providers Cards (Section 3.4) */}
                {sec.providers && (
                  <div className="grid grid-cols-1 gap-3.5 pt-2">
                    {sec.providers.map((provider) => (
                      <div
                        key={provider.name}
                        className="p-5 rounded-[14px] bg-[#162033] border border-white/[0.08] space-y-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[16px] font-semibold text-[#EEF3FA]">
                            {provider.name}
                          </span>
                          <span aria-hidden="true" className="text-white/25">·</span>
                          <span className="text-[14px] text-[#8C9BB3]">
                            {provider.role}
                          </span>
                        </div>
                        <p className="text-[15px] text-[#8C9BB3] leading-relaxed">
                          {renderFormattedText(provider.description)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Highlight / Callout Box */}
                {sec.highlightBox && (
                  <div className="p-5 rounded-[14px] bg-[#162033] border border-white/[0.12] space-y-1.5">
                    {sec.highlightBox.title && (
                      <div className="flex items-center gap-2 font-semibold text-[15px] text-[#EEF3FA]">
                        {sec.highlightBox.tone === 'amber' ? (
                          <AlertTriangle className="w-4 h-4 text-[#8C9BB3] shrink-0" />
                        ) : (
                          <Shield className="w-4 h-4 text-[#38E1F2] shrink-0" />
                        )}
                        <span>{sec.highlightBox.title}</span>
                      </div>
                    )}
                    <p className="text-[15px] leading-relaxed text-[#EEF3FA]">
                      {renderFormattedText(sec.highlightBox.text)}
                    </p>
                  </div>
                )}

                {/* Additional Paragraphs After Lists/Tables */}
                {sec.afterParagraphs &&
                  sec.afterParagraphs.map((p, idx) => (
                    <p key={idx}>{renderFormattedText(p)}</p>
                  ))}

                {/* Contact Section Card (Section 3.14) */}
                {sec.isContactSection && (
                  <div className="mt-4 p-6 rounded-[14px] bg-[#162033] border border-white/[0.08] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-[10px] bg-[#101826] border border-white/[0.08]">
                        <div className="text-[13px] text-[#8C9BB3] mb-1">
                          Privacy &amp; support email
                        </div>
                        <a
                          href={GENERAL_CONTACT_MAILTO}
                          className="text-[15px] font-semibold text-[#EEF3FA] hover:text-[#38E1F2] underline underline-offset-4 rounded break-all"
                        >
                          {XEUSAR_CONTACT_EMAIL}
                        </a>
                      </div>

                      <div className="p-4 rounded-[10px] bg-[#101826] border border-white/[0.08]">
                        <div className="text-[13px] text-[#8C9BB3] mb-1">
                          Platform
                        </div>
                        <button
                          type="button"
                          onClick={onBackToHome}
                          className="text-[15px] font-semibold text-[#EEF3FA] hover:text-[#38E1F2] underline underline-offset-4 inline-flex items-center gap-1.5 cursor-pointer rounded"
                        >
                          <span>Xeusar — Free Educational Platform</span>
                          <ExternalLink className="w-3.5 h-3.5 text-[#8C9BB3] shrink-0" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <a
                        href={PRIVACY_INQUIRY_MAILTO}
                        className="min-h-[44px] px-4 rounded-[10px] bg-[#38E1F2] hover:opacity-90 text-[#04222A] text-[14px] font-semibold transition-opacity inline-flex items-center gap-2"
                      >
                        <Mail className="w-4 h-4" />
                        <span>Send privacy inquiry</span>
                      </a>
                      <a
                        href={ACCOUNT_DELETION_MAILTO}
                        className="min-h-[44px] px-4 rounded-[10px] bg-[#101826] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[#EEF3FA] text-[14px] font-medium transition-colors inline-flex items-center gap-2"
                      >
                        <Mail className="w-4 h-4 text-[#8C9BB3]" />
                        <span>Request account deletion</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </section>
          ))}

          {/* Bottom Navigation Bar inside Policy Document */}
          <div className="pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackToHome}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-[10px] bg-[#38E1F2] text-[#04222A] hover:opacity-90 text-[14px] font-semibold transition-opacity cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to overview</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              {onOpenInfoCenter && (
                <button
                  type="button"
                  onClick={() => onOpenInfoCenter('terms')}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer"
                >
                  <Scale className="w-4 h-4 text-[#8C9BB3]" />
                  <span>Terms &amp; Conditions</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenLibrary}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[#8C9BB3]" />
                <span>Study Library</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
