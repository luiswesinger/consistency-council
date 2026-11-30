import {
  type AdminCreateInviteResponse,
  type AdminCreatePasswordResetResponse,
  type AdminListInvitesResponse,
  type AdminListUsersResponse,
  type AuthMeResponse,
  type CheckInviteResponse,
  SystemSpecSchema,
} from "@coherence/contracts";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { createDbClient, runMigrations } from "../../db/client.js";
import {
  invites,
  passwordResetTokens,
  sessions,
  userSpecs,
  users,
} from "../../db/schema.js";
import {
  generateEntityId,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from "./crypto.js";
import { DrizzleAuthRepository } from "./repository.js";

function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie");
  expect(setCookie).toBeTruthy();
  const match = /coherence_session=([^;]+)/.exec(setCookie ?? "");
  expect(match?.[1]).toBeTruthy();
  return `coherence_session=${match?.[1] ?? ""}`;
}

async function setupAuthTestApp() {
  const env = loadEnv({
    NODE_ENV: "test",
    DATABASE_PATH: ":memory:",
    APP_ORIGIN: "http://localhost:5173",
    COOKIE_SECURE: "false",
  });
  const { sqlite, db } = createDbClient(env.DATABASE_PATH);
  runMigrations(db);
  const repo = new DrizzleAuthRepository(db);
  const adminPassword = "admin-strong-password-2026";
  const adminUser = await repo.createBootstrapAdmin({
    id: generateEntityId(),
    username: "luis",
    email: "luis@example.com",
    displayName: "Luis",
    passwordHash: await hashPassword(adminPassword),
    role: "admin",
    timezone: "Europe/Berlin",
    locale: "de",
  });
  const app = createApp({ db, sqlite, env });

  async function loginAs(
    username: string,
    password: string,
  ): Promise<{ res: Response; cookie: string }> {
    const res = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const cookie = res.ok ? extractSessionCookie(res) : "";
    return { res, cookie };
  }

  return { app, db, sqlite, repo, adminUser, adminPassword, loginAs };
}

describe("Auth crypto helpers", () => {
  it("hashes and verifies passwords with scrypt and unique salts", async () => {
    const h1 = await hashPassword("correct-horse-battery-staple");
    const h2 = await hashPassword("correct-horse-battery-staple");
    expect(h1).not.toBe(h2);
    expect(h1.startsWith("scrypt$32768$8$1$")).toBe(true);
    expect(await verifyPassword("correct-horse-battery-staple", h1)).toBe(true);
    expect(await verifyPassword("wrong-password-attempt", h1)).toBe(false);
    expect(await verifyPassword("", h1)).toBe(false);
    expect(await verifyPassword("correct-horse-battery-staple", "")).toBe(
      false,
    );
    expect(
      await verifyPassword("correct-horse-battery-staple", "bad$hash"),
    ).toBe(false);
  });

  it("generates 256-bit opaque tokens and deterministic SHA-256 digests", () => {
    const t1 = generateOpaqueToken();
    const t2 = generateOpaqueToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(40);
    const digest = hashToken(t1);
    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(digest).not.toBe(t1);
  });
});

