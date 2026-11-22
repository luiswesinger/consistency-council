import { ModuleStub } from "../../components/ui/ModuleStub.js";
import { BASE_I18N } from "../../lib/i18n.js";

export function OkrsView() {
  return (
    <ModuleStub
      title={BASE_I18N.de.tabs.okrs}
      owner="Worktree C · feat/dashboard-analytics"
      description={BASE_I18N.de.stubNotice}
    />
  );
}

export function AnalyticsModalStub() {
  return null;
}
