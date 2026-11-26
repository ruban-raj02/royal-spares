import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextRaw = searchParams.get("next") ?? "/account";

  // Sanitize next: must start with "/" and not "//", otherwise default to "/account"
  const next =
    nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "/account";

  if (code) {
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${next}`);
      }
      console.error("Auth callback code exchange error:", error.message);
    } catch (err) {
      console.error("Auth callback code exchange exception:", err);
    }
  }

  // Fallback to login with error parameter
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
