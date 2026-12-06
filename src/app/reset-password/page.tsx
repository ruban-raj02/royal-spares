"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  KeyRound,
} from "lucide-react";
import { Header, TrustStrip } from "@/components/home/header";
import { Footer, BottomNav } from "@/components/home/footer-and-bars";
import { createClient } from "@/lib/supabase/client";
import { SpeedometerLoader } from "@/components/ui/loader";

// Password minimum length: Must match Supabase Auth settings (currently 6).
// Keep in sync with client & server validation.
const MIN_PASSWORD_LENGTH = 6;

export default function ResetPasswordPage() {
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setErrorMessage(`Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`);
      return;
    }

    if (confirmPassword && password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsLoading(true);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        console.error("Supabase password update error:", error);
        setErrorMessage(error.message);
        setIsLoading(false);
        return;
      }

      setSuccessMessage("Password updated successfully! Redirecting to your account...");
      setTimeout(() => {
        router.replace("/account");
      }, 1000);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update password.";
      console.error("Password reset exception:", err);
      setErrorMessage(message);
      setIsLoading(false);
    }
  };

  return (
    <>
      <Header />
      <TrustStrip />

      <main className="min-h-[calc(100vh-14rem)] bg-offset/50 flex flex-col justify-center py-10 sm:py-16">
        <div className="shell max-w-md w-full">
          <div className="rounded-card sm:rounded-panel border border-line bg-canvas p-6 sm:p-8 shadow-sm">
            <div className="mb-6 text-center">
              <div className="mx-auto grid size-12 place-items-center rounded-full bg-heritage/10 text-heritage mb-3">
                <KeyRound className="size-6" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
                Set New Password
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-mute">
                Choose a secure password for your RoyalSpares rider account.
              </p>
            </div>

            {errorMessage && (
              <div className="mb-4 rounded-control border border-danger/20 bg-danger/5 p-3 text-xs text-danger flex items-start gap-2">
                <AlertCircle className="size-4 shrink-0 mt-0.5" />
                <span className="leading-snug">{errorMessage}</span>
              </div>
            )}

            {successMessage && (
              <div className="mb-4 rounded-control border border-stock/20 bg-stock/5 p-3 text-xs text-stock flex items-start gap-2">
                <CheckCircle2 className="size-4 shrink-0 mt-0.5" />
                <span className="leading-snug">{successMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="new-password">
                  New Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none" />
                  <input
                    id="new-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={`At least ${MIN_PASSWORD_LENGTH} characters`}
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
              </div>

              <div>
                <label className="block text-xs font-semibold text-ink mb-1.5" htmlFor="confirm-password">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-mute pointer-events-none" />
                  <input
                    id="confirm-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="h-11 w-full rounded-control border border-line bg-canvas pl-9 pr-3 text-sm text-ink placeholder:text-mute focus:border-ink focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 sm:h-12 flex items-center justify-center gap-2 rounded-control bg-heritage text-white text-sm font-semibold hover:bg-heritage/90 transition-colors shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed mt-2"
              >
                {isLoading ? (
                  <SpeedometerLoader size="xs" />
                ) : (
                  <>
                    <span>Update Password</span>
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-line/60 flex items-center justify-between text-xs text-mute">
              <Link href="/login" className="hover:text-ink hover:underline">
                Back to Sign In
              </Link>
              <div className="flex items-center gap-1.5 text-[11px]">
                <ShieldCheck className="size-3.5 text-stock" />
                <span>Encrypted session</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
      <BottomNav />
    </>
  );
}

