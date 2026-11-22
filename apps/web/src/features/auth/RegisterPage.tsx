import type { Locale } from "@coherence/contracts";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ApiClientError } from "../../lib/api-client.js";
import { useCheckInvite, useRegister } from "./use-auth.js";

function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin";
  } catch {
    return "Europe/Berlin";
  }
}

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const registerMutation = useRegister();

  const [inviteCode, setInviteCode] = useState(
    () => searchParams.get("code") ?? "",
  );
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [locale, setLocale] = useState<Locale>("de");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const inviteCheck = useCheckInvite(inviteCode);
  const inviteInfo = inviteCheck.data;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (password.length < 12) {
      setErrorMsg("Das Passwort muss mindestens 12 Zeichen lang sein.");
      return;
    }
    if (password !== passwordConfirm) {
      setErrorMsg("Die Passwörter stimmen nicht überein.");
      return;
    }

    try {
      await registerMutation.mutateAsync({
        inviteCode: inviteCode.trim(),
        username: username.trim().toLowerCase(),
        displayName: displayName.trim(),
        ...(email.trim() ? { email: email.trim().toLowerCase() } : {}),
        password,
        timezone: getBrowserTimezone(),
        locale,
      });
      navigate("/today", { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Registrierung fehlgeschlagen.");
      }
    }
  }

  return (
    <div className="mx-auto mt-8 max-w-md">
      <section className="glass-surface rounded-2xl p-6 sm:p-8">
        <div className="mb-5">
          <h2 className="text-lg font-bold text-[#eef2f6]">
            Account per Einladung erstellen
          </h2>
          <p className="mt-1 text-xs text-[#7d8b9e]">
            Die Registrierung ist exklusiv mit einem gültigen Einladungslink
            möglich.
          </p>
        </div>

        {inviteCode.trim().length >= 16 && inviteCheck.isFetching && (
          <div className="mb-4 rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-xs text-[#7d8b9e]">
            Einladungscode wird geprüft...
          </div>
        )}

        {inviteInfo?.valid && (
          <div className="mb-4 rounded-xl border border-[#22c55e]/50 bg-[#22c55e]/12 px-3.5 py-2.5 text-xs text-[#bbf7d0]">
            Einladung gültig: <strong>{inviteInfo.label}</strong>
            {inviteInfo.requiresEmailMatch && (
              <span className="mt-1 block text-[#fcd34d]">
                Diese Einladung ist an eine feste E-Mail-Adresse gebunden.
              </span>
            )}
          </div>
        )}

        {inviteInfo && !inviteInfo.valid && (
          <div className="mb-4 rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3.5 py-2.5 text-xs text-[#fecaca]">
            Dieser Einladungscode ist ungültig, abgelaufen oder bereits
            verwendet.
          </div>
        )}

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-[#ef4444]/60 bg-[#ef4444]/15 px-3.5 py-2.5 text-sm text-[#fecaca]">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-3.5">
          <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
            Einladungscode
            <input
              type="text"
              required
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value)}
              placeholder="Code aus deinem Einladungslink"
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 font-mono text-xs text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
              Benutzername
              <input
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="z. B. anna"
                className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              />
            </label>

            <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
              Anzeigename
              <input
                type="text"
                autoComplete="name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="z. B. Anna"
                className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
              />
            </label>
          </div>

          <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
            {inviteInfo?.requiresEmailMatch
              ? "E-Mail-Adresse (erforderlich)"
              : "E-Mail-Adresse (optional)"}
            <input
              type="email"
              autoComplete="email"
              required={inviteInfo?.requiresEmailMatch ?? false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
            Sprache
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className="rounded-xl border border-white/10 bg-[#161d26] px-3 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            >
              <option value="de">Deutsch</option>
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </label>

          <label className="grid gap-1 text-xs font-medium text-[#7d8b9e]">
            Passwort (mind. 12 Zeichen)
            <input
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mindestens 12 Zeichen"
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
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              placeholder="Passwort wiederholen"
              className="rounded-xl border border-white/10 bg-[#161d26] px-3.5 py-2 text-sm text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
          </label>

          <button
            type="submit"
            disabled={registerMutation.isPending}
            className="mt-1 cursor-pointer rounded-xl bg-[#38bdf8] px-4 py-2.5 text-sm font-semibold text-[#071018] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {registerMutation.isPending
              ? "Account wird erstellt..."
              : "Account erstellen & starten"}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-xs text-[#7d8b9e]">
          <span>Schon registriert?</span>
          <Link
            to="/login"
            className="font-medium text-[#38bdf8] hover:underline"
          >
            Zur Anmeldung
          </Link>
        </div>
      </section>
    </div>
  );
}
