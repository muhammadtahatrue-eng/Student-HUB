import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  KeyRound,
  ShieldCheck
} from 'lucide-react';
import { StudentUser, SupabaseConfig } from '../types/index.ts';
import { getSupabaseInstance } from '../lib/supabaseClient.ts';
import {
  validateEmailFormat,
  validatePasswordStrength,
  fetchAuthenticatedUserProfile
} from '../lib/profileService.ts';
import { OnboardingWalkthrough } from './OnboardingWalkthrough.tsx';

export type AuthPageMode = 'login' | 'signup' | 'forgot-password' | 'reset-password';

/**
 * Production root URL for Supabase email confirmation redirects.
 * Must NOT contain a #hash fragment so Supabase can cleanly append callback tokens/codes.
 */
export const EMAIL_REDIRECT_URL =
  typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/`
    : '/';

/**
 * Production URL for Supabase password recovery redirects.
 * Uses a query parameter (?type=recovery) with no #hash fragment so PKCE and implicit flows
 * both preserve recovery state without double-hash collisions.
 */
export const PASSWORD_RESET_REDIRECT_URL =
  typeof window !== 'undefined' && window.location?.origin
    ? `${window.location.origin}/?type=recovery`
    : '/?type=recovery';

export interface AuthCallbackBanner {
  type: 'success' | 'error' | 'info';
  text: string;
}

interface AuthPagesProps {
  mode: AuthPageMode;
  onChangeMode: (mode: AuthPageMode) => void;
  supabaseConfig: SupabaseConfig;
  onAuthenticated: (user: StudentUser, isNewSignup?: boolean) => void;
  onBackToHome: () => void;
  onOpenBackendConfig?: () => void;
  initialVerificationPendingEmail?: string | null;
  onVerificationPendingChange?: (email: string | null) => void;
  externalBannerMessage?: AuthCallbackBanner | null;
  onClearExternalBanner?: () => void;
}

export const AuthPages: React.FC<AuthPagesProps> = ({
  mode,
  onChangeMode,
  supabaseConfig,
  onAuthenticated,
  onBackToHome,
  onOpenBackendConfig,
  initialVerificationPendingEmail,
  onVerificationPendingChange,
  externalBannerMessage,
  onClearExternalBanner
}) => {
  // Login & Password Recovery form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Show/hide password controls
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Submission & validation feedback state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [verificationPendingEmail, setVerificationPendingEmail] = useState<string | null>(
    initialVerificationPendingEmail || null
  );
  const [unconfirmedLoginBanner, setUnconfirmedLoginBanner] = useState<AuthCallbackBanner | null>(
    null
  );

  // Sync external verification-pending email (e.g. when unverified session is detected)
  useEffect(() => {
    if (initialVerificationPendingEmail) {
      setVerificationPendingEmail(initialVerificationPendingEmail);
    }
  }, [initialVerificationPendingEmail]);

  // Clear messages when switching modes
  useEffect(() => {
    setErrorMsg(null);
    setInfoMsg(null);
    setUnconfirmedLoginBanner(null);
    if (!initialVerificationPendingEmail) {
      setVerificationPendingEmail(null);
    }
  }, [mode, initialVerificationPendingEmail]);

  const getPasswordResetRedirectUrl = () => {
    return PASSWORD_RESET_REDIRECT_URL;
  };

  // ============================================================================
  // LOGIN HANDLER
  // ============================================================================
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMsg(null);
    setInfoMsg(null);
    setUnconfirmedLoginBanner(null);
    onClearExternalBanner?.();

    const cleanEmail = email.trim().toLowerCase();
    const emailCheck = validateEmailFormat(cleanEmail);
    if (!emailCheck.valid) {
      setErrorMsg(emailCheck.error || 'Please enter a valid email address.');
      return;
    }

    if (!password) {
      setErrorMsg('Please enter your password.');
      return;
    }

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setErrorMsg(
        'Authentication service is not configured yet. Please configure your project URL and Anon Key to log in.'
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password
      });

      if (error) {
        const lower = error.message.toLowerCase();
        if (lower.includes('invalid login credentials')) {
          setErrorMsg(
            'Invalid email address or password. Please check your credentials and try again.'
          );
        } else if (lower.includes('email not confirmed') || lower.includes('email_not_confirmed')) {
          setVerificationPendingEmail(cleanEmail);
          onVerificationPendingChange?.(cleanEmail);
          setUnconfirmedLoginBanner({
            type: 'info',
            text: 'Your email address has not been verified yet. Please open the confirmation link sent to your email or resend a new link below to unlock Step 2.'
          });
          setPassword('');
        } else {
          setErrorMsg(error.message);
        }
        setIsSubmitting(false);
        return;
      }

      if (!data.user || !data.session) {
        setErrorMsg('Unable to establish an authenticated session. Please try again.');
        setIsSubmitting(false);
        return;
      }

      // Strictly enforce email_confirmed_at check even if Supabase returned a session
      if (!data.user.email_confirmed_at) {
        await supabase.auth.signOut().catch(() => {});
        try {
          localStorage.removeItem('studyvault_active_user');
        } catch {}
        setVerificationPendingEmail(cleanEmail);
        onVerificationPendingChange?.(cleanEmail);
        setUnconfirmedLoginBanner({
          type: 'info',
          text: 'Please verify your email address before signing in. Open the link in your inbox or resend a verification email below.'
        });
        setPassword('');
        setIsSubmitting(false);
        return;
      }

      setVerificationPendingEmail(null);
      setUnconfirmedLoginBanner(null);
      onVerificationPendingChange?.(null);
      const hydratedUser = await fetchAuthenticatedUserProfile(supabase, data.user);
      setIsSubmitting(false);
      onAuthenticated(hydratedUser, false);
    } catch (err: any) {
      setErrorMsg(
        err?.message || 'Network failure while signing in. Please check your connection.'
      );
      setIsSubmitting(false);
    }
  };

  // ============================================================================
  // PASSWORD RECOVERY REQUEST HANDLER
  // ============================================================================
  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMsg(null);
    setInfoMsg(null);

    const emailCheck = validateEmailFormat(email);
    if (!emailCheck.valid) {
      setErrorMsg(emailCheck.error || 'Please enter a valid email address.');
      return;
    }

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setErrorMsg('Authentication service is not configured yet.');
      return;
    }

    setIsSubmitting(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: getPasswordResetRedirectUrl()
      });

      if (error) {
        setErrorMsg(error.message);
      } else {
        setInfoMsg(
          'Password recovery instructions have been sent to your email address. Open the link in your email to set a new password.'
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to send password recovery email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ============================================================================
  // SET NEW PASSWORD HANDLER (Recovery Flow)
  // ============================================================================
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMsg(null);
    setInfoMsg(null);

    const passCheck = validatePasswordStrength(password);
    if (!passCheck.valid) {
      setErrorMsg(passCheck.error || 'Password must be at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    const supabase = getSupabaseInstance(supabaseConfig);
    if (!supabase) {
      setErrorMsg('Authentication service is not configured.');
      return;
    }

    setIsSubmitting(true);

    try {
      const { data, error } = await supabase.auth.updateUser({
        password
      });

      if (error) {
        setErrorMsg(error.message);
        setIsSubmitting(false);
        return;
      }

      let updatedAuthUser = data.user ?? null;
      if (!updatedAuthUser || !updatedAuthUser.email_confirmed_at) {
        const { data: freshData } = await supabase.auth.getUser();
        if (freshData?.user) {
          updatedAuthUser = freshData.user;
        }
      }

      setPassword('');
      setConfirmPassword('');
      setInfoMsg('Your password has been updated. Redirecting...');

      if (updatedAuthUser && updatedAuthUser.email_confirmed_at) {
        const hydratedUser = await fetchAuthenticatedUserProfile(supabase, updatedAuthUser);
        setTimeout(() => {
          onAuthenticated(hydratedUser, false);
        }, 900);
      } else {
        setTimeout(() => {
          onChangeMode('login');
        }, 900);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not update password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (mode === 'signup' || (verificationPendingEmail && mode === 'login')) {
    return (
      <OnboardingWalkthrough
        stageMode="step1"
        supabaseConfig={supabaseConfig}
        initialVerificationPendingEmail={verificationPendingEmail}
        onVerificationPendingChange={(pendingEmail) => {
          setVerificationPendingEmail(pendingEmail);
          onVerificationPendingChange?.(pendingEmail);
        }}
        externalBannerMessage={externalBannerMessage || unconfirmedLoginBanner}
        onClearExternalBanner={() => {
          setUnconfirmedLoginBanner(null);
          onClearExternalBanner?.();
        }}
        onStep1Authenticated={onAuthenticated}
        onSwitchToLogin={() => {
          setVerificationPendingEmail(null);
          setUnconfirmedLoginBanner(null);
          onVerificationPendingChange?.(null);
          onChangeMode('login');
        }}
        onBackToHome={onBackToHome}
        onOpenBackendConfig={onOpenBackendConfig}
      />
    );
  }

  return (
    <div className="relative z-10 flex-1 flex flex-col justify-center items-center px-4 py-6 sm:py-16 pb-24 md:pb-16 font-outfit">
      <div className="w-full max-w-md">
        {/* Top Back to Xeusar Navigation */}
        <div className="flex items-center justify-between mb-5 sm:mb-6">
          <button
            type="button"
            onClick={onBackToHome}
            className="min-h-[40px] inline-flex items-center gap-2 text-xs font-medium text-white/60 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Xeusar</span>
          </button>

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-white rounded-lg flex items-center justify-center">
              <GraduationCap className="w-4 h-4 text-black" />
            </div>
            <span className="text-sm font-bold tracking-tight uppercase text-white">
              Xeusar
            </span>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-[#080a0f]/95 border border-white/15 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-[0_25px_80px_rgba(0,0,0,0.9)] backdrop-blur-2xl">
          {/* External Callback Feedback Banner (e.g. Expired / Invalid Verification Link or Confirmation Success) */}
          {externalBannerMessage && (
            <div
              role={externalBannerMessage.type === 'error' ? 'alert' : 'status'}
              className={`mb-5 p-3.5 rounded-xl text-xs flex items-start gap-2.5 border ${
                externalBannerMessage.type === 'error'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                  : externalBannerMessage.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                  : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-200'
              }`}
            >
              {externalBannerMessage.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 leading-relaxed">{externalBannerMessage.text}</div>
            </div>
          )}

          {/* Header */}
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 text-cyan-300 text-[10px] font-mono uppercase tracking-[0.18em] mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {mode === 'login'
                  ? 'Xeusar Account Access'
                  : mode === 'forgot-password'
                  ? 'Password Recovery'
                  : 'Set New Password'}
              </span>
            </div>

            <h1 className="text-2xl font-bold text-white tracking-tight">
              {mode === 'login'
                ? 'Log in to Xeusar'
                : mode === 'forgot-password'
                ? 'Reset your password'
                : 'Choose a new password'}
            </h1>
            <p className="text-xs text-white/60 mt-1 leading-relaxed">
              {mode === 'login'
                ? 'Sign in with your verified email and password to access your academic workspace.'
                : mode === 'forgot-password'
                ? 'Enter the email address associated with your Xeusar account to receive a recovery link.'
                : 'Enter and confirm your new password below.'}
            </p>
          </div>

          {/* Error Alert */}
          {errorMsg && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <p className="leading-relaxed">{errorMsg}</p>
                {!supabaseConfig.isConnected && onOpenBackendConfig && (
                  <button
                    type="button"
                    onClick={onOpenBackendConfig}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-[11px] transition-colors cursor-pointer"
                  >
                    <span>Configure Connection</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Success / Info Alert */}
          {infoMsg && (
            <div
              role="status"
              className="mb-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{infoMsg}</span>
            </div>
          )}

          {/* ============================================================
              1. CUSTOM XEUSAR LOGIN PAGE FORM
              ============================================================ */}
              {mode === 'login' && (
                <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
                  {/* Email Address */}
                  <div>
                    <label
                      htmlFor="xeusar-login-email"
                      className="block text-xs font-semibold text-white/85 mb-1.5"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="xeusar-login-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-sm sm:text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="xeusar-login-password"
                        className="block text-xs font-semibold text-white/85"
                      >
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => onChangeMode('forgot-password')}
                        className="text-[11px] font-medium text-cyan-300 hover:text-cyan-200 transition-colors cursor-pointer py-1"
                      >
                        Forgot Password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="xeusar-login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full min-h-[44px] pl-10 pr-11 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-sm sm:text-xs font-mono focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-white/45 hover:text-white cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Login Button */}
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[44px] mt-2 py-3 px-5 rounded-xl bg-white hover:bg-white/90 disabled:opacity-50 text-black font-bold text-xs transition-all cursor-pointer shadow-[0_0_24px_rgba(255,255,255,0.2)] flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Logging in...</span>
                      </>
                    ) : (
                      <>
                        <span>Login</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  {/* Link to Signup Page */}
                  <div className="pt-4 border-t border-white/10 text-center">
                    <p className="text-xs text-white/60">
                      Don't have a Xeusar account?{' '}
                      <button
                        type="button"
                        onClick={() => onChangeMode('signup')}
                        className="text-cyan-300 hover:text-cyan-200 font-semibold cursor-pointer underline underline-offset-4"
                      >
                        Sign Up
                      </button>
                    </p>
                  </div>
                </form>
              )}

              {/* ============================================================
                  3. FORGOT PASSWORD RECOVERY REQUEST FORM
                  ============================================================ */}
              {mode === 'forgot-password' && (
                <form onSubmit={handleForgotPasswordSubmit} className="space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="xeusar-recovery-email"
                      className="block text-xs font-semibold text-white/85 mb-1.5"
                    >
                      Account Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="xeusar-recovery-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className="w-full pl-10 pr-3.5 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs focus:outline-none focus:border-[#00f0ff] focus:ring-1 focus:ring-[#00f0ff]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-5 rounded-xl bg-[#00f0ff] hover:bg-[#00f0ff]/90 disabled:opacity-50 text-black font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Sending Recovery Link...</span>
                      </>
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>Send Recovery Email</span>
                      </>
                    )}
                  </button>

                  <div className="pt-4 border-t border-white/10 text-center">
                    <button
                      type="button"
                      onClick={() => onChangeMode('login')}
                      className="text-xs text-white/60 hover:text-white font-medium cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Return to Login</span>
                    </button>
                  </div>
                </form>
              )}

              {/* ============================================================
                  4. SET NEW PASSWORD FORM (Password Recovery Callback)
                  ============================================================ */}
              {mode === 'reset-password' && (
                <form onSubmit={handleResetPasswordSubmit} className="space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="xeusar-new-password"
                      className="block text-xs font-semibold text-white/85 mb-1.5"
                    >
                      New Password <span className="text-cyan-400">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="xeusar-new-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full pl-10 pr-10 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs font-mono focus:outline-none focus:border-[#00f0ff]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="xeusar-confirm-new-password"
                      className="block text-xs font-semibold text-white/85 mb-1.5"
                    >
                      Confirm New Password <span className="text-cyan-400">*</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="xeusar-confirm-new-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat new password"
                        className="w-full pl-10 pr-10 py-2.5 bg-white/[0.04] border border-white/15 rounded-xl text-white placeholder-white/30 text-xs font-mono focus:outline-none focus:border-[#00f0ff]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/45 hover:text-white cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-5 rounded-xl bg-[#00f0ff] hover:bg-[#00f0ff]/90 disabled:opacity-50 text-black font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Updating Password...</span>
                      </>
                    ) : (
                      <span>Save New Password</span>
                    )}
                  </button>
                </form>
              )}
        </div>
      </div>
    </div>
  );
};
