import type { Locale, WeeklyReviewReport } from "@coherence/contracts";
import { LOCALE_TAGS } from "../../lib/i18n.js";
import { DAY_LABELS, getTrackingCopy } from "./tracking-i18n.js";

export function formatDurationHuman(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return "0m";
  }
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const rem = rounded % 60;
  if (hours === 0) {
    return `${rem}m`;
  }
  if (rem === 0) {
    return `${hours}h`;
  }
  return `${hours}h ${rem}m`;
}

export function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatDeltaSign(value: number): string {
  return `${value >= 0 ? "+" : ""}${value}%`;
}

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatIsoDateWeekdayShort(
  isoDate: string,
  locale: Locale = "en",
): string {
  const match = ISO_DATE_RE.exec(isoDate.trim());
  if (!match) {
    return isoDate.slice(5);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return isoDate.slice(5);
  }
  const monFirstIdx = (dt.getUTCDay() + 6) % 7;
  return DAY_LABELS[locale][monFirstIdx] ?? isoDate.slice(5);
}

function appendHabitNotes(
  target: string[],
  notes: WeeklyReviewReport["habits"][number]["notes"],
  locale: Locale,
): void {
  const sortedNotes = [...notes].sort((a, b) =>
    a.logDate.localeCompare(b.logDate),
  );
  for (const n of sortedNotes) {
    const trimmed = n.note.trim();
    if (trimmed.length > 0) {
      target.push(
        `  - ${formatIsoDateWeekdayShort(n.logDate, locale)}: ${trimmed}`,
      );
    }
  }
}

export function formatWeeklyReviewMessage(
  report: WeeklyReviewReport,
  locale: Locale = "en",
): string {
  const copy = getTrackingCopy(locale);
  const deltaPart =
    report.rateDeltaPct !== null && report.previousWeekRatePct !== null
      ? ` (${formatDeltaSign(report.rateDeltaPct)})`
      : "";

  const headerLine = `# ${report.weekId} (${report.startDate} – ${report.endDate}) — ${report.averageRatePct}%${deltaPart}`;
  const blocks: string[] = [headerLine];

  const strongHabits = report.habits
    .filter((h) => !h.skipped && h.ratePct >= 70)
    .sort((a, b) => b.ratePct - a.ratePct);
  const weakHabits = report.habits
    .filter((h) => !h.skipped && h.ratePct < 70)
    .sort((a, b) => a.ratePct - b.ratePct);
  const skippedHabits = report.habits.filter((h) => h.skipped);

  if (strongHabits.length > 0) {
    const section: string[] = [`## ${copy.review.reportMsgStrongTitle}`];
    for (const h of strongHabits) {
      section.push(
        `- **${h.name}** — ${h.ratePct}% (${h.completedCount}/${h.targetDays})`,
      );
      appendHabitNotes(section, h.notes, locale);
    }
    blocks.push(section.join("\n"));
  }

  if (weakHabits.length > 0) {
    const section: string[] = [`## ${copy.review.reportMsgWeakTitle}`];
    for (const h of weakHabits) {
      section.push(
        `- **${h.name}** — ${h.ratePct}% (${h.completedCount}/${h.targetDays})`,
      );
      const patchText = h.diagnostic?.systemPatch.trim() ?? "";
      if (patchText.length > 0) {
        section.push(`  - ${copy.review.reportMsgPatchPrefix}: ${patchText}`);
      }
      appendHabitNotes(section, h.notes, locale);
    }
    blocks.push(section.join("\n"));
  }

  if (skippedHabits.length > 0) {
    const section: string[] = [`## ${copy.review.skippedCountLabel}`];
    for (const h of skippedHabits) {
      const reason = h.skipReason.trim();
      section.push(`- **${h.name}**${reason ? ` — ${reason}` : ""}`);
      appendHabitNotes(section, h.notes, locale);
    }
    blocks.push(section.join("\n"));
  }

  if (report.breaches.length > 0) {
    const grouped = new Map<
      string,
      {
        target: string;
        entries: WeeklyReviewReport["breaches"];
      }
    >();
    for (const b of report.breaches) {
      const existing = grouped.get(b.antiGoalId);
      if (existing) {
        existing.entries.push(b);
      } else {
        grouped.set(b.antiGoalId, {
          target: b.target,
          entries: [b],
        });
      }
    }

    const section: string[] = [`## ${copy.review.reportMsgBreachesTitle}`];
    for (const group of grouped.values()) {
      const sortedEntries = [...group.entries].sort((a, b) =>
        a.logDate.localeCompare(b.logDate),
      );
      const dayTokens: string[] = [];
      for (const entry of sortedEntries) {
        const dayShort = formatIsoDateWeekdayShort(entry.logDate, locale);
        if (!dayTokens.includes(dayShort)) {
          dayTokens.push(dayShort);
        }
      }
      section.push(
        `- **${group.target}-${copy.review.reportMsgBreachLabel}:** ${dayTokens.join(", ")}`,
      );
      for (const entry of sortedEntries) {
        const noteText = entry.note.trim();
        if (noteText.length > 0) {
          const dayShort = formatIsoDateWeekdayShort(entry.logDate, locale);
          section.push(`  - ${dayShort}: ${noteText}`);
        }
      }
    }
    blocks.push(section.join("\n"));
  }

  const reflection = report.reflectionNote.trim();
  if (reflection.length > 0) {
    blocks.push(`## ${copy.review.reportMsgReflectionTitle}\n${reflection}`);
  }

  return blocks.join("\n\n");
}

