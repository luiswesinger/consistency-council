import { type FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ApiClientError } from "../../lib/api-client.js";
import { useConfirmPasswordReset } from "./use-auth.js";

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const confirmReset = useConfirmPasswordReset();

  const [token, setToken] = useState(() => searchParams.get("token") ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (newPassword.length < 12) {
      setErrorMsg("Das neue Passwort muss mindestens 12 Zeichen lang sein.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Die Passwörter stimmen nicht überein.");
      return;
    }

    try {
      await confirmReset.mutateAsync({
        token: token.trim(),
        newPassword,
      });
      setDone(true);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Passwort-Reset fehlgeschlagen.");
      }
    }
  }

  return (
    <div className="mx-auto mt-10 max-w-md">
      <section className="glass-surface rounded-2xl p-6 sm:p-8">
        <h2 className="text-lg font-bold text-[#eef2f6]">
          Neues Passwort festlegen
        </h2>
        <p className="mt-1 mb-5 text-xs text-[#7d8b9e]">
          Nutze den einmaligen Reset-Link deines Administrators. Alle bisherigen
          Sitzungen werden danach beendet.
        </p>

        {done ? (
          <div className="grid gap-4">
            <div className="rounded-xl border border-[#22c55e]/50 bg-[#22c55e]/15 px-3.5 py-3 text-sm text-[#bbf7d0]">
              Dein Passwort wurde erfolgreich aktualisiert.
            </div>
            <Link
              to="/login"
              className="rounded-xl bg-[#38bdf8] px-4 py-2.5 text-center text-sm font-semibold text-[#071018] transition hover:brightness-110"
            >
              Jetzt anmelden
            </Link>
          </div>
        ) : (
          <>
            {errorMsg && (
              <div className="mb-4 rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3.5 py-2.5 text-sm text-[#fecaca]">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="grid gap-3.5">
              <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
                Reset-Token
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Token aus dem Reset-Link"
                  className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 font-mono text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                />
              </label>

              <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
                Neues Passwort (mind. 12 Zeichen)
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                />
              </label>

              <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
                Passwort bestätigen
                <input
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
                />
              </label>

              <button
                type="submit"
                disabled={confirmReset.isPending}
                className="mt-1 cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2.5 text-sm font-semibold text-[#071018] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {confirmReset.isPending ? "Speichern..." : "Passwort speichern"}
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
