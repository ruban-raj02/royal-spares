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

// Shared class strings (presentation only)
const inputClass =
  "h-12 w-full rounded-control border border-line bg-canvas pl-10 pr-3 text-base sm:text-sm text-ink placeholder:text-mute/70 transition-colors hover:border-ink/30 focus:border-ink focus:outline-none focus-visible:ring-1 focus-visible:ring-ink/20";
const labelClass = "block text-[13px] font-medium text-ink mb-2";
const oauthButtonClass =
  "w-full h-12 flex items-center justify-center gap-3 rounded-control border border-line bg-canvas hover:border-ink/30 hover:bg-well/60 text-ink text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/30";

export function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [mode, setMode] = useState<"signin" | "signup" | "forgot" | "verify-pending">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "apple" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);

  // Read query params for potential error or redirect target
  const nextUrl = searchParams.get("next") || "/account";
  const errorParam = searchParams.get("error");
  const modeParam = searchParams.get("mode");

  useEffect(() => {
    if (modeParam === "signup") setMode("signup");
  }, [modeParam]);

  useEffect(() => {
    if (errorParam === "auth_callback_failed") {
      setErrorMessage("Authentication session could not be established. Please try again.");
    }
  }, [errorParam]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.getModifierState && e.getModifierState("CapsLock")) {
      setIsCapsLockOn(true);
    } else {
      setIsCapsLockOn(false);
    }
  };

  // OAuth Handler (Google, Apple)
  const handleOAuthSignIn = async (provider: "google" | "apple") => {
    setOauthLoading(provider);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const supabase = createClient();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const redirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`;

      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          queryParams: {
            access_type: "offline",
            prompt: "consent",
          },
        },
      });

      if (error) {
        // If OAuth provider isn't enabled in Supabase dashboard, provide clear guidance & friendly fallback
        if (error.message.toLowerCase().includes("provider is not enabled") || error.message.toLowerCase().includes("not configured")) {
          setErrorMessage(
            `${provider.charAt(0).toUpperCase() + provider.slice(1)} OAuth is not yet enabled in the Supabase Dashboard. You can sign in using Email & Password or test demo account.`
          );
        } else {
          setErrorMessage(error.message);
        }
        setOauthLoading(null);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unable to initiate OAuth login.";
      setErrorMessage(message);
      setOauthLoading(null);
    }
  };

  // Email & Password Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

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
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password: cleanPassword,
        });

        if (error) {
          console.error("Supabase login error:", error);
          const msgLower = error.message.toLowerCase();
          if (msgLower.includes("invalid login credentials")) {
            setErrorMessage(
              "Incorrect email or password. If you signed up with Google or Apple, use that button instead."
            );
          } else {
            setErrorMessage(error.message);
          }
          setIsLoading(false);
          return;
        }

        // After login, use .maybeSingle() instead of .single() for the profiles lookup
        if (data?.user) {
          const { data: profileData, error: profileError } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", data.user.id)
            .maybeSingle();

          if (profileError) {
            console.error("Error loading profile after login:", profileError);
          } else {
            console.log("Profile loaded after login:", profileData);
          }
        }

        setSuccessMessage("Signed in successfully! Redirecting to your account...");
        setTimeout(() => {
          router.push(nextUrl);
          router.refresh();
        }, 400);
        return;
      } else if (mode === "signup") {
        if (cleanPassword.length < MIN_PASSWORD_LENGTH) {
          setErrorMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
          setIsLoading(false);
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
          setErrorMessage(error.message);
          setIsLoading(false);
          return;
        }

        // After signUp, if no error and data.user?.identities?.length === 0, the email is already registered
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setErrorMessage(
            "An account with this email already exists. Sign in instead, continue with Google/Apple if you used that before, or reset your password."
          );
          setMode("signin");
          setIsLoading(false);
          return;
        }

        // If no error but data.session is null: show "Check your email to confirm your account" and do not treat user as logged in.
        if (!data.session) {
          console.log("Signup created unconfirmed user:", data.user);
          setSuccessMessage("Check your email to confirm your account");
          setMode("verify-pending");
          setIsLoading(false);
          return;
        }

        // If data.session exists: user is logged in
        console.log("Signup created session:", data.session);
        if (data.session.user) {
          const { data: profileData, error: profileError } = await supabase
            .from("profiles")
            .select("*")
            .eq("id", data.session.user.id)
            .maybeSingle();

          if (profileError) {
            console.error("Error loading profile after signup:", profileError);
          } else {
            console.log("Profile loaded after signup:", profileData);
          }
        }

        setSuccessMessage("Account created successfully! Redirecting...");
        setTimeout(() => {
          router.push(nextUrl);
          router.refresh();
        }, 400);
        return;
      } else if (mode === "forgot") {
        const origin = typeof window !== "undefined" ? window.location.origin : "";
        const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
          redirectTo: `${origin}/auth/callback?next=/reset-password`,
        });

        if (error) {
          console.error("Supabase reset password error:", error);
          setErrorMessage(error.message);
        } else {
          setSuccessMessage("Password reset link sent! Check your inbox to choose a new password.");
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "An unexpected error occurred.";
      console.error("Authentication error:", err);
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  // Resend verification email
  const handleResendVerification = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMessage("Please enter your email to resend confirmation.");
      return;
    }
    setIsResending(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const supabase = createClient();
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const emailRedirectTo = `${origin}/auth/callback?next=${encodeURIComponent(nextUrl)}`;

      const { error } = await supabase.auth.resend({
        type: "signup",
        email: normalizedEmail,
        options: {
          emailRedirectTo,
        },
      });
      if (error) {
        console.error("Supabase resend confirmation error:", error);
        setErrorMessage(error.message);
      } else {
        setSuccessMessage("Confirmation email resent! Please check your inbox.");
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to resend confirmation email.";
      console.error("Supabase resend error:", err);
      setErrorMessage(message);
    } finally {
      setIsResending(false);
    }
  };

  const switchMode = (next: "signin" | "signup" | "forgot" | "verify-pending") => {
    setMode(next);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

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
              <h1 className="text-3xl xl:text-[2rem] tracking-tight text-ink leading-[1.2]">
                One account for every genuine Royal Enfield part.
              </h1>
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
              <div className="mb-8">
                <h2 className="text-2xl font-semibold tracking-tight text-ink">
                  {mode === "signin" && "Sign in to your account"}
                  {mode === "signup" && "Create your account"}
                  {mode === "forgot" && "Reset your password"}
                  {mode === "verify-pending" && "Verify your email"}
                </h2>
                <p className="mt-2 text-sm text-mute leading-relaxed">
                  {mode === "signin" && "Access your saved bikes, orders, and delivery addresses."}
                  {mode === "signup" && "Join RoyalSpares for instant tracking and trade pricing."}
                  {mode === "forgot" && "Enter your registered email and we'll send a recovery link."}
                  {mode === "verify-pending" && "One quick step left to activate your rider garage."}
                </p>
              </div>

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
                    onClick={() => switchMode("signin")}
                    className={`h-10 rounded-control transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/30 ${
                      mode === "signin"
                        ? "bg-canvas text-ink font-semibold shadow-xs"
                        : "text-mute hover:text-ink"
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={mode === "signup"}
                    onClick={() => switchMode("signup")}
                    className={`h-10 rounded-control transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/30 ${
                      mode === "signup"
                        ? "bg-canvas text-ink font-semibold shadow-xs"
                        : "text-mute hover:text-ink"
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              )}

              {/* OAuth providers */}
              {(mode === "signin" || mode === "signup") && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => handleOAuthSignIn("google")}
                    disabled={oauthLoading !== null || isLoading}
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
                    <span>Continue with Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOAuthSignIn("apple")}
                    disabled={oauthLoading !== null || isLoading}
                    className={oauthButtonClass}
                  >
                    {oauthLoading === "apple" ? (
                      <SpeedometerLoader size="xs" />
                    ) : (
                      <svg className="size-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.87c.66-.82 1.11-1.96.99-3.1-.96.04-2.12.64-2.8 1.44-.61.71-1.14 1.87-1 2.99 1.07.08 2.16-.54 2.81-1.33Z" />
                      </svg>
                    )}
                    <span>Continue with Apple</span>
                  </button>
                </div>
              )}

              {/* Divider */}
              {(mode === "signin" || mode === "signup") && (
                <div className="relative my-7 text-center">
                  <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <div className="w-full border-t border-line" />
                  </div>
                  <span className="relative bg-canvas px-4 text-xs text-mute lg:bg-canvas">
                    or continue with email
                  </span>
                </div>
              )}

              {/* Alerts */}
              {errorMessage && (
                <div
                  role="alert"
                  className="mb-5 rounded-control border border-danger/20 bg-danger/5 p-3.5 text-[13px] text-danger space-y-2"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                    <span className="leading-snug">{errorMessage}</span>
                  </div>
                  {(errorMessage.toLowerCase().includes("email not confirmed") ||
                    errorMessage.toLowerCase().includes("not confirmed") ||
                    errorMessage.toLowerCase().includes("email_not_confirmed")) && (
                    <div className="pt-2.5 border-t border-danger/20 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-mute">Haven&apos;t verified yet?</span>
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        disabled={isResending}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger underline underline-offset-2 hover:text-ink cursor-pointer disabled:opacity-50"
                      >
                        {isResending ? <SpeedometerLoader size="xs" /> : null}
                        <span>Resend confirmation email</span>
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

              {/* Verify pending */}
              {mode === "verify-pending" && (
                <div className="py-2 text-center space-y-5">
                  <div className="mx-auto grid size-14 place-items-center rounded-full bg-heritage/10 text-heritage border border-heritage/20">
                    <Mail className="size-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-ink">Check your inbox</h3>
                    <p className="mt-2 text-sm text-mute leading-relaxed max-w-sm mx-auto">
                      We have dispatched an activation link to{" "}
                      <strong className="text-ink font-semibold break-all">{email}</strong>. Please click
                      the link in your email to confirm your rider account and start ordering parts.
                    </p>
                  </div>

                  <div className="pt-2 flex flex-col gap-3">
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      disabled={isResending}
                      className="w-full h-12 flex items-center justify-center gap-2 rounded-control bg-heritage text-white text-sm font-semibold hover:bg-heritage/90 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isResending ? <SpeedometerLoader size="xs" /> : <span>Resend Verification Link</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode("signin")}
                      className="w-full h-12 flex items-center justify-center gap-1.5 rounded-control border border-line bg-canvas text-ink text-sm font-medium hover:border-ink/30 hover:bg-well/60 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="size-4" />
                      <span>Back to Sign In</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Email + password form */}
              {mode !== "verify-pending" && (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Full name (sign up only) */}
                  {mode === "signup" && (
                    <div>
                      <label className={labelClass} htmlFor="full-name">
                        Full Name
                      </label>
                      <div className="relative">
                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none" />
                        <input
                          id="full-name"
                          type="text"
                          autoComplete="name"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="e.g. Ruban Raj"
                          className={inputClass}
                        />
                      </div>
                    </div>
                  )}

                  {/* Email */}
                  <div>
                    <label className={labelClass} htmlFor="email">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none" />
                      <input
                        id="email"
                        type="email"
                        autoComplete="email"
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
                            className="text-[13px] text-link hover:underline underline-offset-2 cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none" />
                        <input
                          id="password"
                          type={showPassword ? "text" : "password"}
                          autoComplete={mode === "signin" ? "current-password" : "new-password"}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          onKeyDown={handleKeyDown}
                          onKeyUp={handleKeyDown}
                          placeholder={mode === "signup" ? `At least ${MIN_PASSWORD_LENGTH} characters` : "••••••••"}
                          className={`${inputClass} pr-11`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 grid size-9 place-items-center rounded-control text-mute hover:text-ink cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink/30"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>

                      {/* Caps Lock warning */}
                      {isCapsLockOn && (
                        <p className="mt-2 text-xs text-amber-600 flex items-center gap-1.5 font-medium">
                          <AlertCircle className="size-3.5 shrink-0" /> Caps Lock is on
                        </p>
                      )}
                    </div>
                  )}

                  {mode === "signup" && (
                    <p className="text-xs text-mute leading-relaxed">
                      By registering, you agree to RoyalSpares&apos;{" "}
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
                    disabled={isLoading}
                    className="w-full h-12 flex items-center justify-center gap-2 rounded-control bg-heritage text-white text-sm font-semibold hover:bg-heritage/90 transition-colors shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-heritage/40 focus-visible:ring-offset-2"
                  >
                    {isLoading ? (
                      <SpeedometerLoader size="xs" />
                    ) : (
                      <>
                        <span>
                          {mode === "signin" && "Sign in to your Account"}
                          {mode === "signup" && "Create Account"}
                          {mode === "forgot" && "Send Reset Link"}
                        </span>
                        <ArrowRight className="size-4" />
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
                    className="inline-flex items-center gap-1.5 text-sm text-mute hover:text-ink font-medium cursor-pointer"
                  >
                    <ChevronLeft className="size-4" /> Back to Sign In
                  </button>
                </div>
              )}

              {/* Security footnote */}
              <div className="mt-8 pt-6 border-t border-line flex items-center justify-center gap-2 text-xs text-mute">
                <ShieldCheck className="size-4 text-stock shrink-0" />
                <span>Secured with 256-bit TLS encryption</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}