function buildQualityStackedBarSvg(report: WeeklyReviewReport): string {
  const total = report.totalFull + report.totalMve + report.totalMissed;
  if (total <= 0) {
    return "";
  }
  const width = 220;
  const height = 10;
  const fullW = (report.totalFull / total) * width;
  const mveW = (report.totalMve / total) * width;
  const missedW = Math.max(0, width - fullW - mveW);

  return `<svg width="100%" height="${height}" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" style="border-radius:999px;overflow:hidden;display:block;margin-top:6px;">
    <rect x="0" y="0" width="${fullW.toFixed(2)}" height="${height}" fill="#16a34a" />
    <rect x="${fullW.toFixed(2)}" y="0" width="${mveW.toFixed(2)}" height="${height}" fill="#d97706" />
    <rect x="${(fullW + mveW).toFixed(2)}" y="0" width="${missedW.toFixed(2)}" height="${height}" fill="#dc2626" />
  </svg>`;
}

function buildHabitRatesSvg(report: WeeklyReviewReport): string {
  if (report.habits.length === 0) {
    return "";
  }
  const svgW = 680;
  const labelW = 195;
  const chartW = 390;
  const rowH = 26;
  const topPad = 14;
  const bottomPad = 18;
  const svgH = topPad + report.habits.length * rowH + bottomPad;
  const thresholdX = labelW + 0.7 * chartW;

  const rows = report.habits
    .map((h, i) => {
      const y = topPad + i * rowH;
      const barY = y + 5;
      const barW = Math.max(0, Math.min(100, h.ratePct)) * (chartW / 100);
      const fill = h.skipped
        ? "#64748b"
        : h.ratePct >= 70
          ? "#16a34a"
          : "#dc2626";
      const trackBg = "#e2e8f0";
      const safeName = h.name.length > 26 ? `${h.name.slice(0, 25)}…` : h.name;
      return `
        <text x="0" y="${y + 16}" font-size="11" font-weight="600" fill="#0f172a">${escapeHtml(safeName)}</text>
        <rect x="${labelW}" y="${barY}" width="${chartW}" height="12" rx="6" fill="${trackBg}" />
        <rect x="${labelW}" y="${barY}" width="${barW.toFixed(1)}" height="12" rx="6" fill="${fill}" />
        <text x="${labelW + chartW + 10}" y="${y + 15}" font-size="11" font-family="ui-monospace, monospace" font-weight="700" fill="${fill}">${h.ratePct}% (${h.completedCount}/${h.targetDays})</text>
      `;
    })
    .join("");

  return `<svg width="100%" viewBox="0 0 ${svgW} ${svgH}" role="img" style="display:block;max-width:100%;">
    <line x1="${thresholdX.toFixed(1)}" y1="${topPad - 4}" x2="${thresholdX.toFixed(1)}" y2="${svgH - bottomPad}" stroke="#d97706" stroke-width="1.5" stroke-dasharray="4 3" />
    <text x="${thresholdX.toFixed(1)}" y="${svgH - 4}" text-anchor="middle" font-size="10" font-family="ui-monospace, monospace" fill="#b45309">70%</text>
    ${rows}
  </svg>`;
}

