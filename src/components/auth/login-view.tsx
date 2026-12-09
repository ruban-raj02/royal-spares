"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SpeedometerLoader } from "@/components/ui/loader";

// Password minimum length: Must match Supabase Auth settings (Auth -> Providers -> Email -> Minimum password length, currently 6).
// Change this value if Supabase dashboard minimum password length is updated.
const MIN_PASSWORD_LENGTH = 6;

// Seconds a user must wait before requesting another confirmation email.
const RESEND_COOLDOWN_SECONDS = 30;

type Mode = "signin" | "signup" | "forgot" | "verify-pending";

// Shared class strings (presentation only)
const inputClass =
  "h-12 w-full rounded-control border border-line bg-canvas pl-10 pr-3 text-base sm:text-sm text-ink placeholder:text-mute/70 transition-colors hover:border-ink/30 focus:border-ink focus:outline-none focus-visible:ring-1 focus-visible:ring-ink/20";
const labelClass = "block text-[13px] font-medium text-ink mb-2";
const oauthButtonClass =
  "w-full h-12 flex items-center justify-center gap-3 rounded-control border border-line bg-canvas hover:border-ink/30 hover:bg-well/60 text-ink text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/30";

/** Only allow same-site relative paths, to prevent open redirects (e.g. ?next=//evil.com). */
function getSafeNextUrl(raw: string | null): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/\\")) {
    return raw;
  }
  return "/account";
}

/** Turn raw auth errors into plain-language messages. */
function friendlyError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login credentials")) {
    return "Incorrect email or password. If you signed up with Google or Apple, use that button instead.";
  }
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes")) {
    return "Too many attempts. Please wait a minute and try again.";
  }
  if (m.includes("failed to fetch") || m.includes("network")) {
    return "We can't reach the server. Check your internet connection and try again.";
  }
  if (m.includes("already registered")) {
    return "An account with this email already exists. Sign in instead.";
  }
  if (m.includes("password should be at least")) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
  }
  return message;
}

