import React, { useState, useEffect } from 'react';
import { Mail, RefreshCw, CheckCircle2, AlertCircle, ArrowRight } from 'lucide-react';
import { SupabaseConfig } from '../types/index.ts';
import { getSupabaseInstance } from '../lib/supabaseClient.ts';
import { EMAIL_REDIRECT_URL } from './AuthPages.tsx';

interface VerificationBannerProps {
  email: string;
  supabaseConfig?: SupabaseConfig;
  currentTab?: string;
  onNavigateToVerify?: () => void;
}

export const VerificationBanner: React.FC<VerificationBannerProps> = ({
  email,
  supabaseConfig,
  currentTab,
  onNavigateToVerify,
}) => {
  const [isResending, setIsResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleResendEmail = async () => {
    if (!email || isResending || cooldown > 0) return;
    setFeedback(null);

    const supabase = supabaseConfig?.isConnected ? getSupabaseInstance(supabaseConfig) : null;
    if (!supabase) {
      setFeedback({
        type: 'error',
        message: 'Supabase authentication service is unavailable.',
      });
      return;
    }

    setIsResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: {
          emailRedirectTo: EMAIL_REDIRECT_URL,
        },
      });

      if (error) {
        const lowerMsg = error.message.toLowerCase();
        if (lowerMsg.includes('rate limit') || lowerMsg.includes('security purposes') || error.status === 429) {
          setCooldown(60);
          throw new Error('Please wait a moment before requesting another confirmation email.');
        }
        throw error;
      }

      setCooldown(60);
      setFeedback({
        type: 'success',
        message: `Confirmation link resent to ${email}. Check your inbox and spam folder.`,
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err?.message || 'Unable to resend confirmation email right now.',
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Email verification required"
      className="relative z-50 w-full bg-[#101826] border-b border-white/[0.08] text-[#EEF3FA] px-6 py-3"
    >
      <div className="max-w-[1160px] mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-[8px] bg-[#162033] border border-white/[0.08] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 text-[#38E1F2]">
            <Mail className="w-4 h-4" />
          </div>
          <div className="text-[14px] leading-snug">
            <span className="font-semibold text-[#EEF3FA]">Verify your email: </span>
            <span className="text-[#8C9BB3]">
              We sent a confirmation link to{' '}
              <span className="font-semibold text-[#EEF3FA] underline underline-offset-4 decoration-white/25">
                {email}
              </span>
              . Open the link in your inbox to unlock profile setup.
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <button
            type="button"
            onClick={handleResendEmail}
            disabled={isResending || cooldown > 0}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 rounded-[10px] text-[14px] font-medium bg-[#162033] hover:bg-white/[0.08] text-[#EEF3FA] border border-white/[0.08] hover:border-white/[0.16] transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isResending ? 'animate-spin' : ''}`} />
            {isResending ? (
              'Sending...'
            ) : cooldown > 0 ? (
              <span>
                Resend (<span className="num">{cooldown}s</span>)
              </span>
            ) : (
              'Resend email'
            )}
          </button>

          {onNavigateToVerify && currentTab !== 'login' && currentTab !== 'signup' && (
            <button
              type="button"
              onClick={onNavigateToVerify}
              className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 rounded-[10px] text-[14px] font-semibold bg-[#38E1F2] hover:opacity-90 text-[#04222A] transition-opacity cursor-pointer"
            >
              <span>Verification</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="max-w-[1160px] mx-auto mt-2.5 pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2 text-[14px]">
          <div className="flex items-center gap-2 text-[#EEF3FA]">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-[#38E1F2] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[#8C9BB3] hover:text-[#EEF3FA] text-[14px] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
};
