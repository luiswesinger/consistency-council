import { ModuleStub } from "../../components/ui/ModuleStub.js";
import { BASE_I18N } from "../../lib/i18n.js";

export function TodayView() {
  return (
    <ModuleStub
      title={BASE_I18N.de.tabs.today}
      owner="Worktree B · feat/tracking-engine"
      description={BASE_I18N.de.stubNotice}
    />
  );
}

export function WeekScheduleView() {
  return (
    <ModuleStub
      title={BASE_I18N.de.tabs.week}
      owner="Worktree B · feat/tracking-engine"
      description={BASE_I18N.de.stubNotice}
    />
  );
}

export function CoherenceTreeView() {
  return (
    <ModuleStub
      title={BASE_I18N.de.tabs.coherence}
      owner="Worktree B · feat/tracking-engine"
      description={BASE_I18N.de.stubNotice}
    />
  );
}

export function WeeklyReviewView() {
  return (
    <ModuleStub
      title={BASE_I18N.de.tabs.review}
      owner="Worktree B · feat/tracking-engine"
      description={BASE_I18N.de.stubNotice}
    />
  );
}
