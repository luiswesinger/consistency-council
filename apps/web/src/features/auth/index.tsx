import { ModuleStub } from "../../components/ui/ModuleStub.js";
import { BASE_I18N } from "../../lib/i18n.js";

export function LoginPage() {
  return (
    <ModuleStub
      title={BASE_I18N.de.nav.login}
      owner="Worktree A · feat/auth-invites"
      description={BASE_I18N.de.stubNotice}
    />
  );
}

export function RegisterPage() {
  return (
    <ModuleStub
      title="Invite Registration"
      owner="Worktree A · feat/auth-invites"
      description={BASE_I18N.de.stubNotice}
    />
  );
}

export function ResetPasswordPage() {
  return (
    <ModuleStub
      title="Password Reset"
      owner="Worktree A · feat/auth-invites"
      description={BASE_I18N.de.stubNotice}
    />
  );
}

export function AdminInvitesPage() {
  return (
    <ModuleStub
      title={BASE_I18N.de.nav.invites}
      owner="Worktree A · feat/auth-invites"
      description={BASE_I18N.de.stubNotice}
    />
  );
}
