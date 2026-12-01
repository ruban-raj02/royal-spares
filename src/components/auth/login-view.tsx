"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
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
  Loader2,
  Bike,
  Sparkles,
  ChevronLeft,
  KeyRound,
  User,
  ArrowUpRight,
  Check,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

// Password minimum length: Must match Supabase Auth settings (Auth -> Providers -> Email -> Minimum password length, currently 6).
// Change this value if Supabase dashboard minimum password length is updated.
const MIN_PASSWORD_LENGTH = 6;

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

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-offset/50 flex flex-col justify-center py-6 sm:py-10 lg:py-16">
      <div className="shell max-w-6xl w-full">
        {/* Navigation Breadcrumb / Back button */}
        <div className="mb-6 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-mute hover:text-ink transition-colors"
          >
            <ChevronLeft className="size-4" />
            <span>Back to Parts Catalog</span>
          </Link>

          {/* <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-mute bg-well border border-line px-2.5 py-1 rounded-full">
            <span className="size-1.5 rounded-full bg-stock animate-pulse" />
            Depot Dispatch Active
          </span> */}
        </div>

        {/* Main Grid: Responsive Split on Desktop, Centered on Tablet/Mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          
          {/* Left Column (Desktop Only): Royal Enfield Brand Story & Value Props */}
          <div className="hidden lg:flex lg:col-span-5 flex-col justify-between rounded-panel border border-line bg-canvas p-8 xl:p-10 shadow-sm relative overflow-hidden">
            {/* Background watermark badge */}
            <div className="absolute -right-12 -bottom-12 pointer-events-none opacity-[0.03] select-none">
              <Bike className="size-80 text-ink" />
            </div>

            <div className="relative z-10">
              {/* <div className="inline-flex items-center gap-2 rounded-control border border-heritage/20 bg-heritage/5 px-2.5 py-1 text-[11px] font-medium text-heritage">
                <ShieldCheck className="size-3.5" />
                <span>OFFICIAL OEM DISTRIBUTOR</span>
              </div> */}

              <h1 className="mt-4 text-2xl xl:text-3xl font-semibold tracking-tight text-ink leading-snug">
                One Account for All Genuine Royal Enfield Spares.
              </h1>
              <p className="mt-2 text-sm text-mute leading-relaxed">
                Access royal enfield genuine OE spare parts, track Delhivery depot dispatches in real-time, and guaranteed exact fitment for your motorcycle.
              </p>

              {/* Value proposition list */}
              <ul className="mt-8 space-y-4 text-[13px]">
                <li className="flex items-start gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-control bg-heritage/10 text-heritage">
                    <Check className="size-3.5" />
                  </span>
                  <div>
                    <strong className="font-semibold text-ink block">Next Day Dispatch</strong>
                    <span className="text-mute text-xs">Fast and Reliable Delivery Across India.</span>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-control bg-heritage/10 text-heritage">
                    <Check className="size-3.5" />
                  </span>
                  <div>
                    <strong className="font-semibold text-ink block">100% Fitment Guarantee</strong>
                    <span className="text-mute text-xs">VIN &amp; chassis verified before dispatch so parts fit first time.</span>
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="grid size-6 shrink-0 place-items-center rounded-control bg-heritage/10 text-heritage">
                    <Check className="size-3.5" />
                  </span>
                  <div>
                    <strong className="font-semibold text-ink block">Technical Workshop Manuals</strong>
                    <span className="text-mute text-xs">Torque specs, assembly diagrams, and service interval guides.</span>
                  </div>
                </li>
              </ul>
            </div>

            {/* Testimonial / Trust footer */}
            <div className="mt-8 pt-6 border-t border-line/60 relative z-10">
              <div className="flex items-center gap-3">
                <div className="grid size-10 place-items-center rounded-full bg-ink text-white font-semibold text-xs shrink-0">
                  RE
                </div>
                <div>
                  <p className="text-xs font-semibold text-ink">Verified Rider &amp; Workshop Network</p>
                  <p className="text-[11px] text-mute">14,200+ Genuine parts delivered nationwide</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Authentication Form Card (Full width mobile, centered tablet, 7 cols desktop) */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="w-full max-w-md mx-auto lg:max-w-none rounded-card sm:rounded-panel border border-line bg-canvas p-6 sm:p-8 lg:p-10 shadow-sm">
              
              {/* Header inside card */}
              <div className="mb-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
                    {mode === "signin" && "Sign in to your account"}
                    {mode === "signup" && "Create your  account"}
                    {mode === "forgot" && "Reset your password"}
                    {mode === "verify-pending" && "Verify your email"}
                  </h2>
                </div>
                <p className="mt-1 text-xs sm:text-sm text-mute">
                  {mode === "signin" && "Access your saved bikes, orders, and delivery addresses."}
                  {mode === "signup" && "Join RoyalSpares for instant tracking and trade pricing."}
                  {mode === "forgot" && "Enter your registered email and we'll send a recovery link."}
                  {mode === "verify-pending" && "One quick step left to activate your rider garage."}
                </p>
              </div>

              {/* Mode Switcher Tabs (Sign In / Sign Up) */}
              {(mode === "signin" || mode === "signup") && (
                <div className="grid grid-cols-2 p-1 rounded-control bg-well border border-line mb-6 text-xs sm:text-sm font-medium">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className={`py-2 rounded-[6px] transition-all cursor-pointer ${
                      mode === "signin"
                        ? "bg-canvas text-ink font-semibold shadow-xs"
                        : "text-mute hover:text-ink"
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signup");
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className={`py-2 rounded-[6px] transition-all cursor-pointer ${
                      mode === "signup"
                        ? "bg-canvas text-ink font-semibold shadow-xs"
                        : "text-mute hover:text-ink"
                    }`}
                  >
                    Create Account
                  </button>
                </div>
              )}

              {/* OAuth Providers (Google & Apple) */}
              {(mode === "signin" || mode === "signup") && (
                <div className="space-y-2.5">
                  {/* Google OAuth Button */}
                  <button
                    type="button"
                    onClick={() => handleOAuthSignIn("google")}
                    disabled={oauthLoading !== null || isLoading}
                    className="w-full h-11 sm:h-12 flex items-center justify-center gap-3 rounded-control border border-line bg-canvas hover:bg-well/60 text-ink text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {oauthLoading === "google" ? (
                      <Loader2 className="size-4 animate-spin text-mute" />
                    ) : (
                      <svg className="size-4 sm:size-5 shrink-0" viewBox="0 0 24 24">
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

                  {/* Apple OAuth Button */}
                  <button
                    type="button"
                    onClick={() => handleOAuthSignIn("apple")}
                    disabled={oauthLoading !== null || isLoading}
                    className="w-full h-11 sm:h-12 flex items-center justify-center gap-3 rounded-control border border-line bg-canvas hover:bg-well/60 text-ink text-xs sm:text-sm font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {oauthLoading === "apple" ? (
                      <Loader2 className="size-4 animate-spin text-mute" />
                    ) : (
                      <svg className="size-4 sm:size-5 shrink-0 fill-current" viewBox="0 0 24 24">
                        <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.87c.66-.82 1.11-1.96.99-3.1-.96.04-2.12.64-2.8 1.44-.61.71-1.14 1.87-1 2.99 1.07.08 2.16-.54 2.81-1.33Z" />
                      </svg>
                    )}
                    <span>Continue with Apple</span>
                  </button>
                </div>
              )}

              {/* Hairline Divider */}
              {(mode === "signin" || mode === "signup") && (
                <div className="relative my-6 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-line" />
                  </div>
                  <span className="relative bg-canvas px-3 text-[11px] uppercase tracking-wider text-mute">
                    Or continue with email
                  </span>
                </div>
              )}

              {/* Alert Messages */}
              {errorMessage && (
                <div className="mb-4 rounded-control border border-danger/20 bg-danger/5 p-3 text-xs text-danger space-y-2">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2 min-w-0">
                      <AlertCircle className="size-4 shrink-0 mt-0.5" />
                      <span className="leading-snug">{errorMessage}</span>
                    </div>
                  </div>
                  {(errorMessage.toLowerCase().includes("email not confirmed") ||
                    errorMessage.toLowerCase().includes("not confirmed") ||
                    errorMessage.toLowerCase().includes("email_not_confirmed")) && (
                    <div className="pt-2 border-t border-danger/20 flex items-center justify-between">
                      <span className="text-[11px] text-mute">Haven&apos;t verified yet?</span>
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        disabled={isResending}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-danger underline hover:text-ink cursor-pointer disabled:opacity-50"
                      >
                        {isResending ? <Loader2 className="size-3 animate-spin" /> : null}
                        <span>Resend confirmation email</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {successMessage && (
                <div className="mb-4 flex items-start gap-2.5 rounded-control border border-stock/20 bg-stock/5 p-3 text-xs text-stock">
                  <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                  <span className="leading-snug">{successMessage}</span>
                </div>
              )}

              {/* Verify Pending Screen (Email Confirmation State) */}
              {mode === "verify-pending" && (
                <div className="py-2 text-center space-y-4">
                  <div className="mx-auto grid size-14 place-items-center rounded-full bg-heritage/10 text-heritage border border-heritage/20">
                    <Mail className="size-7" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-ink">Check your inbox</h3>
                    <p className="mt-1.5 text-xs sm:text-sm text-mute leading-relaxed max-w-sm mx-auto">
                      We have dispatched an activation link to <strong className="text-ink font-semibold">{email}</strong>.
                      Please click the link in your email to confirm your rider account and start ordering parts.
                    </p>
                  </div>

                  <div className="pt-2 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      disabled={isResending}
                      className="w-full h-11 flex items-center justify-center gap-2 rounded-control bg-heritage text-white text-xs sm:text-sm font-semibold hover:bg-heritage/90 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isResending ? <Loader2 className="size-4 animate-spin" /> : <span>Resend Verification Link</span>}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("signin");
                        setErrorMessage(null);
                        setSuccessMessage(null);
                      }}
                      className="w-full h-11 flex items-center justify-center gap-1.5 rounded-control border border-line bg-canvas text-ink text-xs sm:text-sm font-medium hover:bg-well transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="size-4" />
                      <span>Back to Sign In</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Email + Password Form */}
              {mode !== "verify-pending" && (
                <form onSubmit={handleSubmit} className="space-y-4">
                {/* Full Name Field (Sign Up Only) */}
                {mode === "signup" && (
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="full-name">
                      Full Name
                    </label>
                    <div className="relative">
                      <User className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none" />
                      <input
                        id="full-name"
                        type="text"
                        autoComplete="name"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Ruban Raj"
                        className="h-11 w-full rounded-control border border-line bg-canvas pl-9 pr-3 text-sm text-ink placeholder:text-mute focus:border-ink focus:outline-none transition-colors"
                      />
                    </div>
                  </div>
                )}

                {/* Email Address Field */}
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="email">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none" />
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="rider@example.com"
                      className="h-11 w-full rounded-control border border-line bg-canvas pl-9 pr-3 text-sm text-ink placeholder:text-mute focus:border-ink focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                {/* Password Field (Sign In & Sign Up) */}
                {mode !== "forgot" && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-ink" htmlFor="password">
                        Password
                      </label>
                      {mode === "signin" && (
                        <button
                          type="button"
                          onClick={() => {
                            setMode("forgot");
                            setErrorMessage(null);
                            setSuccessMessage(null);
                          }}
                          className="text-xs text-link hover:underline cursor-pointer"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none" />
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete={mode === "signin" ? "current-password" : "new-password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={mode === "signup" ? `At least ${MIN_PASSWORD_LENGTH} characters` : "••••••••"}
                        className="h-11 w-full rounded-control border border-line bg-canvas pl-9 pr-10 text-sm text-ink placeholder:text-mute focus:border-ink focus:outline-none transition-colors"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-mute hover:text-ink cursor-pointer"
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>

                    {/* CapsLock warning indicator */}
                    {isCapsLockOn && (
                      <p className="mt-1.5 text-[11px] text-amber-600 flex items-center gap-1 font-medium">
                        <AlertCircle className="size-3 shrink-0" /> Caps Lock is ON
                      </p>
                    )}
                  </div>
                )}

                {mode === "signup" && (
                  <p className="text-[11px] text-mute leading-relaxed pt-1">
                    By registering, you agree to RoyalSpares&apos;{" "}
                    <Link href="/help" className="text-link hover:underline">
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link href="/help" className="text-link hover:underline">
                      Privacy Policy
                    </Link>
                    .
                  </p>
                )}

                {/* Primary Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full h-11 sm:h-12 flex items-center justify-center gap-2 rounded-control bg-heritage text-white text-sm font-semibold hover:bg-heritage/90 transition-colors shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                >
                  {isLoading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      <span>
                        {mode === "signin" && "Sign In to Workshop"}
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
                <div className="mt-4 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setMode("signin");
                      setErrorMessage(null);
                      setSuccessMessage(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-mute hover:text-ink font-medium cursor-pointer"
                  >
                    <ChevronLeft className="size-3.5" /> Back to Sign In
                  </button>
                </div>
              )}

              {/* Security & Authenticity Footnote */}
              <div className="mt-4 flex items-center justify-center gap-2 text-[11px] text-mute">
                <ShieldCheck className="size-3.5 text-stock" />
                <span>256-Bit TLS Encryption · Supabase Auth Protected</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