export function buildWeeklyReportPrintHtml(
  report: WeeklyReviewReport,
  locale: Locale = "en",
  displayName?: string | undefined,
): string {
  const copy = getTrackingCopy(locale);
  const dayLabels = DAY_LABELS[locale];
  const localeTag = LOCALE_TAGS[locale];
  const submittedFormatted = report.submittedAt.slice(0, 16).replace("T", " ");

  const deltaHtml =
    report.rateDeltaPct !== null && report.previousWeekRatePct !== null
      ? `<span class="sub ${report.rateDeltaPct >= 0 ? "ok" : "bad"}">${formatDeltaSign(report.rateDeltaPct)} ${escapeHtml(copy.review.vsPrevWeek)} (${report.previousWeekRatePct}%)</span>`
      : `<span class="sub">${escapeHtml(report.startDate)} – ${escapeHtml(report.endDate)}</span>`;

  const matrixRows = report.habits
    .map((h) => {
      const cells = h.weekDays
        .map((st, idx) => {
          const dayShort = dayLabels[idx] ?? String(idx + 1);
          const cls =
            st === "FULL"
              ? "pill-full"
              : st === "MVE"
                ? "pill-mve"
                : st === "MISSED"
                  ? "pill-missed"
                  : "pill-empty";
          return `<span class="day-pill ${cls}">${escapeHtml(dayShort)}</span>`;
        })
        .join("");

      const statusBadge = h.skipped
        ? `<span class="badge badge-skip">${escapeHtml(copy.review.statusSkipped)}</span>`
        : h.ratePct < 70
          ? `<span class="badge badge-warn">${escapeHtml(copy.review.statusPatched)}</span>`
          : `<span class="badge badge-ok">${escapeHtml(copy.review.statusOnTrack)}</span>`;

      return `<tr>
        <td>
          <div class="hab-name">${escapeHtml(h.name)}</div>
          <div class="hab-meta">${escapeHtml(h.habitId)} · ${escapeHtml(h.parentKr)}</div>
        </td>
        <td><div class="day-row">${cells}</div></td>
        <td class="mono">${h.completedCount}/${h.targetDays}</td>
        <td class="mono">${h.fullCount}F · ${h.mveCount}M · ${h.missedCount}X</td>
        <td class="mono">${escapeHtml(formatDurationHuman(h.totalDurationMin))}</td>
        <td class="mono ${h.ratePct >= 70 ? "ok" : h.skipped ? "muted" : "bad"}">${h.ratePct}%</td>
        <td>${statusBadge}</td>
      </tr>`;
    })
    .join("");

  const habitsWithNotes = report.habits
    .map((h) => ({
      ...h,
      notes: h.notes.filter((n) => n.note.trim().length > 0),
    }))
    .filter((h) => h.notes.length > 0);
  const notesHtml =
    habitsWithNotes.length === 0
      ? ""
      : `<div class="notes-grid">${habitsWithNotes
          .map(
            (h) => `<div class="note-card">
              <div class="note-card-head">
                <strong>${escapeHtml(h.name)}</strong>
                <span class="mono">${escapeHtml(h.habitId)}</span>
              </div>
              <ul>${h.notes
                .map((n) => {
                  const dur =
                    n.durationMin !== null ? ` · ${n.durationMin}m` : "";
                  return `<li><span class="mono date-tag">${escapeHtml(n.logDate)} [${escapeHtml(n.status)}${escapeHtml(dur)}]</span> ${escapeHtml(n.note.trim())}</li>`;
                })
                .join("")}</ul>
            </div>`,
          )
          .join("")}</div>`;

  const breachesHtml =
    report.breaches.length === 0
      ? ""
      : `<table class="data-table">
          <thead>
            <tr>
              <th>${escapeHtml(copy.review.weekCol)}</th>
              <th>${escapeHtml(copy.coherence.antiGoalsTitle)}</th>
              <th>${escapeHtml(copy.today.noteLabel)}</th>
            </tr>
          </thead>
          <tbody>
            ${report.breaches
              .map(
                (b) => `<tr>
                  <td class="mono">${escapeHtml(b.logDate)}</td>
                  <td><strong>${escapeHtml(b.target)}</strong><div class="hab-meta">${escapeHtml(b.antiGoalId)}${b.rule ? ` · ${escapeHtml(b.rule)}` : ""}</div></td>
                  <td>${escapeHtml(b.note.trim() || "—")}</td>
                </tr>`,
              )
              .join("")}
          </tbody>
        </table>`;

  const diagnosticItems = report.habits
    .filter((h) => h.skipped || h.diagnostic !== null)
    .map((h) => {
      if (h.skipped) {
        return `<div class="diag-row">
          <span class="badge badge-skip">${escapeHtml(copy.review.statusSkipped)}</span>
          <div><strong>${escapeHtml(h.name)} (${escapeHtml(h.habitId)})</strong> — ${escapeHtml(h.skipReason || copy.common.none)}</div>
        </div>`;
      }
      if (h.diagnostic) {
        return `<div class="diag-row">
          <span class="badge badge-warn">${escapeHtml(copy.review.rootCauses[h.diagnostic.rootCause])}</span>
          <div><strong>${escapeHtml(h.name)} (${escapeHtml(h.habitId)})</strong> — ${escapeHtml(h.diagnostic.systemPatch)}</div>
        </div>`;
      }
      return "";
    })
    .join("");

  return `<!doctype html>
<html lang="${escapeHtml(localeTag)}">
<head>
  <meta charset="utf-8" />
  <title>Consistency-Council-Report-${escapeHtml(report.weekId)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 20px;
      background: #ffffff;
      color: #0f172a;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 12px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0284c7;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .brand { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; color: #0284c7; text-transform: uppercase; }
    h1 { margin: 4px 0 2px; font-size: 20px; color: #0f172a; }
    .meta-line { font-size: 11px; color: #475569; }
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .kpi {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 10px 12px;
      background: #f8fafc;
    }
    .kpi-label { font-size: 10px; font-weight: 600; color: #475569; text-transform: uppercase; }
    .kpi-val { font-size: 20px; font-weight: 800; margin-top: 2px; }
    .sub { display: block; font-size: 10px; color: #475569; margin-top: 2px; }
    .ok { color: #15803d; }
    .bad { color: #b91c1c; }
    .warn { color: #b45309; }
    .muted { color: #475569; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    section {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 12px 14px;
      margin-bottom: 14px;
      break-inside: avoid;
    }
    h2 { margin: 0 0 10px; font-size: 13px; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 5px; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 11px; }
    .data-table th { text-align: left; font-size: 10px; color: #475569; text-transform: uppercase; padding: 5px 6px; border-bottom: 1px solid #cbd5e1; }
    .data-table td { padding: 7px 6px; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
    .hab-name { font-weight: 600; color: #0f172a; }
    .hab-meta { font-size: 10px; color: #64748b; }
    .day-row { display: flex; gap: 3px; }
    .day-pill { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 4px; font-size: 9px; font-weight: 700; }
    .pill-full { background: #dcfce7; color: #15803d; border: 1px solid #86efac; }
    .pill-mve { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }
    .pill-missed { background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; }
    .pill-empty { background: #f1f5f9; color: #64748b; border: 1px solid #cbd5e1; }
    .badge { display: inline-block; padding: 2px 6px; border-radius: 5px; font-size: 10px; font-weight: 700; }
    .badge-ok { background: #dcfce7; color: #15803d; }
    .badge-warn { background: #fef3c7; color: #b45309; }
    .badge-skip { background: #e2e8f0; color: #334155; }
    .notes-grid { display: grid; gap: 8px; }
    .note-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px 10px; background: #f8fafc; }
    .note-card-head { display: flex; justify-content: space-between; margin-bottom: 4px; font-size: 11px; }
    .note-card ul { margin: 0; padding-left: 16px; }
    .note-card li { margin: 2px 0; }
    .date-tag { color: #0369a1; font-size: 10px; }
    .ok-box { margin: 0; padding: 8px 10px; border-radius: 8px; background: #f0fdf4; border: 1px solid #bbf7d0; color: #15803d; font-weight: 600; }
    .empty { margin: 0; color: #64748b; font-style: italic; }
    .diag-row { display: flex; align-items: baseline; gap: 8px; padding: 5px 0; border-bottom: 1px solid #f1f5f9; }
    .diag-row:last-child { border-bottom: none; }
    .reflection { white-space: pre-wrap; margin: 0; color: #0f172a; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <header class="header">
    <div>
      <div class="brand">Consistency Council</div>
      <h1>${escapeHtml(copy.review.reportHeaderSubtitle)} · ${escapeHtml(report.weekId)}</h1>
      <div class="meta-line">${escapeHtml(report.startDate)} – ${escapeHtml(report.endDate)}${report.cycleId ? ` · ${escapeHtml(report.cycleId)}` : ""}${displayName ? ` · ${escapeHtml(displayName)}` : ""}</div>
    </div>
    <div class="meta-line mono">${escapeHtml(copy.review.reportGeneratedLabel)}: ${escapeHtml(submittedFormatted)}</div>
  </header>

  <div class="kpis">
    <div class="kpi">
      <div class="kpi-label">${escapeHtml(copy.kpi.weeklyRate)}</div>
      <div class="kpi-val ${report.averageRatePct >= 70 ? "ok" : "warn"}">${report.averageRatePct}%</div>
      ${deltaHtml}
      ${
        report.skippedHabits.length > 0 && report.activeAverageRatePct !== null
          ? `<span class="sub">${escapeHtml(copy.review.activeAvgLabel)}: ${report.activeAverageRatePct}%</span>`
          : ""
      }
    </div>
    <div class="kpi">
      <div class="kpi-label">${escapeHtml(copy.review.qualityCol)}</div>
      <div class="kpi-val">${report.totalCompleted}</div>
      <span class="sub">${escapeHtml(copy.kpi.fullLabel)} ${report.totalFull} · ${escapeHtml(copy.kpi.mveShareLabel)} ${report.totalMve} · ${report.totalMissed} Missed</span>
      ${buildQualityStackedBarSvg(report)}
    </div>
    <div class="kpi">
      <div class="kpi-label">${escapeHtml(copy.review.totalDurationLabel)}</div>
      <div class="kpi-val">${escapeHtml(formatDurationHuman(report.totalDurationMin))}</div>
      <span class="sub">${
        report.primaryInvariant
          ? `${escapeHtml(report.primaryInvariant.label)}: ${report.primaryInvariant.completedCount}/${report.primaryInvariant.targetWeekly}`
          : escapeHtml(copy.common.notConfigured)
      }</span>
    </div>
    <div class="kpi">
      <div class="kpi-label">${escapeHtml(copy.review.antiGoalBreachesLabel)}</div>
      <div class="kpi-val ${report.breaches.length === 0 ? "ok" : "bad"}">${report.breaches.length}</div>
      <span class="sub">${escapeHtml(
        report.recoveryCompleted
          ? copy.review.recoveryDoneHint
          : copy.review.recoveryPendingHint,
      )}</span>
    </div>
  </div>

  <section>
    <h2>${escapeHtml(copy.review.reportVisualChartTitle)}</h2>
    ${buildHabitRatesSvg(report)}
  </section>

  <section>
    <h2>${escapeHtml(copy.review.reportMatrixTitle)}</h2>
    <table class="data-table">
      <thead>
        <tr>
          <th>${escapeHtml(copy.review.habitCol)}</th>
          <th>${escapeHtml(`${dayLabels[0] ?? "Mon"}–${dayLabels[6] ?? "Sun"}`)}</th>
          <th>${escapeHtml(copy.review.actualTargetCol)}</th>
          <th>${escapeHtml(copy.review.qualityCol)}</th>
          <th>${escapeHtml(copy.today.durationLabel)}</th>
          <th>${escapeHtml(copy.review.rateCol)}</th>
          <th>${escapeHtml(copy.review.statusCol)}</th>
        </tr>
      </thead>
      <tbody>${matrixRows}</tbody>
    </table>
  </section>

  ${
    notesHtml
      ? `<section>
          <h2>${escapeHtml(copy.review.notesSectionTitle)}</h2>
          ${notesHtml}
        </section>`
      : ""
  }

  ${
    breachesHtml
      ? `<section>
          <h2>${escapeHtml(copy.review.breachesSectionTitle)}</h2>
          ${breachesHtml}
        </section>`
      : ""
  }

  ${
    diagnosticItems
      ? `<section>
          <h2>${escapeHtml(copy.review.reportPatchesTitle)}</h2>
          ${diagnosticItems}
        </section>`
      : ""
  }

  ${
    report.reflectionNote.trim().length > 0
      ? `<section>
          <h2>${escapeHtml(copy.review.reflectionLabel)}</h2>
          <p class="reflection">${escapeHtml(report.reflectionNote.trim())}</p>
        </section>`
      : ""
  }
</body>
</html>`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below when Clipboard API rejects (e.g. non-secure origin)
    }
  }
  if (typeof document === "undefined") {
    return false;
  }
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

export function printWeeklyReportPdf(
  report: WeeklyReviewReport,
  locale: Locale = "en",
  displayName?: string | undefined,
): boolean {
  if (typeof document === "undefined" || !document.body) {
    return false;
  }

  const html = buildWeeklyReportPrintHtml(report, locale, displayName);
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.visibility = "hidden";

  let cleanedUp = false;
  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  iframe.onload = () => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    win.addEventListener("afterprint", cleanup, { once: true });
    window.setTimeout(cleanup, 60_000);
    win.focus();
    win.print();
  };

  iframe.srcdoc = html;
  document.body.appendChild(iframe);
  return true;
}
