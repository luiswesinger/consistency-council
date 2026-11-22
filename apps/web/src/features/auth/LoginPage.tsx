import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ApiClientError } from "../../lib/api-client.js";
import { useLogin } from "./use-auth.js";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const loginMutation = useLogin();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const redirectTarget =
    (location.state as { from?: string } | null)?.from || "/today";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    try {
      await loginMutation.mutateAsync({
        username: username.trim().toLowerCase(),
        password,
      });
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Anmeldung fehlgeschlagen.");
      }
    }
  }

  return (
    <div className="mx-auto mt-10 max-w-md">
      <section className="glass-surface rounded-2xl p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <img src="/logo.svg" alt="Coherence" className="h-9 w-9" />
          <div>
            <h2 className="text-lg font-bold text-[#eef2f6]">Anmelden</h2>
            <p className="text-xs text-[#7d8b9e]">
              Privater Zugang für eingeladene Freunde &amp; Familie.
            </p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3.5 py-2.5 text-sm text-[#fecaca]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-4">
          <label className="grid gap-1.5 text-xs font-medium text-[#7d8b9e]">
            Benutzername
            <input
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="z. B. alex"
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2.5 text-sm text-[#eef2f6] outline-none transition focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid gap-1.5 text-xs font-medium text-[#7d8b9e]">
            Passwort
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2.5 text-sm text-[#eef2f6] outline-none transition focus:border-[#38bdf8]"
            />
          </label>

          <button
            type="submit"
            disabled={loginMutation.isPending}
            className="mt-1 cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2.5 text-sm font-semibold text-[#071018] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loginMutation.isPending ? "Anmelden..." : "Anmelden"}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4 text-xs text-[#7d8b9e]">
          <span>Einladungscode erhalten?</span>
          <Link
            to="/register"
            className="font-medium text-[#38bdf8] hover:underline"
          >
            Mit Einladung registrieren
          </Link>
        </div>
      </section>
    </div>
  );
}
