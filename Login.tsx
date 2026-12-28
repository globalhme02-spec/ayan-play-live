import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signIn, signUp } from "@/lib/auth-client";
import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";

function safeNext(): string {
  const raw = new URLSearchParams(window.location.search).get("next") ?? "/";
  // Only allow same-site absolute paths (no protocol-relative open redirects).
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";
}

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === "signup") {
        const result = await signUp.email({
          name: name.trim() || email.split("@")[0] || "Player",
          username: username.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          password,
        });
        if (result.error) {
          setError(result.error.message ?? "Sign-up failed. Please try again.");
          return;
        }
      } else {
        // Username sign-in first when a username-like identifier is given,
        // otherwise email sign-in. Both go through Better Auth.
        const identifier = email.trim().toLowerCase();
        const useUsername = !identifier.includes("@");
        const result = useUsername
          ? await signIn.username({ username: identifier, password })
          : await signIn.email({ email: identifier, password });
        if (result.error) {
          setError(result.error.message ?? "Sign-in failed. Check your details and try again.");
          return;
        }
      }
      toast.success(mode === "signup" ? "Account created — welcome!" : "Signed in — welcome back!");
      setLocation(safeNext());
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#070b1d] text-slate-100 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/70 p-6 shadow-2xl">
        <div className="text-center">
          <div className="text-5xl">🎮</div>
          <h1 className="mt-2 text-2xl font-black">Ayan Play</h1>
          <p className="mt-1 text-sm text-slate-400">Virtual points arcade — no real money, just for fun.</p>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-2 rounded-2xl bg-white/5 p-1" role="tablist" aria-label="Sign in or create account">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => { setMode(m); setError(null); }}
              className={`rounded-xl px-3 py-2 text-sm font-bold ${mode === m ? "bg-amber-400 text-slate-950" : "text-slate-300 hover:bg-white/10"}`}
            >
              {m === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          {mode === "signup" && (
            <>
              <div>
                <label htmlFor="name" className="mb-1 block text-sm font-bold text-slate-200">Display name</label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your player name" autoComplete="name" />
              </div>
              <div>
                <label htmlFor="username" className="mb-1 block text-sm font-bold text-slate-200">Username</label>
                <Input id="username" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase())} placeholder="e.g. player123" autoComplete="username" required minLength={3} />
                <p className="mt-1 text-xs text-slate-400">Letters, numbers and underscores. You will use this (or your email) to sign in.</p>
              </div>
            </>
          )}
          <div>
            <label htmlFor="identifier" className="mb-1 block text-sm font-bold text-slate-200">
              {mode === "signup" ? "Email" : "Email or username"}
            </label>
            <Input
              id="identifier"
              type="text"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={mode === "signup" ? "you@example.com" : "you@example.com or username"}
              autoComplete={mode === "signup" ? "email" : "username"}
              required
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-bold text-slate-200">Password</label>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={8} />
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-sm font-bold text-rose-200">
              {error}
            </p>
          )}

          <Button type="submit" disabled={busy} className="h-12 w-full rounded-2xl bg-amber-400 text-base font-black text-slate-950 hover:bg-amber-300 disabled:opacity-60">
            {busy ? "Please wait…" : mode === "signup" ? "Create account & play" : "Sign in"}
          </Button>
        </form>

        <p className="mt-4 text-center text-xs leading-relaxed text-slate-500">
          New accounts receive free virtual points. Points have no cash value.
          Never enter your bank PIN, OTP or card details anywhere on this site.
        </p>
      </div>
    </div>
  );
}
