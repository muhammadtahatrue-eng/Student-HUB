import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  BookOpen,
  GraduationCap,
  MessageSquare,
  Users,
  Mail,
  ShieldAlert,
  FileText,
  HelpCircle,
  Scale,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  ExternalLink
} from 'lucide-react';
import {
  XEUSAR_CONTACT_EMAIL,
  COPYRIGHT_REPORT_SUBJECT,
  COPYRIGHT_REPORT_MAILTO,
  GENERAL_CONTACT_MAILTO,
  InfoCenterSectionId,
  ABOUT_XEUSAR_CONTENT,
  FAQ_ITEMS,
  TERMS_AND_CONDITIONS_META,
  TERMS_SECTIONS,
  COPYRIGHT_REPORTING_CHECKLIST,
  UPLOAD_COPYRIGHT_NOTICE
} from '../data/legalAndInfoData.ts';

interface InfoCenterViewProps {
  initialSection?: InfoCenterSectionId;
  onBackToHome: () => void;
  onOpenLibrary: () => void;
  onOpenExplorePrograms?: () => void;
  onOpenForum?: () => void;
  onOpenPrivacyPolicy?: () => void;
}

export const InfoCenterView: React.FC<InfoCenterViewProps> = ({
  initialSection = 'about',
  onBackToHome,
  onOpenLibrary,
  onOpenExplorePrograms,
  onOpenForum,
  onOpenPrivacyPolicy
}) => {
  const [activeNav, setActiveNav] = useState<InfoCenterSectionId>(initialSection);
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({
    q1: true,
    q5: true,
    q9: true
  });

  useEffect(() => {
    setActiveNav(initialSection);
    if (initialSection === 'about') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const sectionElementId = `info-section-${initialSection}`;
    requestAnimationFrame(() => {
      const el = document.getElementById(sectionElementId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }, [initialSection]);

  const handleJumpToSection = (sectionId: InfoCenterSectionId) => {
    setActiveNav(sectionId);
    const el = document.getElementById(`info-section-${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const toggleFaq = (id: string) => {
    setOpenFaqIds((prev) => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  const expandAllFaqs = () => {
    const allOpen: Record<string, boolean> = {};
    FAQ_ITEMS.forEach((item) => {
      allOpen[item.id] = true;
    });
    setOpenFaqIds(allOpen);
  };

  const collapseAllFaqs = () => {
    setOpenFaqIds({});
  };

  const getOfferingIcon = (title: string) => {
    if (title === 'Study Library') return BookOpen;
    if (title === 'Academic Programs') return GraduationCap;
    if (title === 'Community Forum') return MessageSquare;
    return Users;
  };

  const getOfferingAction = (title: string) => {
    if (title === 'Study Library') return onOpenLibrary;
    if (title === 'Academic Programs') return onOpenExplorePrograms;
    if (title === 'Community Forum') return onOpenForum;
    return undefined;
  };

  // Helper to render FAQ answers with clickable team@xeusar.online links
  const renderFaqAnswer = (answer: string, isCopyright?: boolean) => {
    const parts = answer.split(XEUSAR_CONTACT_EMAIL);
    if (parts.length === 1) {
      return <span>{answer}</span>;
    }
    const mailtoHref = isCopyright ? COPYRIGHT_REPORT_MAILTO : GENERAL_CONTACT_MAILTO;
    return (
      <>
        {parts.map((part, index) => (
          <React.Fragment key={index}>
            {part}
            {index < parts.length - 1 && (
              <a
                href={mailtoHref}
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
      {/* Top Return & Page Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 mb-6">
        <button
          type="button"
          onClick={onBackToHome}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-[10px] bg-[#101826] hover:bg-[#162033] border border-white/[0.08] hover:border-white/[0.16] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer self-start"
        >
          <ArrowLeft className="w-4 h-4 text-[#8C9BB3]" />
          <span>Back to overview</span>
        </button>

        <div className="flex flex-wrap items-center gap-2 text-[14px] text-[#8C9BB3]">
          <span>Information center</span>
          <span className="text-white/25">·</span>
          <a
            href={GENERAL_CONTACT_MAILTO}
            className="text-[#EEF3FA] hover:text-[#38E1F2] underline underline-offset-4 rounded px-1 break-all"
          >
            {XEUSAR_CONTACT_EMAIL}
          </a>
        </div>
      </div>

      {/* Section Navigation Bar */}
      <nav
        aria-label="Information Center Sections"
        className="md:sticky md:top-24 z-30 mb-8 p-1.5 rounded-[14px] bg-[#101826] border border-white/[0.08] overflow-x-auto"
      >
        <div className="flex items-center gap-1.5 min-w-max">
          {[
            { id: 'about' as InfoCenterSectionId, label: 'About Xeusar', icon: Info },
            { id: 'faq' as InfoCenterSectionId, label: 'FAQs', icon: HelpCircle },
            { id: 'terms' as InfoCenterSectionId, label: 'Terms & Conditions', icon: Scale },
            {
              id: 'copyright' as InfoCenterSectionId,
              label: 'Copyright Policy',
              icon: ShieldAlert
            },
            { id: 'contact' as InfoCenterSectionId, label: 'Contact Us', icon: Mail }
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeNav === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleJumpToSection(tab.id)}
                className={`min-h-[44px] px-4 rounded-[10px] text-[14px] font-medium transition-colors cursor-pointer inline-flex items-center gap-2 whitespace-nowrap ${
                  isActive
                    ? 'bg-[#38E1F2] text-[#04222A] font-semibold'
                    : 'text-[#8C9BB3] hover:text-[#EEF3FA] hover:bg-[#162033]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div className="space-y-8">
        {/* 1. ABOUT XEUSAR SECTION */}
        <section
          id="info-section-about"
          aria-labelledby="heading-about-xeusar"
          className="scroll-mt-24 md:scroll-mt-36 rounded-[14px] border border-white/[0.08] bg-[#101826] p-6 sm:p-8 space-y-8"
        >
          <div className="border-b border-white/[0.08] pb-6">
            <div className="inline-flex items-center gap-2 text-[14px] font-medium text-[#8C9BB3] mb-2">
              <Info className="w-4 h-4 shrink-0 text-[#38E1F2]" />
              <span>{ABOUT_XEUSAR_CONTENT.title}</span>
            </div>
            <h1
              id="heading-about-xeusar"
              className="text-[28px] sm:text-[40px] font-semibold tracking-[-0.03em] text-[#EEF3FA] mb-4"
            >
              {ABOUT_XEUSAR_CONTENT.subtitle}
            </h1>
            <div className="space-y-3 max-w-3xl">
              {ABOUT_XEUSAR_CONTENT.introParagraphs.map((p, idx) => (
                <p key={idx} className="text-[15px] sm:text-[16px] text-[#8C9BB3] leading-relaxed">
                  {p}
                </p>
              ))}
            </div>
          </div>

          {/* Our Mission & Our Vision Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-6 rounded-[14px] bg-[#162033] border border-white/[0.08] space-y-2">
              <h2 className="text-[20px] font-semibold text-[#EEF3FA]">
                {ABOUT_XEUSAR_CONTENT.missionTitle}
              </h2>
              <p className="text-[15px] text-[#8C9BB3] leading-relaxed">
                {ABOUT_XEUSAR_CONTENT.missionText}
              </p>
            </div>

            <div className="p-6 rounded-[14px] bg-[#162033] border border-white/[0.08] space-y-2">
              <h2 className="text-[20px] font-semibold text-[#EEF3FA]">
                {ABOUT_XEUSAR_CONTENT.visionTitle}
              </h2>
              <p className="text-[15px] text-[#8C9BB3] leading-relaxed">
                {ABOUT_XEUSAR_CONTENT.visionText}
              </p>
            </div>
          </div>

          {/* What Xeusar Offers */}
          <div className="space-y-4">
            <h2 className="text-[22px] sm:text-[28px] font-semibold tracking-[-0.03em] text-[#EEF3FA]">
              {ABOUT_XEUSAR_CONTENT.offeringsTitle}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {ABOUT_XEUSAR_CONTENT.offerings.map((offering) => {
                const Icon = getOfferingIcon(offering.title);
                const action = getOfferingAction(offering.title);
                return (
                  <div
                    key={offering.title}
                    onClick={action}
                    className={`p-6 rounded-[14px] bg-[#162033] border border-white/[0.08] transition-colors flex flex-col justify-between ${
                      action ? 'hover:border-white/[0.16] cursor-pointer group' : ''
                    }`}
                  >
                    <div>
                      <div className="w-10 h-10 rounded-[10px] bg-[#101826] border border-white/[0.08] flex items-center justify-center text-[#38E1F2] mb-4">
                        <Icon className="w-4 h-4" />
                      </div>
                      <h3 className="text-[18px] font-semibold text-[#EEF3FA] mb-1.5">
                        {offering.title}
                      </h3>
                      <p className="text-[15px] text-[#8C9BB3] leading-relaxed">
                        {offering.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Our Commitment & Institutional Independence */}
          <div className="p-6 rounded-[14px] bg-[#162033] border border-white/[0.08] space-y-3">
            <h2 className="text-[20px] font-semibold text-[#EEF3FA]">
              {ABOUT_XEUSAR_CONTENT.commitmentTitle}
            </h2>
            {ABOUT_XEUSAR_CONTENT.commitmentParagraphs.map((paragraph, idx) => (
              <p
                key={idx}
                className={`text-[15px] leading-relaxed text-[#8C9BB3] ${
                  idx === 1 ? 'pt-3 border-t border-white/[0.08]' : ''
                }`}
              >
                {paragraph}
              </p>
            ))}
          </div>

          {/* Get in Touch Sub-panel */}
          <div className="p-6 rounded-[14px] bg-[#162033] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-[20px] font-semibold text-[#EEF3FA]">
                {ABOUT_XEUSAR_CONTENT.getInTouchTitle}
              </h2>
              <p className="text-[15px] text-[#EEF3FA]">
                {ABOUT_XEUSAR_CONTENT.getInTouchPrompt}
              </p>
              <p className="text-[14px] text-[#8C9BB3]">{ABOUT_XEUSAR_CONTENT.getInTouchClosing}</p>
            </div>
            <a
              href={GENERAL_CONTACT_MAILTO}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 rounded-[10px] bg-[#38E1F2] hover:opacity-90 text-[#04222A] text-[14px] font-semibold transition-opacity shrink-0 self-start sm:self-center"
            >
              <Mail className="w-4 h-4" />
              <span>{XEUSAR_CONTACT_EMAIL}</span>
            </a>
          </div>
        </section>

        {/* ==================================================================
            2. FREQUENTLY ASKED QUESTIONS SECTION
            ================================================================== */}
        <section
          id="info-section-faq"
          aria-labelledby="heading-faq"
          className="scroll-mt-24 md:scroll-mt-36 rounded-[14px] border border-white/[0.08] bg-[#101826] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.08] pb-6">
            <div>
              <div className="inline-flex items-center gap-2 text-[14px] font-medium text-[#8C9BB3] mb-2">
                <HelpCircle className="w-4 h-4 shrink-0 text-[#38E1F2]" />
                <span>Support &amp; Guidance</span>
              </div>
              <h2 id="heading-faq" className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.03em] text-[#EEF3FA]">
                Frequently Asked Questions
              </h2>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={expandAllFaqs}
                className="min-h-[36px] px-3.5 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer"
              >
                Expand all
              </button>
              <button
                type="button"
                onClick={collapseAllFaqs}
                className="min-h-[36px] px-3.5 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[14px] font-medium text-[#EEF3FA] transition-colors cursor-pointer"
              >
                Collapse all
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {FAQ_ITEMS.map((item) => {
              const isOpen = Boolean(openFaqIds[item.id]);
              const answerId = `faq-answer-${item.id}`;
              return (
                <div
                  key={item.id}
                  className={`rounded-[14px] border transition-colors ${
                    isOpen
                      ? 'border-white/[0.16] bg-[#162033]'
                      : 'border-white/[0.08] bg-[#162033]/60 hover:border-white/[0.16]'
                  }`}
                >
                  <h3>
                    <button
                      type="button"
                      onClick={() => toggleFaq(item.id)}
                      aria-expanded={isOpen}
                      aria-controls={answerId}
                      className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 cursor-pointer rounded-[14px]"
                    >
                      <span className="text-[16px] font-semibold text-[#EEF3FA]">
                        {item.question}
                      </span>
                      <span className="p-1.5 rounded-[8px] bg-[#101826] border border-white/[0.08] text-[#8C9BB3] shrink-0">
                        {isOpen ? (
                          <ChevronUp className="w-4 h-4" />
                        ) : (
                          <ChevronDown className="w-4 h-4" />
                        )}
                      </span>
                    </button>
                  </h3>
                  {isOpen && (
                    <div
                      id={answerId}
                      className="px-5 pb-5 pt-3 text-[15px] text-[#8C9BB3] leading-relaxed border-t border-white/[0.08]"
                    >
                      {renderFaqAnswer(item.answer, item.hasCopyrightMailto)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. TERMS & CONDITIONS SECTION */}
        <section
          id="info-section-terms"
          aria-labelledby="heading-terms"
          className="scroll-mt-24 md:scroll-mt-36 rounded-[14px] border border-white/[0.08] bg-[#101826] p-6 sm:p-8 space-y-8"
        >
          <div className="border-b border-white/[0.08] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-[14px] font-medium text-[#8C9BB3] mb-1.5">
                <Scale className="w-4 h-4 shrink-0 text-[#38E1F2]" />
                <span>Platform governance</span>
              </div>
              <h2 id="heading-terms" className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.03em] text-[#EEF3FA]">
                {TERMS_AND_CONDITIONS_META.pageTitle}
              </h2>
            </div>
            <div className="px-3.5 py-1.5 rounded-[8px] bg-[#162033] border border-white/[0.08] text-[14px] text-[#8C9BB3] self-start sm:self-auto">
              Last updated · {TERMS_AND_CONDITIONS_META.lastUpdated}
            </div>
          </div>

          <div className="space-y-8">
            {TERMS_SECTIONS.map((sec) => (
              <div
                key={sec.id}
                id={sec.id}
                className="space-y-3 pb-6 border-b border-white/[0.08] last:border-b-0 last:pb-0"
              >
                <h3 className="text-[20px] font-semibold text-[#EEF3FA] flex items-baseline gap-2.5">
                  <span className="text-[#8C9BB3] num text-[16px]">
                    {sec.number}
                  </span>
                  <span>{sec.title}</span>
                </h3>

                <div className="space-y-3 max-w-3xl text-[15px] text-[#8C9BB3] leading-relaxed">
                  {sec.paragraphs.map((p, idx) => (
                    <p key={idx}>{p}</p>
                  ))}

                  {sec.highlightText && (
                    <div className="p-4 rounded-[10px] bg-[#162033] border border-white/[0.08] text-[#EEF3FA] font-medium">
                      {sec.highlightText}
                    </div>
                  )}

                  {sec.isCopyrightReportingSection && (
                    <div className="p-5 rounded-[14px] bg-[#162033] border border-white/[0.08] space-y-2 my-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="text-[15px] text-[#EEF3FA]">
                          <span className="font-semibold text-[#EEF3FA]">Contact email: </span>
                          <a
                            href={COPYRIGHT_REPORT_MAILTO}
                            className="text-[#EEF3FA] hover:text-[#38E1F2] underline underline-offset-4 font-medium rounded px-0.5"
                          >
                            {XEUSAR_CONTACT_EMAIL}
                          </a>
                        </div>
                        <div className="text-[14px] text-[#8C9BB3]">
                          <span>Recommended subject: </span>
                          <span className="text-[#EEF3FA] font-medium">
                            {COPYRIGHT_REPORT_SUBJECT}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {sec.bulletIntro && (
                    <p className="font-semibold text-[#EEF3FA] pt-1">{sec.bulletIntro}</p>
                  )}

                  {sec.bullets && (
                    <ul className="list-disc list-inside space-y-1.5 pl-1 text-[#8C9BB3]">
                      {sec.bullets.map((bullet, idx) => (
                        <li key={idx}>{bullet}</li>
                      ))}
                    </ul>
                  )}

                  {sec.orderedList && (
                    <ol className="list-decimal list-inside space-y-1.5 pl-1 text-[#8C9BB3]">
                      {sec.orderedList.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ol>
                  )}

                  {sec.afterListParagraphs &&
                    sec.afterListParagraphs.map((p, idx) => <p key={idx}>{p}</p>)}

                  {sec.isContactSection && (
                    <div className="pt-2">
                      <span className="font-semibold text-[#EEF3FA]">Email: </span>
                      <a
                        href={GENERAL_CONTACT_MAILTO}
                        className="text-[#EEF3FA] hover:text-[#38E1F2] underline underline-offset-4 font-medium rounded px-0.5"
                      >
                        {XEUSAR_CONTACT_EMAIL}
                      </a>
                    </div>
                  )}

                  {sec.id === 'terms-3-11' && onOpenPrivacyPolicy && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={onOpenPrivacyPolicy}
                        className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[#EEF3FA] text-[14px] font-medium transition-colors cursor-pointer"
                      >
                        <FileText className="w-4 h-4 text-[#8C9BB3]" />
                        <span>Read Full Privacy Policy</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Dedicated Subsection within Terms & Conditions: Report Copyright Infringement */}
          <div
            id="info-section-copyright"
            className="scroll-mt-24 md:scroll-mt-36 mt-6 rounded-[14px] border border-white/[0.08] bg-[#162033] p-6 sm:p-8 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/[0.08] pb-4">
              <div>
                <div className="inline-flex items-center gap-2 text-[14px] font-medium text-[#8C9BB3] mb-1">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-[#38E1F2]" />
                  <span>Copyright policy &amp; reporting</span>
                </div>
                <h3 className="text-[22px] sm:text-[26px] font-semibold tracking-[-0.03em] text-[#EEF3FA]">
                  Report Copyright Infringement
                </h3>
              </div>

              <a
                href={COPYRIGHT_REPORT_MAILTO}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 rounded-[10px] bg-[#38E1F2] hover:opacity-90 text-[#04222A] text-[14px] font-semibold transition-opacity self-start sm:self-auto"
              >
                <Mail className="w-4 h-4" />
                <span>Send copyright report</span>
              </a>
            </div>

            <p className="text-[15px] text-[#8C9BB3] leading-relaxed max-w-3xl">
              Copyright owners and their authorized representatives may submit a report if they
              believe copyrighted material has been shared on Xeusar without authorization.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-[10px] bg-[#101826] border border-white/[0.08]">
                <div className="text-[13px] text-[#8C9BB3] mb-1">
                  Reporting email address
                </div>
                <a
                  href={COPYRIGHT_REPORT_MAILTO}
                  className="text-[15px] font-semibold text-[#EEF3FA] hover:text-[#38E1F2] underline underline-offset-4 rounded"
                >
                  {XEUSAR_CONTACT_EMAIL}
                </a>
              </div>

              <div className="p-4 rounded-[10px] bg-[#101826] border border-white/[0.08]">
                <div className="text-[13px] text-[#8C9BB3] mb-1">
                  Suggested email subject line
                </div>
                <div className="text-[15px] font-semibold text-[#EEF3FA]">
                  {COPYRIGHT_REPORT_SUBJECT}
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-[15px] font-semibold text-[#EEF3FA]">
                Information needed for review
              </h4>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {COPYRIGHT_REPORTING_CHECKLIST.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 p-3.5 rounded-[10px] bg-[#101826] border border-white/[0.08] text-[14px] text-[#8C9BB3]"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#38E1F2] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 rounded-[10px] bg-[#101826] border border-white/[0.08] text-[14px] text-[#8C9BB3] space-y-1.5 leading-relaxed">
              <p>
                <strong className="text-[#EEF3FA]">{UPLOAD_COPYRIGHT_NOTICE.label}</strong>{' '}
                {UPLOAD_COPYRIGHT_NOTICE.text}
              </p>
              <p>
                Reports are reviewed and appropriate action is taken based on the circumstances and
                applicable law, which may include removing or restricting access to reported
                material.
              </p>
            </div>
          </div>
        </section>

        {/* ==================================================================
            5. CONTACT US & PRIVACY POLICY NOTICE SECTION
            ================================================================== */}
        <section
          id="info-section-contact"
          aria-labelledby="heading-contact"
          className="scroll-mt-24 md:scroll-mt-36 grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          {/* Contact Us Card */}
          <div className="lg:col-span-7 rounded-[14px] border border-white/[0.08] bg-[#101826] p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-[14px] font-medium text-[#8C9BB3]">
                <Mail className="w-4 h-4 shrink-0 text-[#38E1F2]" />
                <span>Direct support &amp; inquiries</span>
              </div>
              <h2 id="heading-contact" className="text-[28px] font-semibold tracking-[-0.03em] text-[#EEF3FA]">
                Contact Us
              </h2>
              <p className="text-[15px] text-[#8C9BB3] leading-relaxed">
                Have questions about Xeusar, account support, inappropriate content reports,
                copyright concerns, or feature suggestions? Reach our team directly by email.
              </p>
            </div>

            <div className="p-5 rounded-[14px] bg-[#162033] border border-white/[0.08] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13px] text-[#8C9BB3]">
                    Official platform email
                  </div>
                  <a
                    href={GENERAL_CONTACT_MAILTO}
                    className="text-[16px] sm:text-[18px] font-semibold text-[#EEF3FA] hover:text-[#38E1F2] underline underline-offset-4 rounded break-all"
                  >
                    {XEUSAR_CONTACT_EMAIL}
                  </a>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={GENERAL_CONTACT_MAILTO}
                    className="min-h-[44px] px-4 rounded-[10px] bg-[#38E1F2] text-[#04222A] hover:opacity-90 text-[14px] font-semibold transition-opacity inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-4 h-4" />
                    <span>Email team</span>
                  </a>
                  <a
                    href={COPYRIGHT_REPORT_MAILTO}
                    className="min-h-[44px] px-4 rounded-[10px] bg-[#101826] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[#EEF3FA] text-[14px] font-medium transition-colors inline-flex items-center gap-1.5"
                  >
                    <ShieldAlert className="w-4 h-4 text-[#8C9BB3]" />
                    <span>Copyright request</span>
                  </a>
                </div>
              </div>
              <p className="text-[14px] text-[#8C9BB3] pt-2.5 border-t border-white/[0.08]">
                Security reminder: Never send your password, verification codes, or other
                authentication secrets in your email.
              </p>
            </div>
          </div>

          {/* Privacy Policy Information Card */}
          <div className="lg:col-span-5 rounded-[14px] border border-white/[0.08] bg-[#101826] p-6 sm:p-8 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 text-[14px] font-medium text-[#8C9BB3]">
                <FileText className="w-4 h-4 shrink-0 text-[#38E1F2]" />
                <span>Privacy documentation</span>
              </div>
              <h2 className="text-[24px] font-semibold tracking-[-0.03em] text-[#EEF3FA]">Privacy Policy</h2>
              <p className="text-[15px] text-[#8C9BB3] leading-relaxed">
                Review our dedicated Privacy Policy to learn how Xeusar collects, uses, stores, and
                protects personal information across our authentication, database, storage, and email
                services.
              </p>
              {onOpenPrivacyPolicy && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={onOpenPrivacyPolicy}
                    className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-[10px] bg-[#162033] hover:bg-white/[0.08] border border-white/[0.08] hover:border-white/[0.16] text-[#EEF3FA] text-[14px] font-medium transition-colors cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#8C9BB3]" />
                    <span>Open Privacy Policy</span>
                  </button>
                </div>
              )}
              <p className="text-[14px] text-[#8C9BB3] leading-relaxed pt-1">
                For questions regarding your account data or privacy requests, please contact{' '}
                <a
                  href={GENERAL_CONTACT_MAILTO}
                  className="text-[#EEF3FA] hover:text-[#38E1F2] underline underline-offset-4 rounded"
                >
                  {XEUSAR_CONTACT_EMAIL}
                </a>{' '}
                with only the details necessary to explain your request.
              </p>
            </div>

            <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between">
              <button
                type="button"
                onClick={onBackToHome}
                className="inline-flex items-center gap-2 text-[14px] font-medium text-[#EEF3FA] hover:text-[#38E1F2] transition-colors cursor-pointer rounded px-1 py-0.5"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to homepage</span>
              </button>
              <button
                type="button"
                onClick={onOpenLibrary}
                className="inline-flex items-center gap-1.5 text-[14px] font-medium text-[#8C9BB3] hover:text-[#EEF3FA] transition-colors cursor-pointer rounded px-1 py-0.5"
              >
                <span>Browse Study Library</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