export function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [mode, setMode] = useState<Mode>("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "apple" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Read query params for potential error or redirect target
  const nextUrl = getSafeNextUrl(searchParams.get("next"));
  const errorParam = searchParams.get("error");
  const modeParam = searchParams.get("mode");

  const busy = isLoading || isRedirecting || oauthLoading !== null;

  useEffect(() => {
    if (modeParam === "signup") setMode("signup");
  }, [modeParam]);

  useEffect(() => {
    if (errorParam === "auth_callback_failed") {
      setErrorMessage("We couldn't complete your sign-in. Please try again.");
    }
  }, [errorParam]);

  // Resend cooldown countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  const handleKeyEvent = (e: React.KeyboardEvent) => {
    setIsCapsLockOn(!!e.getModifierState && e.getModifierState("CapsLock"));
  };

  const clearMessages = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setNeedsConfirmation(false);
  };

  const redirectAfterAuth = () => {
    // Keep controls disabled until navigation completes (prevents double submits).
    setIsRedirecting(true);
    setTimeout(() => {
      router.push(nextUrl);
      router.refresh();
    }, 400);
  };

  // OAuth Handler (Google, Apple)
  const handleOAuthSignIn = async (provider: "google" | "apple") => {
    setOauthLoading(provider);
    clearMessages();

    try {
      const supabase = createClient();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
      });

      if (error) {
        const lower = error.message.toLowerCase();
        const name = provider.charAt(0).toUpperCase() + provider.slice(1);
        if (lower.includes("provider is not enabled") || lower.includes("not configured")) {
          console.error(`${name} OAuth is not enabled in the Supabase dashboard.`);
          setErrorMessage(`${name} sign-in isn't available right now. Please use your email and password.`);
        } else {
          setErrorMessage(friendlyError(error.message));
        }
        setOauthLoading(null);
      }
      // On success the browser navigates away, so the loading state stays on purpose.
    } catch (err: unknown) {
      console.error("OAuth error:", err);
      setErrorMessage(friendlyError(err instanceof Error ? err.message : "Unable to start sign-in."));
      setOauthLoading(null);
    }
  };

  // Email & Password Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    clearMessages();

    // Normalize email (trim and lowercase)
    const normalizedEmail = email.trim().toLowerCase();
    const cleanPassword = password;
    const cleanFullName = fullName.trim();

    if (!normalizedEmail) {
      setErrorMessage("Please enter your email address.");
      return;
    }

    if (mode !== "forgot" && !cleanPassword) {
      setErrorMessage("Please enter your password.");
      return;
    }

    setIsLoading(true);

    try {
      const supabase = createClient();

      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: cleanPassword,
        });

        if (error) {
          console.error("Supabase login error:", error);
          const lower = error.message.toLowerCase();
          if (error.code === "email_not_confirmed" || lower.includes("not confirmed")) {
            setNeedsConfirmation(true);
            setErrorMessage("Please confirm your email before signing in. Check your inbox for the link.");
          } else {
            setErrorMessage(friendlyError(error.message));
          }
          return;
        }

        setSuccessMessage("Signed in. Taking you to your account…");
        redirectAfterAuth();
        return;
      }

      if (mode === "signup") {
        if (cleanPassword.length < MIN_PASSWORD_LENGTH) {
          setErrorMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
          return;
        }

        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`;

        // Sign up with Supabase. Do NOT insert into profiles table from frontend (handled by trigger).
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: cleanPassword,
          options: {
            data: { full_name: cleanFullName },
            emailRedirectTo,
          },
        });

        if (error) {
          console.error("Supabase signup error:", error);
          setErrorMessage(friendlyError(error.message));
          return;
        }

        // Empty identities means the email is already registered.
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setErrorMessage(
            "An account with this email already exists. Sign in, continue with Google or Apple if you used that before, or reset your password."
          );
          setMode("signin");
          return;
        }

        // No session: email confirmation is required. The verify screen explains the next step.
        if (!data.session) {
          setMode("verify-pending");
          setResendCooldown(RESEND_COOLDOWN_SECONDS);
          return;
        }

        setSuccessMessage("Account created. Taking you to your account…");
        redirectAfterAuth();
        return;
      }

      if (mode === "forgot") {
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: `${origin}/auth/callback?next=/reset-password`,
        });

        if (error) {
          console.error("Supabase reset password error:", error);
          setErrorMessage(friendlyError(error.message));
        } else {
          setSuccessMessage("Reset link sent. Check your inbox to choose a new password.");
        }
      }
    } catch (err: unknown) {
      console.error("Authentication error:", err);
      setErrorMessage(friendlyError(err instanceof Error ? err.message : "Something went wrong. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  // Resend confirmation email
  const handleResendVerification = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMessage("Please enter your email to resend the confirmation.");
      return;
    }
    if (resendCooldown > 0) return;

    setIsResending(true);
    clearMessages();
    try {
      const supabase = createClient();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`;

      const { error } = await supabase.auth.resend({
        type: "signup",
        email: normalizedEmail,
        options: { emailRedirectTo },
      });
      if (error) {
        console.error("Supabase resend confirmation error:", error);
        setErrorMessage(friendlyError(error.message));
      } else {
        setSuccessMessage("Confirmation email sent. Check your inbox.");
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      }
    } catch (err: unknown) {
      console.error("Supabase resend error:", err);
      setErrorMessage(friendlyError(err instanceof Error ? err.message : "Couldn't resend the email. Please try again."));
    } finally {
      setIsResending(false);
    }
  };

  const switchMode = (next: Mode) => {
    setMode(next);
    clearMessages();
    setShowPassword(false);
    setIsCapsLockOn(false);
  };

  const resendLabel = resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend confirmation email";

  const submitLabel = {
    signin: isLoading ? "Signing in…" : "Sign in",
    signup: isLoading ? "Creating account…" : "Create account",
    forgot: isLoading ? "Sending…" : "Send reset link",
    "verify-pending": "",
  }[mode];

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-offset/50 flex flex-col justify-center px-0 py-8 sm:py-12 lg:py-16">
      <div className="shell max-w-6xl w-full">
        {/* Back link */}
        <div className="mb-6 sm:mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-mute hover:text-ink transition-colors"
          >
            <ChevronLeft className="size-4" />
            <span>Back to Parts Catalog</span>
          </Link>
        </div>

        {/* Split on desktop, single column on tablet and mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-0 items-stretch overflow-hidden lg:rounded-panel lg:border lg:border-line lg:bg-canvas lg:shadow-sm">
          {/* Left: brand story (desktop only) */}
          <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-line bg-well/40 p-10 xl:p-14">
            <div>
              <h2 className="text-3xl xl:text-[2rem] tracking-tight text-ink leading-[1.2]">
                One account for every genuine Royal Enfield part.
              </h2>
              <p className="mt-4 max-w-sm text-sm text-mute leading-relaxed">
                Order genuine OE spares, follow your Delhivery depot dispatch, and know every part
                fits your motorcycle before it ships.
              </p>
            </div>

            <dl className="mt-12 divide-y divide-line border-y border-line">
              <div className="py-5">
                <dt className="text-sm font-semibold text-ink">Next-day dispatch</dt>
                <dd className="mt-1 text-sm text-mute leading-relaxed">
                  Fast, reliable delivery across India.
                </dd>
              </div>
              <div className="py-5">
                <dt className="text-sm font-semibold text-ink">Fitment guarantee</dt>
                <dd className="mt-1 text-sm text-mute leading-relaxed">
                  We verify your VIN and chassis number before dispatch, so parts fit the first time.
                </dd>
              </div>
              <div className="py-5">
                <dt className="text-sm font-semibold text-ink">Workshop manuals</dt>
                <dd className="mt-1 text-sm text-mute leading-relaxed">
                  Torque specs, assembly diagrams and service interval guides.
                </dd>
              </div>
            </dl>

            <p className="mt-10 text-sm text-mute leading-relaxed">
              <span className="font-semibold text-ink">14,200+ genuine parts</span> delivered to riders
              and workshops nationwide.
            </p>
          </aside>

          {/* Right: authentication form */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="w-full max-w-md mx-auto rounded-panel border border-line bg-canvas p-6 sm:p-8 shadow-sm lg:max-w-lg lg:rounded-none lg:border-0 lg:bg-transparent lg:p-12 lg:shadow-none xl:p-14">
              {/* Centered brand logo */}
              <div className="mb-6 flex justify-center">
                <Link href="/" aria-label="RoyalSpares.in home">
                  <Image
                    src="/images/logo.webp"
                    alt="RoyalSpares.in – Genuine Royal Enfield spare parts"
                    width={453}
                    height={229}
                    priority
                    className="h-auto w-[100px] object-contain dark:invert"
                  />
                </Link>
              </div>

              {/* Header */}
              <div className="mb-6">
                <h1 className="text-2xl font-medium tracking-tight text-ink">
                  {mode === "signin" && "Sign in to your account"}
                  {mode === "signup" && "Create your account"}
                  {mode === "forgot" && "Reset your password"}
                  {mode === "verify-pending" && "Confirm your email"}
                </h1>
                <p className="mt-2 text-sm text-mute leading-relaxed">
                  {mode === "signin" && "Access your saved bikes, orders, and delivery addresses."}
                  {mode === "signup" && "Track orders instantly and unlock trade pricing."}
                  {mode === "forgot" && "Enter your registered email and we'll send you a reset link."}
                  {mode === "verify-pending" && "One last step before you can start ordering."}
                </p>
              </div>

              {/* Alerts: placed right under the heading so they're never off-screen on mobile */}
              {errorMessage && (
                <div
                  role="alert"
                  className="mb-5 rounded-control border border-danger/20 bg-danger/5 p-3.5 text-[13px] text-danger space-y-2"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                    <span className="leading-snug">{errorMessage}</span>
                  </div>
                  {needsConfirmation && mode === "signin" && (
                    <div className="pt-2.5 border-t border-danger/20 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-mute">Didn&apos;t get the email?</span>
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        disabled={isResending || resendCooldown > 0}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger underline underline-offset-2 hover:text-ink cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isResending ? <SpeedometerLoader size="xs" /> : null}
                        <span>{resendLabel}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {successMessage && (
                <div
                  role="status"
                  className="mb-5 flex items-start gap-2.5 rounded-control border border-stock/20 bg-stock/5 p-3.5 text-[13px] text-stock"
                >
                  <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                  <span className="leading-snug">{successMessage}</span>
                </div>
              )}

              {/* Mode switcher */}
              {(mode === "signin" || mode === "signup") && (
                <div
                  role="tablist"
                  aria-label="Account access"
                  className="grid grid-cols-2 p-1 rounded-control bg-well border border-line mb-6 text-sm font-medium"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signin"}
                    aria-controls="auth-form"
                    onClick={() => switchMode("signin")}
                    disabled={busy}
                    className={`h-10 rounded-control transition-all cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/30 ${
                      mode === "signin"
                        ? "bg-canvas text-ink font-semibold shadow-xs"
                        : "text-mute hover:text-ink"
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signup"}
                    aria-controls="auth-form"
                    onClick={() => switchMode("signup")}
                    disabled={busy}
                    className={`h-10 rounded-control transition-all cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/30 ${
                      mode === "signup"
                        ? "bg-canvas text-ink font-semibold shadow-xs"
                        : "text-mute hover:text-ink"
                    }`}
                  >
                    Create account
                  </button>
                </div>
              )}

              {/* OAuth providers */}
              {(mode === "signin" || mode === "signup") && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => handleOAuthSignIn("google")}
                    disabled={busy}
                    className={oauthButtonClass}
                  >
                    {oauthLoading === "google" ? (
                      <SpeedometerLoader size="xs" />
                    ) : (
                      <svg className="size-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24Z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.03 0 12s.45 3.82 1.25 5.42l4.03-3.15Z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98Z"
                        />
                      </svg>
                    )}
                    <span>{oauthLoading === "google" ? "Redirecting to Google…" : "Continue with Google"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOAuthSignIn("apple")}
                    disabled={busy}
                    className={oauthButtonClass}
                  >
                    {oauthLoading === "apple" ? (
                      <SpeedometerLoader size="xs" />
                    ) : (
                      <svg className="size-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.87c.66-.82 1.11-1.96.99-3.1-.96.04-2.12.64-2.8 1.44-.61.71-1.14 1.87-1 2.99 1.07.08 2.16-.54 2.81-1.33Z" />
                      </svg>
                    )}
                    <span>{oauthLoading === "apple" ? "Redirecting to Apple…" : "Continue with Apple"}</span>
                  </button>
                </div>
              )}

              {/* Divider */}
              {(mode === "signin" || mode === "signup") && (
                <div className="relative my-7 text-center">
                  <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t border-line" />
                  </div>
                  <span className="relative bg-canvas px-4 text-xs text-mute">or continue with email</span>
                </div>
              )}

              {/* Verify pending */}
              {mode === "verify-pending" && (
                <div className="py-2 text-center space-y-5">
                  <div className="mx-auto grid size-14 place-items-center rounded-full bg-heritage/10 text-heritage border border-heritage/20">
                    <Mail className="size-6" aria-hidden="true" />
                  </div>
                  <p className="text-sm text-mute leading-relaxed max-w-sm mx-auto">
                    We sent a confirmation link to{" "}
                    <strong className="text-ink font-semibold break-all">{email.trim()}</strong>. Open it
                    to activate your account. If you don&apos;t see it, check your spam folder.
                  </p>

                  <div className="pt-2 flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      disabled={isResending || resendCooldown > 0}
                      className="w-full h-12 flex items-center justify-center gap-2 rounded-control bg-heritage text-white text-sm font-semibold hover:bg-heritage/90 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isResending ? <SpeedometerLoader size="xs" /> : null}
                      <span>{isResending ? "Sending…" : resendLabel}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode("signin")}
                      className="w-full h-12 flex items-center justify-center gap-1.5 rounded-control border border-line bg-canvas text-ink text-sm font-medium hover:border-ink/30 hover:bg-well/60 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="size-4" />
                      <span>Back to sign in</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Email + password form */}
              {mode !== "verify-pending" && (
                <form id="auth-form" onSubmit={handleSubmit} className="space-y-5" aria-busy={busy}>
                  {/* Full name (sign up only) */}
                  {mode === "signup" && (
                    <div>
                      <label className={labelClass} htmlFor="full-name">
                        Full name
                      </label>
                      <div className="relative">
                        <User
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="full-name"
                          type="text"
                          autoComplete="name"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Your name"
                          className={inputClass}
                        />
                      </div>
                    </div>
                  )}

                  {/* Email */}
                  <div>
                    <label className={labelClass} htmlFor="email">
                      Email address
                    </label>
                    <div className="relative">
                      <Mail
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="rider@example.com"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {/* Password */}
                  {mode !== "forgot" && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-[13px] font-medium text-ink" htmlFor="password">
                          Password
                        </label>
                        {mode === "signin" && (
                          <button
                            type="button"
                            onClick={() => switchMode("forgot")}
                            className="py-1 text-[13px] text-link hover:underline underline-offset-2 cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock
                          className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="password"
                          type={showPassword ? "text" : "password"}
                          autoComplete={mode === "signin" ? "current-password" : "new-password"}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          onKeyDown={handleKeyEvent}
                          onKeyUp={handleKeyEvent}
                          onBlur={() => setIsCapsLockOn(false)}
                          aria-describedby={mode === "signup" ? "password-hint" : undefined}
                          placeholder={mode === "signup" ? "Create a password" : "••••••••"}
                          className={`${inputClass} pr-12`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-1 top-1/2 -translate-y-1/2 grid size-10 place-items-center rounded-control text-mute hover:text-ink cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/30"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          aria-pressed={showPassword}
                        >
                          {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>

                      {/* Persistent password rule (a placeholder disappears as soon as you type) */}
                      {mode === "signup" && (
                        <p id="password-hint" className="mt-2 text-xs text-mute">
                          Use at least {MIN_PASSWORD_LENGTH} characters.
                        </p>
                      )}

                      {/* Caps Lock warning */}
                      {isCapsLockOn && (
                        <p
                          role="status"
                          className="mt-2 text-xs text-ink/80 flex items-center gap-1.5 font-medium"
                        >
                          <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" /> Caps Lock is on
                        </p>
                      )}
                    </div>
                  )}

                  {mode === "signup" && (
                    <p className="text-xs text-mute leading-relaxed">
                      By creating an account, you agree to RoyalSpares&apos;{" "}
                      <Link href="/terms" className="text-link hover:underline underline-offset-2">
                        Terms &amp; Conditions
                      </Link>{" "}
                      and{" "}
                      <Link href="/privacy-policy" className="text-link hover:underline underline-offset-2">
                        Privacy Policy
                      </Link>
                      .
                    </p>
                  )}

                  {/* Primary submit */}
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full h-12 flex items-center justify-center gap-2 rounded-control bg-heritage text-white text-sm font-semibold hover:bg-heritage/90 transition-colors shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heritage/40 focus-visible:ring-offset-2"
                  >
                    {isLoading || isRedirecting ? (
                      <>
                        <SpeedometerLoader size="xs" />
                        <span>{isRedirecting ? "Redirecting…" : submitLabel}</span>
                      </>
                    ) : (
                      <>
                        <span>{submitLabel}</span>
                        <ArrowRight className="size-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* Forgot password back link */}
              {mode === "forgot" && (
                <div className="mt-5 text-center">
                  <button
                    type="button"
                    onClick={() => switchMode("signin")}
                    className="inline-flex items-center gap-1.5 py-1 text-sm text-mute hover:text-ink font-medium cursor-pointer"
                  >
                    <ChevronLeft className="size-4" /> Back to sign in
                  </button>
                </div>
              )}

              {/* Security footnote */}
              <div className="mt-8 pt-6 border-t border-line flex items-center justify-center gap-2 text-xs text-mute">
                <ShieldCheck className="size-4 text-stock shrink-0" aria-hidden="true" />
                <span>Secured with 256-bit TLS encryption</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}