describe("Auth sessions, invites, password resets & access control", () => {
  it("supports login, cookie attributes, preferences update, and logout", async () => {
    const { app, sqlite, adminPassword, loginAs } = await setupAuthTestApp();
    try {
      const { res: loginRes, cookie } = await loginAs("luis", adminPassword);
      expect(loginRes.status).toBe(200);
      const setCookie = loginRes.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain("HttpOnly");
      expect(setCookie).toContain("SameSite=Lax");

      const meRes = await app.request("/api/auth/me", {
        headers: { Cookie: cookie },
      });
      expect(meRes.status).toBe(200);
      const meBody = (await meRes.json()) as AuthMeResponse;
      expect(meBody.user.username).toBe("luis");
      expect(meBody.user.role).toBe("admin");

      const badTz = await app.request("/api/auth/me/preferences", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookie,
        },
        body: JSON.stringify({ timezone: "Mars/Olympus_Mons" }),
      });
      expect(badTz.status).toBe(422);

      const prefRes = await app.request("/api/auth/me/preferences", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookie,
        },
        body: JSON.stringify({
          displayName: "Luis W.",
          timezone: "Europe/Madrid",
          locale: "es",
        }),
      });
      expect(prefRes.status).toBe(200);
      const prefBody = (await prefRes.json()) as AuthMeResponse;
      expect(prefBody.user.displayName).toBe("Luis W.");
      expect(prefBody.user.timezone).toBe("Europe/Madrid");
      expect(prefBody.user.locale).toBe("es");

      const logoutRes = await app.request("/api/auth/logout", {
        method: "POST",
        headers: { Cookie: cookie },
      });
      expect(logoutRes.status).toBe(200);

      const afterLogout = await app.request("/api/auth/me", {
        headers: { Cookie: cookie },
      });
      expect(afterLogout.status).toBe(401);
    } finally {
      sqlite.close();
    }
  });

  it("enforces single-use invite redemption, email lock, expiry, revocation, and atomic rollback", async () => {
    const { app, db, sqlite, adminPassword, loginAs } =
      await setupAuthTestApp();
    try {
      const { cookie: adminCookie } = await loginAs("luis", adminPassword);

      // 1. Create single-use invite locked to anna@example.com
      const createRes = await app.request("/api/admin/invites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          label: "Anna",
          allowedEmail: "Anna@Example.com",
          role: "member",
          maxUses: 1,
          expiresInHours: 48,
        }),
      });
      expect(createRes.status).toBe(201);
      const created = (await createRes.json()) as AdminCreateInviteResponse;
      expect(created.invitePath).toContain(
        encodeURIComponent(created.inviteCode),
      );

      // Verify raw invite code is never stored in DB
      const storedInvite = db
        .select()
        .from(invites)
        .where(eq(invites.id, created.invite.id))
        .get();
      expect(storedInvite?.codeHash).toBe(hashToken(created.inviteCode));
      expect(storedInvite?.codeHash).not.toBe(created.inviteCode);

      // Check invite validity endpoint
      const checkRes = await app.request(
        `/api/auth/invites/check?code=${encodeURIComponent(created.inviteCode)}`,
      );
      expect(checkRes.status).toBe(200);
      const checkBody = (await checkRes.json()) as CheckInviteResponse;
      expect(checkBody.valid).toBe(true);
      expect(checkBody.label).toBe("Anna");
      expect(checkBody.requiresEmailMatch).toBe(true);

      // Wrong email rejected WITHOUT consuming the invite
      const wrongEmail = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: created.inviteCode,
          username: "anna",
          displayName: "Anna",
          email: "intruder@example.com",
          password: "anna-strong-password-123",
        }),
      });
      expect(wrongEmail.status).toBe(403);

      // Duplicate username rejected WITHOUT consuming the invite (atomic rollback)
      const dupUser = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: created.inviteCode,
          username: "luis",
          displayName: "Duplicate Luis",
          email: "anna@example.com",
          password: "anna-strong-password-123",
        }),
      });
      expect(dupUser.status).toBe(409);

      const inviteAfterFailures = db
        .select()
        .from(invites)
        .where(eq(invites.id, created.invite.id))
        .get();
      expect(inviteAfterFailures?.usesCount).toBe(0);

      // Valid registration succeeds and seeds STARTER_SPEC
      const regOk = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: created.inviteCode,
          username: "anna",
          displayName: "Anna",
          email: "ANNA@example.com",
          password: "anna-strong-password-123",
        }),
      });
      expect(regOk.status).toBe(201);
      const annaCookie = extractSessionCookie(regOk);

      const annaRow = db
        .select()
        .from(users)
        .where(eq(users.username, "anna"))
        .get();
      expect(annaRow?.role).toBe("member");
      const annaSpecRow = db
        .select()
        .from(userSpecs)
        .where(eq(userSpecs.userId, annaRow?.id ?? ""))
        .get();
      expect(annaSpecRow).toBeTruthy();
      expect(
        SystemSpecSchema.safeParse(JSON.parse(annaSpecRow?.specJson ?? "{}"))
          .success,
      ).toBe(true);

      // Reusing single-use invite fails
      const reuseRes = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: created.inviteCode,
          username: "anna2",
          displayName: "Anna Two",
          email: "anna@example.com",
          password: "anna-strong-password-123",
        }),
      });
      expect(reuseRes.status).toBe(400);

      // Member cannot access admin routes -> 403
      const memberAdminRes = await app.request("/api/admin/invites", {
        headers: { Cookie: annaCookie },
      });
      expect(memberAdminRes.status).toBe(403);
    } finally {
      sqlite.close();
    }
  });

  it("rejects expired and revoked invites and lists admin invites", async () => {
    const { app, db, sqlite, adminPassword, loginAs } =
      await setupAuthTestApp();
    try {
      const { cookie: adminCookie } = await loginAs("luis", adminPassword);

      // 1. Test expired invite
      const expCreate = await app.request("/api/admin/invites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ label: "Expired" }),
      });
      const expInvite = (await expCreate.json()) as AdminCreateInviteResponse;
      db.update(invites)
        .set({ expiresAt: "2020-01-01T00:00:00.000Z" })
        .where(eq(invites.id, expInvite.invite.id))
        .run();
      const expCheck = await app.request(
        `/api/auth/invites/check?code=${encodeURIComponent(expInvite.inviteCode)}`,
      );
      expect(((await expCheck.json()) as CheckInviteResponse).valid).toBe(
        false,
      );
      const expReg = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: expInvite.inviteCode,
          username: "bob",
          displayName: "Bob",
          password: "bob-strong-password-123",
        }),
      });
      expect(expReg.status).toBe(400);

      // 2. Test revoked invite
      const revCreate = await app.request("/api/admin/invites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ label: "Revokable" }),
      });
      const revInvite = (await revCreate.json()) as AdminCreateInviteResponse;
      const revDel = await app.request(
        `/api/admin/invites/${revInvite.invite.id}`,
        { method: "DELETE", headers: { Cookie: adminCookie } },
      );
      expect(revDel.status).toBe(200);

      const revReg = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: revInvite.inviteCode,
          username: "claire",
          displayName: "Claire",
          password: "claire-strong-password-123",
        }),
      });
      expect(revReg.status).toBe(400);

      const listInvitesRes = await app.request("/api/admin/invites", {
        headers: { Cookie: adminCookie },
      });
      expect(listInvitesRes.status).toBe(200);
      const invList = (await listInvitesRes.json()) as AdminListInvitesResponse;
      expect(invList.invites.length).toBe(2);
    } finally {
      sqlite.close();
    }
  });

  it("supports admin one-time password reset and invalidates existing sessions", async () => {
    const { app, db, sqlite, adminPassword, loginAs } =
      await setupAuthTestApp();
    try {
      const { cookie: adminCookie } = await loginAs("luis", adminPassword);

      const invRes = await app.request("/api/admin/invites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ label: "Max" }),
      });
      const inv = (await invRes.json()) as AdminCreateInviteResponse;

      const regRes = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: inv.inviteCode,
          username: "max",
          displayName: "Max",
          password: "max-old-password-2026",
        }),
      });
      expect(regRes.status).toBe(201);
      const maxCookie = extractSessionCookie(regRes);

      const usersRes = await app.request("/api/admin/users", {
        headers: { Cookie: adminCookie },
      });
      const usersBody = (await usersRes.json()) as AdminListUsersResponse;
      const maxUser = usersBody.users.find((u) => u.username === "max");
      expect(maxUser).toBeTruthy();

      const resetCreateRes = await app.request(
        `/api/admin/users/${maxUser?.id ?? ""}/password-reset`,
        {
          method: "POST",
          headers: { Cookie: adminCookie },
        },
      );
      expect(resetCreateRes.status).toBe(201);
      const resetBody =
        (await resetCreateRes.json()) as AdminCreatePasswordResetResponse;
      expect(resetBody.resetPath).toContain(
        encodeURIComponent(resetBody.resetToken),
      );

      // Verify raw reset token is never stored in DB
      const storedToken = db
        .select()
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.userId, maxUser?.id ?? ""))
        .get();
      expect(storedToken?.tokenHash).toBe(hashToken(resetBody.resetToken));
      expect(storedToken?.tokenHash).not.toBe(resetBody.resetToken);

      const confirmRes = await app.request("/api/auth/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: resetBody.resetToken,
          newPassword: "max-new-password-2026",
        }),
      });
      expect(confirmRes.status).toBe(200);

      // Existing session immediately invalidated
      const staleSessionRes = await app.request("/api/auth/me", {
        headers: { Cookie: maxCookie },
      });
      expect(staleSessionRes.status).toBe(401);

      // Old password fails, new password succeeds
      expect((await loginAs("max", "max-old-password-2026")).res.status).toBe(
        401,
      );
      expect((await loginAs("max", "max-new-password-2026")).res.status).toBe(
        200,
      );

      // Token cannot be reused
      const reuseRes = await app.request("/api/auth/password-reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: resetBody.resetToken,
          newPassword: "another-password-2026",
        }),
      });
      expect(reuseRes.status).toBe(400);
    } finally {
      sqlite.close();
    }
  });

  it("enforces deactivation, self-protection, anti-enumeration, CSRF origin, and brute-force rate limit", async () => {
    const { app, sqlite, adminUser, adminPassword, loginAs } =
      await setupAuthTestApp();
    try {
      // Unauthenticated -> 401
      expect((await app.request("/api/admin/users")).status).toBe(401);
      expect((await app.request("/api/admin/invites")).status).toBe(401);

      // Cross-origin mutation rejected -> 403
      const csrfRes = await app.request("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://evil.example.com",
        },
        body: JSON.stringify({ username: "luis", password: adminPassword }),
      });
      expect(csrfRes.status).toBe(403);

      // Anti-enumeration: unknown user vs wrong password return identical 401 response
      const unknownUserRes = await app.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: "nobody_here",
          password: "some-password-123",
        }),
      });
      const wrongPwRes = await app.request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: "luis",
          password: "wrong-password-123",
        }),
      });
      expect(unknownUserRes.status).toBe(401);
      expect(wrongPwRes.status).toBe(401);
      expect(await unknownUserRes.json()).toEqual(await wrongPwRes.json());

      // Admin login & user deactivation flow
      const { cookie: adminCookie } = await loginAs("luis", adminPassword);

      // Admin cannot deactivate self
      const selfDeactivate = await app.request(
        `/api/admin/users/${adminUser.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminCookie,
          },
          body: JSON.stringify({ isActive: false }),
        },
      );
      expect(selfDeactivate.status).toBe(400);

      // Invite & register a member, then deactivate them
      const invRes = await app.request("/api/admin/invites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ label: "Leo" }),
      });
      const inv = (await invRes.json()) as AdminCreateInviteResponse;
      const leoReg = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: inv.inviteCode,
          username: "leo",
          displayName: "Leo",
          password: "leo-strong-password-2026",
        }),
      });
      const leoCookie = extractSessionCookie(leoReg);
      const usersList = (await (
        await app.request("/api/admin/users", {
          headers: { Cookie: adminCookie },
        })
      ).json()) as AdminListUsersResponse;
      const leoUser = usersList.users.find((u) => u.username === "leo");
      expect(leoUser).toBeTruthy();

      const deactivateLeo = await app.request(
        `/api/admin/users/${leoUser?.id ?? ""}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Cookie: adminCookie,
          },
          body: JSON.stringify({ isActive: false }),
        },
      );
      expect(deactivateLeo.status).toBe(200);

      // Leo session immediately invalid & login blocked
      expect(
        (await app.request("/api/auth/me", { headers: { Cookie: leoCookie } }))
          .status,
      ).toBe(401);
      expect(
        (await loginAs("leo", "leo-strong-password-2026")).res.status,
      ).toBe(401);

      // Rate limit kicks in after 10 login attempts (we already made 4 logins above: unknown, wrongPw, admin, leo)
      let hitRateLimit = false;
      for (let i = 0; i < 12; i += 1) {
        const res = await app.request("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: "luis",
            password: "wrong-password-123",
          }),
        });
        if (res.status === 429) {
          hitRateLimit = true;
          const body = (await res.json()) as { error: { code: string } };
          expect(body.error.code).toBe("RATE_LIMITED");
          break;
        }
      }
      expect(hitRateLimit).toBe(true);
    } finally {
      sqlite.close();
    }
  });

  it("supports permanent invites, admin system dashboard overview, runtime settings, force logout, session cleanup, and user deletion with strict RBAC & privacy", async () => {
    const { app, db, sqlite, adminUser, adminPassword, loginAs } =
      await setupAuthTestApp();
    try {
      const { cookie: adminCookie } = await loginAs("luis", adminPassword);

      // 1. Create permanent invite (default expiresInHours = null)
      const permInvRes = await app.request("/api/admin/invites", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ label: "Permanent Family Link", maxUses: 2 }),
      });
      expect(permInvRes.status).toBe(201);
      const permInv = (await permInvRes.json()) as AdminCreateInviteResponse;
      expect(permInv.invite.expiresAt).toBeNull();

      const checkPerm = await app.request(
        `/api/auth/invites/check?code=${encodeURIComponent(permInv.inviteCode)}`,
      );
      expect(checkPerm.status).toBe(200);
      expect(await checkPerm.json()).toMatchObject({
        valid: true,
        label: "Permanent Family Link",
        expiresAt: null,
      });

      // Register member via permanent invite
      const regRes = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: permInv.inviteCode,
          username: "nina",
          displayName: "Nina",
          password: "nina-super-secret-password",
        }),
      });
      expect(regRes.status).toBe(201);
      const regBody = (await regRes.json()) as { user: { locale: string } };
      expect(regBody.user.locale).toBe("en");
      const ninaCookie = extractSessionCookie(regRes);

      // 2. Non-admin gets 403 on all new admin endpoints
      expect(
        (
          await app.request("/api/admin/overview", {
            headers: { Cookie: ninaCookie },
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await app.request("/api/admin/settings", {
            headers: { Cookie: ninaCookie },
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await app.request("/api/admin/sessions/cleanup", {
            method: "POST",
            headers: { Cookie: ninaCookie },
          })
        ).status,
      ).toBe(403);
      expect(
        (
          await app.request(`/api/admin/users/${adminUser.id}`, {
            method: "DELETE",
            headers: { Cookie: ninaCookie },
          })
        ).status,
      ).toBe(403);

      // 3. Admin overview returns privacy-safe counts & telemetry
      const overviewRes = await app.request("/api/admin/overview", {
        headers: { Cookie: adminCookie },
      });
      expect(overviewRes.status).toBe(200);
      const overview = (await overviewRes.json()) as {
        accounts: { total: number; active: number; admins: number };
        sessions: { active: number };
        invites: { total: number; active: number };
        system: { appVersion: string; nodeVersion: string };
      };
      expect(overview.accounts.total).toBe(2);
      expect(overview.accounts.active).toBe(2);
      expect(overview.accounts.admins).toBe(1);
      expect(overview.sessions.active).toBe(2);
      expect(overview.invites.total).toBe(1);
      expect(overview.invites.active).toBe(1);
      expect(overview.system.nodeVersion).toMatch(/^v\d+/);

      // 4. Runtime settings default to English & support banner + registration kill-switch + maxAccounts
      const getSettingsRes = await app.request("/api/admin/settings", {
        headers: { Cookie: adminCookie },
      });
      expect(getSettingsRes.status).toBe(200);
      const initialSettings = (await getSettingsRes.json()) as {
        settings: { defaultLocale: string };
      };
      expect(initialSettings.settings.defaultLocale).toBe("en");

      const patchSettingsRes = await app.request("/api/admin/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({
          registrationEnabled: false,
          maxAccounts: 2,
          announcementBanner: "Maintenance Sunday 03:00 UTC",
        }),
      });
      expect(patchSettingsRes.status).toBe(200);

      // /api/auth/me exposes announcementBanner
      const meRes = await app.request("/api/auth/me", {
        headers: { Cookie: ninaCookie },
      });
      expect(meRes.status).toBe(200);
      const meBody = (await meRes.json()) as {
        announcementBanner?: string | null;
      };
      expect(meBody.announcementBanner).toBe("Maintenance Sunday 03:00 UTC");

      // Registration kill-switch blocks invite check & register
      const blockedCheck = await app.request(
        `/api/auth/invites/check?code=${encodeURIComponent(permInv.inviteCode)}`,
      );
      expect((await blockedCheck.json()) as { valid: boolean }).toMatchObject({
        valid: false,
      });

      const blockedReg = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: permInv.inviteCode,
          username: "otto",
          displayName: "Otto",
          password: "otto-super-secret-password",
        }),
      });
      expect(blockedReg.status).toBe(403);

      // Re-enable registration, but maxAccounts = 2 still blocks 3rd account
      await app.request("/api/admin/settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: adminCookie,
        },
        body: JSON.stringify({ registrationEnabled: true }),
      });
      const cappedReg = await app.request("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inviteCode: permInv.inviteCode,
          username: "otto",
          displayName: "Otto",
          password: "otto-super-secret-password",
        }),
      });
      expect(cappedReg.status).toBe(403);

      // 5. Force logout revokes Nina's session immediately
      const usersRes = (await (
        await app.request("/api/admin/users", {
          headers: { Cookie: adminCookie },
        })
      ).json()) as AdminListUsersResponse;
      const ninaUser = usersRes.users.find((u) => u.username === "nina");
      expect(ninaUser?.activeSessionsCount).toBe(1);

      const forceLogoutRes = await app.request(
        `/api/admin/users/${ninaUser?.id ?? ""}/sessions/revoke`,
        {
          method: "POST",
          headers: { Cookie: adminCookie },
        },
      );
      expect(forceLogoutRes.status).toBe(200);
      expect(await forceLogoutRes.json()).toMatchObject({ revokedCount: 1 });

      expect(
        (await app.request("/api/auth/me", { headers: { Cookie: ninaCookie } }))
          .status,
      ).toBe(401);

      // 6. Cleanup expired sessions removes expired rows
      db.insert(sessions)
        .values({
          id: "expired-sess-1",
          userId: adminUser.id,
          tokenHash: hashToken("expired-token-value"),
          expiresAt: "2020-01-01T00:00:00.000Z",
        })
        .run();
      const cleanupRes = await app.request("/api/admin/sessions/cleanup", {
        method: "POST",
        headers: { Cookie: adminCookie },
      });
      expect(cleanupRes.status).toBe(200);
      expect(await cleanupRes.json()).toEqual({ deletedCount: 1 });

      // 7. Admin cannot delete self, can delete Nina
      const selfDelRes = await app.request(`/api/admin/users/${adminUser.id}`, {
        method: "DELETE",
        headers: { Cookie: adminCookie },
      });
      expect(selfDelRes.status).toBe(400);

      const delNinaRes = await app.request(
        `/api/admin/users/${ninaUser?.id ?? ""}`,
        {
          method: "DELETE",
          headers: { Cookie: adminCookie },
        },
      );
      expect(delNinaRes.status).toBe(200);
      expect(await delNinaRes.json()).toEqual({
        deleted: true,
        userId: ninaUser?.id,
      });
    } finally {
      sqlite.close();
    }
  });
});
