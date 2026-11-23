import {
  type AtomicHabit,
  type KeyResult,
  type SystemSpec,
  stringifySpecYaml,
} from "@coherence/contracts";
import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import { ApiClientError } from "../../lib/api-client.js";
import { ConfirmDeleteModal, HabitModal, KrModal } from "./TrackingModals.js";
import {
  compareKrId,
  findHabitDependencies,
  findKrDependencies,
  formatApiError,
  nextAvailableId,
  nextAvailableKrId,
  type ParsedImportResult,
  parseImportJsonText,
} from "./tracking-helpers.js";
import { useTrackingI18n } from "./tracking-i18n.js";
import {
  useExportBundle,
  useImportBundle,
  useSaveSpecJson,
  useSaveSpecYaml,
  useSpec,
  useSpecRevisions,
  useValidateSpecYaml,
} from "./use-tracking.js";

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function CoherenceTreeView() {
  const { t } = useTrackingI18n();
  const specQuery = useSpec();
  const revisionsQuery = useSpecRevisions();

  const validateYamlMutation = useValidateSpecYaml();
  const saveYamlMutation = useSaveSpecYaml();
  const saveJsonMutation = useSaveSpecJson();
  const exportMutation = useExportBundle();
  const importMutation = useImportBundle();

  const specData = specQuery.data;
  const spec = specData?.spec;
  const revisions = revisionsQuery.data ?? [];

  const [yamlText, setYamlText] = useState("");
  const [syncedVersion, setSyncedVersion] = useState<number | null>(null);
  const [yamlStatus, setYamlStatus] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const [crudError, setCrudError] = useState<string | null>(null);
  const [krModalState, setKrModalState] = useState<{
    open: boolean;
    mode: "add" | "edit";
    objectiveId: string;
    objectiveTitle: string;
    kr: KeyResult;
  } | null>(null);
  const [habitModalState, setHabitModalState] = useState<{
    open: boolean;
    mode: "add" | "edit";
    habit: AtomicHabit;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: "kr"; objectiveId: string; kr: KeyResult }
    | { kind: "habit"; habit: AtomicHabit }
    | null
  >(null);

  const [parsedJsonImport, setParsedJsonImport] =
    useState<ParsedImportResult | null>(null);
  const [yamlImportText, setYamlImportText] = useState("");
  const [importStatus, setImportStatus] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (specData && specData.version !== syncedVersion) {
      setYamlText(specData.rawYaml);
      setSyncedVersion(specData.version);
    }
  }, [specData, syncedVersion]);

  const allKeyResults = useMemo<KeyResult[]>(() => {
    if (!spec) return [];
    return spec.objectives.flatMap((o) => o.key_results);
  }, [spec]);

  const sortedObjectives = useMemo(() => {
    if (!spec) return [];
    return [...spec.objectives].sort((a, b) => a.priority - b.priority);
  }, [spec]);

  async function handleDryRunYaml() {
    setYamlStatus(null);
    try {
      const res = await validateYamlMutation.mutateAsync({
        yamlContent: yamlText,
      });
      setYamlStatus({
        kind: "ok",
        text: `${t.coherence.yamlValidMsg}: ${res.cycleId} (${res.habitsCount} ${t.coherence.habitsLabel}, ${res.scheduleBlocksCount} ${t.coherence.blocksLabel})`,
      });
    } catch (err) {
      setYamlStatus({
        kind: "err",
        text: formatApiError(err, t.common.errorLoad),
      });
    }
  }

  async function handleSaveYaml() {
    setYamlStatus(null);
    try {
      const res = await saveYamlMutation.mutateAsync({
        yamlContent: yamlText,
      });
      setSyncedVersion(res.version);
      setYamlStatus({
        kind: "ok",
        text: `${t.coherence.yamlValidMsg} · v${res.version} (${res.cycleId})`,
      });
    } catch (err) {
      setYamlStatus({
        kind: "err",
        text: formatApiError(err, t.common.errorLoad),
      });
    }
  }

  function openAddKrModal(objectiveId: string, objectiveTitle: string) {
    if (!spec) return;
    const newKrId = nextAvailableKrId(
      allKeyResults.map((k) => k.id),
      objectiveId,
    );
    setCrudError(null);
    setKrModalState({
      open: true,
      mode: "add",
      objectiveId,
      objectiveTitle,
      kr: {
        id: newKrId,
        title: "",
        target_90d: 30,
        weekly_target: 3,
        unit: "sessions",
      },
    });
  }

  function openEditKrModal(
    objectiveId: string,
    objectiveTitle: string,
    kr: KeyResult,
  ) {
    setCrudError(null);
    setKrModalState({
      open: true,
      mode: "edit",
      objectiveId,
      objectiveTitle,
      kr,
    });
  }

  async function handleSaveKrModal(savedKr: KeyResult) {
    if (!spec || !krModalState) return;
    setCrudError(null);
    const nextSpec: SystemSpec = {
      ...spec,
      objectives: spec.objectives.map((obj) => {
        if (obj.id !== krModalState.objectiveId) return obj;
        const nextKrs =
          krModalState.mode === "add"
            ? [...obj.key_results, savedKr]
            : obj.key_results.map((k) => (k.id === savedKr.id ? savedKr : k));
        return { ...obj, key_results: nextKrs };
      }),
    };
    try {
      await saveJsonMutation.mutateAsync(nextSpec);
      setKrModalState(null);
    } catch (err) {
      setCrudError(formatApiError(err, t.common.errorLoad));
    }
  }

  function openAddHabitModal(defaultKrId: string) {
    if (!spec) return;
    const newId = nextAvailableId(
      spec.atomic_habits.map((h) => h.id),
      "HAB-",
    );
    setCrudError(null);
    setHabitModalState({
      open: true,
      mode: "add",
      habit: {
        id: newId,
        name: "",
        parent_kr: defaultKrId,
        trigger: "",
        action: "",
        duration_min: 20,
        mve: "",
        weekly_target_days: 5,
        friction_design: "",
      },
    });
  }

  function openEditHabitModal(habit: AtomicHabit) {
    setCrudError(null);
    setHabitModalState({
      open: true,
      mode: "edit",
      habit,
    });
  }

  async function handleSaveHabitModal(savedHabit: AtomicHabit) {
    if (!spec || !habitModalState) return;
    setCrudError(null);
    const nextSpec: SystemSpec = {
      ...spec,
      atomic_habits:
        habitModalState.mode === "add"
          ? [...spec.atomic_habits, savedHabit]
          : spec.atomic_habits.map((h) =>
              h.id === savedHabit.id ? savedHabit : h,
            ),
    };
    try {
      await saveJsonMutation.mutateAsync(nextSpec);
      setHabitModalState(null);
    } catch (err) {
      setCrudError(formatApiError(err, t.common.errorLoad));
    }
  }

  async function handleConfirmDelete() {
    if (!spec || !deleteTarget) return;
    setCrudError(null);
    let nextSpec: SystemSpec;
    if (deleteTarget.kind === "kr") {
      nextSpec = {
        ...spec,
        objectives: spec.objectives.map((obj) =>
          obj.id === deleteTarget.objectiveId
            ? {
                ...obj,
                key_results: obj.key_results.filter(
                  (k) => k.id !== deleteTarget.kr.id,
                ),
              }
            : obj,
        ),
      };
    } else {
      nextSpec = {
        ...spec,
        atomic_habits: spec.atomic_habits.filter(
          (h) => h.id !== deleteTarget.habit.id,
        ),
      };
    }
    try {
      await saveJsonMutation.mutateAsync(nextSpec);
      setDeleteTarget(null);
    } catch (err) {
      setCrudError(formatApiError(err, t.common.errorLoad));
    }
  }

  async function handleExportJson() {
    setImportStatus(null);
    try {
      const bundle = await exportMutation.mutateAsync();
      downloadTextFile(
        `coherence-backup-${bundle.spec.system_state.cycle_id}.json`,
        JSON.stringify(bundle, null, 2),
        "application/json",
      );
    } catch (err) {
      setImportStatus({
        kind: "err",
        text: formatApiError(err, t.common.errorLoad),
      });
    }
  }

  function handleExportYaml() {
    if (!specData) return;
    downloadTextFile(
      `coherence-spec-${specData.spec.system_state.cycle_id}.yaml`,
      specData.rawYaml || stringifySpecYaml(specData.spec),
      "text/yaml",
    );
  }

  async function handleJsonFileChange(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setImportStatus(null);
      setParsedJsonImport(parseImportJsonText(text));
    } finally {
      input.value = "";
    }
  }

  async function handleYamlFileChange(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setYamlImportText(text);
    } finally {
      input.value = "";
    }
  }

  async function handleConfirmJsonImport() {
    if (!parsedJsonImport?.ok) return;
    setImportStatus(null);
    try {
      const res = await importMutation.mutateAsync({
        mode: "replace_all",
        bundle: parsedJsonImport.bundle,
      });
      setParsedJsonImport(null);
      setSyncedVersion(null);
      setImportStatus({
        kind: "ok",
        text: `${t.coherence.importSuccess} (v${res.specVersion}, ${res.dailyLogsCount} ${t.coherence.logsLabel}, ${res.weeklyReviewsCount} ${t.coherence.reviewsLabel})`,
      });
    } catch (err) {
      setImportStatus({
        kind: "err",
        text: formatApiError(err, t.common.errorLoad),
      });
    }
  }

  async function handleConfirmYamlImport() {
    if (yamlImportText.trim().length < 20) return;
    setImportStatus(null);
    try {
      const res = await importMutation.mutateAsync({
        mode: "spec_yaml_only",
        yamlContent: yamlImportText,
      });
      setYamlImportText("");
      setSyncedVersion(null);
      setImportStatus({
        kind: "ok",
        text: `${t.coherence.importSuccess} (v${res.specVersion})`,
      });
    } catch (err) {
      setImportStatus({
        kind: "err",
        text: formatApiError(err, t.common.errorLoad),
      });
    }
  }

  if (specQuery.isLoading) {
    return (
      <div className="glass-surface rounded-2xl p-6 text-sm text-[#7d8b9e]">
        {t.common.loading}
      </div>
    );
  }

  const isMissingSpec =
    specQuery.error instanceof ApiClientError && specQuery.error.status === 404;

  let deleteBlockedReason: string | null = null;
  let deleteDependencyIds: string[] | undefined;
  if (spec && deleteTarget) {
    if (deleteTarget.kind === "kr") {
      const deps = findKrDependencies(spec, deleteTarget.kr.id);
      if (deps.isLastKrInObjective) {
        deleteBlockedReason = t.modals.deleteBlockedLastKr;
      } else if (deps.habitIds.length > 0 || deps.blockIds.length > 0) {
        deleteBlockedReason = t.modals.deleteBlockedDependencies;
        deleteDependencyIds = [...deps.habitIds, ...deps.blockIds];
      }
    } else {
      const deps = findHabitDependencies(spec, deleteTarget.habit.id);
      if (deps.isLastHabit) {
        deleteBlockedReason = t.modals.deleteBlockedLastHabit;
      } else if (deps.isPrimaryInvariant) {
        deleteBlockedReason = t.modals.deleteBlockedPrimaryInvariant;
      }
    }
  }

  return (
    <div className="grid gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-base font-bold text-[#eef2f6]">
            {t.coherence.title}
          </h2>
          {specData && (
            <>
              <span className="rounded-md border border-[#22c55e]/50 bg-[#22c55e]/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#86efac]">
                {t.coherence.zeroOrphans}
              </span>
              <span className="rounded-md border border-white/10 bg-[#161d26] px-2.5 py-0.5 font-mono text-[11px] text-[#38bdf8]">
                v{specData.version} · {specData.spec.system_state.cycle_id}
              </span>
            </>
          )}
        </div>
      </div>

      {isMissingSpec && (
        <div className="glass-surface rounded-2xl p-5">
          <h3 className="text-sm font-bold text-[#eef2f6]">
            {t.common.noSpecTitle}
          </h3>
          <p className="mt-1 text-xs text-[#7d8b9e]">{t.common.noSpecDesc}</p>
        </div>
      )}

      {specQuery.error && !isMissingSpec && (
        <div className="rounded-2xl border border-[#ef4444]/50 bg-[#ef4444]/15 p-6 text-sm text-[#fecaca]">
          {formatApiError(specQuery.error, t.common.errorLoad)}
        </div>
      )}

      {spec && (
        <>
          {/* Layer 1, Layer 2, Anti-Goals */}
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="glass-surface rounded-2xl p-5">
              <h3 className="mb-3 text-sm font-bold text-[#38bdf8]">
                {t.coherence.invariantsTitle}
              </h3>
              <ul className="grid gap-2.5">
                {spec.layer_1_invariants.map((inv) => (
                  <li
                    key={inv.id}
                    className="rounded-xl border border-white/8 bg-[#161d26]/70 p-3 text-xs"
                  >
                    <div className="font-semibold text-[#eef2f6]">
                      <span className="mr-1.5 font-mono text-[#7d8b9e]">
                        {inv.id}
                      </span>
                      {inv.title}
                    </div>
                    <p className="mt-1 text-[#7d8b9e]">{inv.rule}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="glass-surface rounded-2xl p-5">
              <h3 className="mb-3 text-sm font-bold text-[#a78bfa]">
                {t.coherence.visionTitle}
              </h3>
              <ul className="grid gap-2.5">
                {spec.layer_2_vision.map((vis) => (
                  <li
                    key={vis.id}
                    className="rounded-xl border border-white/8 bg-[#161d26]/70 p-3 text-xs"
                  >
                    <div className="font-semibold text-[#eef2f6]">
                      <span className="mr-1.5 font-mono text-[#7d8b9e]">
                        {vis.id}
                      </span>
                      {vis.domain}
                    </div>
                    <p className="mt-1 text-[#7d8b9e]">{vis.target}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="glass-surface rounded-2xl p-5">
              <h3 className="mb-3 text-sm font-bold text-[#f59e0b]">
                {t.coherence.antiGoalsTitle}
              </h3>
              <ul className="grid gap-2.5">
                {spec.anti_goals.map((ag) => (
                  <li
                    key={ag.id}
                    className="rounded-xl border border-white/8 bg-[#161d26]/70 p-3 text-xs"
                  >
                    <div className="font-semibold text-[#eef2f6]">
                      <span className="mr-1.5 font-mono text-[#7d8b9e]">
                        {ag.id}
                      </span>
                      {ag.target}
                    </div>
                    <p className="mt-1 text-[#7d8b9e]">{ag.rule}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Layer 3 -> 5 Coherence Graph */}
          <section className="glass-surface rounded-2xl p-5">
            <h3 className="mb-4 text-sm font-bold text-[#eef2f6]">
              {t.coherence.graphTitle}
            </h3>

            <div className="grid gap-5">
              {sortedObjectives.map((obj) => {
                const sortedKrs = [...obj.key_results].sort((a, b) =>
                  compareKrId(a.id, b.id),
                );
                return (
                  <div
                    key={obj.id}
                    className="rounded-2xl border border-white/10 bg-[#11161d]/80 p-4"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/8 pb-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-[#38bdf8]/40 bg-[#38bdf8]/12 px-2 py-0.5 font-mono text-xs font-bold text-[#38bdf8]">
                          P{obj.priority} · {obj.id}
                        </span>
                        <h4 className="text-sm font-bold text-[#eef2f6]">
                          {obj.title}
                        </h4>
                        <span className="font-mono text-[11px] text-[#7d8b9e]">
                          ← {obj.parent_vision}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openAddKrModal(obj.id, obj.title)}
                        className="cursor-pointer rounded-lg border border-white/15 bg-[#161d26] px-2.5 py-1 text-xs font-semibold text-[#38bdf8] hover:border-[#38bdf8]"
                      >
                        {t.coherence.addKr}
                      </button>
                    </div>

                    <div className="grid gap-3">
                      {sortedKrs.map((kr) => {
                        const linkedHabits = spec.atomic_habits.filter(
                          (h) => h.parent_kr === kr.id,
                        );
                        const linkedBlocks = spec.weekly_schedule.filter(
                          (b) => b.parent_kr === kr.id,
                        );

                        return (
                          <div
                            key={kr.id}
                            className="rounded-xl border border-white/8 bg-[#161d26]/65 p-3.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-[#a78bfa]">
                                    {kr.id}
                                  </span>
                                  <span className="text-sm font-semibold text-[#eef2f6]">
                                    {kr.title}
                                  </span>
                                </div>
                                <div className="mt-1 flex flex-wrap gap-3 font-mono text-[11px] text-[#7d8b9e]">
                                  <span>
                                    {t.coherence.target90dShort}:{" "}
                                    {kr.target_90d} {kr.unit}
                                  </span>
                                  <span>
                                    {t.coherence.weeklyTargetShort}:{" "}
                                    {kr.weekly_target} {kr.unit}
                                  </span>
                                  <span>
                                    {t.coherence.blocksLabel}:{" "}
                                    {linkedBlocks.length}
                                  </span>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openAddHabitModal(kr.id)}
                                  className="cursor-pointer rounded-lg border border-white/10 bg-[#11161d] px-2 py-1 text-[11px] text-[#22c55e] hover:border-[#22c55e]/60"
                                >
                                  {t.coherence.addHabit}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openEditKrModal(obj.id, obj.title, kr)
                                  }
                                  className="cursor-pointer rounded-lg border border-white/10 bg-[#11161d] px-2 py-1 text-[11px] text-[#7d8b9e] hover:border-[#38bdf8] hover:text-white"
                                >
                                  {t.common.edit}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCrudError(null);
                                    setDeleteTarget({
                                      kind: "kr",
                                      objectiveId: obj.id,
                                      kr,
                                    });
                                  }}
                                  className="cursor-pointer rounded-lg border border-[#ef4444]/30 bg-[#11161d] px-2 py-1 text-[11px] text-[#fca5a5] hover:bg-[#ef4444]/15"
                                >
                                  {t.common.delete}
                                </button>
                              </div>
                            </div>

                            {linkedHabits.length > 0 && (
                              <div className="mt-2.5 grid gap-1.5 border-t border-white/8 pt-2.5">
                                {linkedHabits.map((hab) => (
                                  <div
                                    key={hab.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/6 bg-[#090c10]/60 px-3 py-1.5 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-[11px] text-[#22c55e]">
                                        {hab.id}
                                      </span>
                                      <span className="font-medium text-[#eef2f6]">
                                        {hab.name}
                                      </span>
                                      <span className="font-mono text-[11px] text-[#7d8b9e]">
                                        {hab.weekly_target_days}
                                        {t.today.targetPerWeek} ·{" "}
                                        {hab.duration_min}m
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => openEditHabitModal(hab)}
                                        className="cursor-pointer text-[11px] text-[#7d8b9e] hover:text-[#38bdf8]"
                                      >
                                        {t.common.edit}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setCrudError(null);
                                          setDeleteTarget({
                                            kind: "habit",
                                            habit: hab,
                                          });
                                        }}
                                        className="cursor-pointer text-[11px] text-[#fca5a5] hover:underline"
                                      >
                                        {t.common.delete}
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* YAML Editor + Revisions */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="glass-surface rounded-2xl p-5 lg:col-span-2">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#eef2f6]">
              {t.coherence.yamlTitle}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={
                  validateYamlMutation.isPending || yamlText.trim().length < 20
                }
                onClick={() => void handleDryRunYaml()}
                className="cursor-pointer rounded-xl border border-white/15 bg-[#161d26] px-3 py-1.5 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8] disabled:opacity-50"
              >
                {t.coherence.yamlDryRun}
              </button>
              <button
                type="button"
                disabled={
                  saveYamlMutation.isPending || yamlText.trim().length < 20
                }
                onClick={() => void handleSaveYaml()}
                className="cursor-pointer rounded-xl bg-[#38bdf8] px-3.5 py-1.5 text-xs font-semibold text-[#071018] hover:brightness-110 disabled:opacity-50"
              >
                {saveYamlMutation.isPending
                  ? t.common.saving
                  : t.coherence.yamlSave}
              </button>
            </div>
          </div>

          {yamlStatus && (
            <div
              className={`mb-3 rounded-xl border px-3 py-2 text-xs ${
                yamlStatus.kind === "ok"
                  ? "border-[#22c55e]/50 bg-[#22c55e]/15 text-[#86efac]"
                  : "border-[#ef4444]/60 bg-[#ef4444]/15 text-[#fecaca]"
              }`}
            >
              {yamlStatus.text}
            </div>
          )}

          <textarea
            aria-label={t.coherence.yamlTitle}
            value={yamlText}
            onChange={(e) => setYamlText(e.target.value)}
            rows={18}
            spellCheck={false}
            className="w-full rounded-xl border border-white/10 bg-[#090c10] p-3 font-mono text-xs leading-relaxed text-[#eef2f6] outline-none focus:border-[#38bdf8]"
          />
        </section>

        <section className="glass-surface rounded-2xl p-5">
          <h3 className="mb-3 text-sm font-bold text-[#eef2f6]">
            {t.coherence.revisionsTitle}
          </h3>
          {revisions.length === 0 ? (
            <p className="text-xs text-[#7d8b9e]">{t.coherence.noRevisions}</p>
          ) : (
            <ul className="grid max-h-[400px] gap-2 overflow-y-auto pr-1">
              {revisions.map((rev) => (
                <li
                  key={rev.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#161d26]/70 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-mono font-bold text-[#38bdf8]">
                      v{rev.version}
                    </div>
                    <div className="font-mono text-[10px] text-[#7d8b9e]">
                      {rev.createdAt.slice(0, 16).replace("T", " ")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setYamlText(rev.rawYaml);
                      setYamlStatus(null);
                    }}
                    className="cursor-pointer rounded-lg border border-white/10 bg-[#11161d] px-2.5 py-1 text-[11px] font-medium text-[#eef2f6] hover:border-[#38bdf8]"
                  >
                    {t.coherence.loadRevision}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Export & Import */}
      <section className="glass-surface rounded-2xl p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[#eef2f6]">
            {t.coherence.exportImportTitle}
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exportMutation.isPending || !spec}
              onClick={() => void handleExportJson()}
              className="cursor-pointer rounded-xl border border-white/15 bg-[#161d26] px-3 py-1.5 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8] disabled:opacity-50"
            >
              {t.coherence.exportJson}
            </button>
            <button
              type="button"
              disabled={!specData}
              onClick={handleExportYaml}
              className="cursor-pointer rounded-xl border border-white/15 bg-[#161d26] px-3 py-1.5 text-xs font-semibold text-[#eef2f6] hover:border-[#38bdf8] disabled:opacity-50"
            >
              {t.coherence.exportYaml}
            </button>
          </div>
        </div>

        {importStatus && (
          <div
            className={`mb-4 rounded-xl border px-3 py-2 text-xs ${
              importStatus.kind === "ok"
                ? "border-[#22c55e]/50 bg-[#22c55e]/15 text-[#86efac]"
                : "border-[#ef4444]/60 bg-[#ef4444]/15 text-[#fecaca]"
            }`}
          >
            {importStatus.text}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {/* JSON replace_all */}
          <div className="rounded-xl border border-white/10 bg-[#11161d]/70 p-4">
            <label className="grid gap-2 text-xs font-semibold text-[#eef2f6]">
              {t.coherence.importJsonLabel}
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleJsonFileChange(e)}
                className="block w-full cursor-pointer text-xs text-[#7d8b9e] file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-white/15 file:bg-[#161d26] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#eef2f6]"
              />
            </label>

            {parsedJsonImport && !parsedJsonImport.ok && (
              <div className="mt-3 rounded-lg border border-[#ef4444]/50 bg-[#ef4444]/15 p-2.5 text-xs text-[#fecaca]">
                {t.coherence.invalidImportFile}: {parsedJsonImport.error}
              </div>
            )}

            {parsedJsonImport?.ok ? (
              <div className="mt-3 grid gap-2 rounded-lg border border-[#f59e0b]/40 bg-[#f59e0b]/10 p-3 text-xs">
                <div className="font-semibold text-[#fde68a]">
                  {t.coherence.importPreview}:{" "}
                  {parsedJsonImport.summary.kind.toUpperCase()} ·{" "}
                  {parsedJsonImport.summary.cycleId}
                </div>
                <div className="font-mono text-[11px] text-[#eef2f6]">
                  {t.coherence.logsLabel}:{" "}
                  {parsedJsonImport.summary.dailyLogsCount} ·{" "}
                  {t.coherence.antiGoalsLabel}:{" "}
                  {parsedJsonImport.summary.antiGoalLogsCount} ·{" "}
                  {t.coherence.reviewsLabel}:{" "}
                  {parsedJsonImport.summary.weeklyReviewsCount} ·{" "}
                  {t.coherence.patchesLabel}:{" "}
                  {parsedJsonImport.summary.systemPatchesCount}
                </div>
                <p className="text-[11px] text-[#fcd34d]">
                  {t.coherence.confirmReplaceAllWarning}
                </p>
                <button
                  type="button"
                  disabled={importMutation.isPending}
                  onClick={() => void handleConfirmJsonImport()}
                  className="cursor-pointer rounded-lg bg-[#f59e0b] px-3 py-1.5 text-xs font-semibold text-[#071018] hover:brightness-110 disabled:opacity-50"
                >
                  {t.coherence.confirmReplaceAll}
                </button>
              </div>
            ) : null}
          </div>

          {/* YAML spec_yaml_only */}
          <div className="rounded-xl border border-white/10 bg-[#11161d]/70 p-4">
            <label className="grid gap-2 text-xs font-semibold text-[#eef2f6]">
              {t.coherence.importYamlLabel}
              <input
                type="file"
                accept=".yaml,.yml,text/yaml"
                onChange={(e) => void handleYamlFileChange(e)}
                className="block w-full cursor-pointer text-xs text-[#7d8b9e] file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-white/15 file:bg-[#161d26] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#eef2f6]"
              />
            </label>
            <textarea
              aria-label={t.coherence.importYamlLabel}
              value={yamlImportText}
              onChange={(e) => setYamlImportText(e.target.value)}
              rows={4}
              placeholder="schema_version: '2.0'..."
              className="mt-2.5 w-full rounded-lg border border-white/10 bg-[#090c10] p-2 font-mono text-[11px] text-[#eef2f6] outline-none focus:border-[#38bdf8]"
            />
            <button
              type="button"
              disabled={
                importMutation.isPending || yamlImportText.trim().length < 20
              }
              onClick={() => void handleConfirmYamlImport()}
              className="mt-2 cursor-pointer rounded-lg bg-[#38bdf8] px-3 py-1.5 text-xs font-semibold text-[#071018] hover:brightness-110 disabled:opacity-50"
            >
              {t.coherence.yamlSave}
            </button>
          </div>
        </div>
      </section>

      {krModalState && (
        <KrModal
          open={krModalState.open}
          mode={krModalState.mode}
          objectiveTitle={krModalState.objectiveTitle}
          initialKr={krModalState.kr}
          isSaving={saveJsonMutation.isPending}
          errorMessage={crudError}
          onClose={() => {
            setCrudError(null);
            setKrModalState(null);
          }}
          onSave={(kr) => void handleSaveKrModal(kr)}
        />
      )}

      {habitModalState && (
        <HabitModal
          open={habitModalState.open}
          mode={habitModalState.mode}
          initialHabit={habitModalState.habit}
          keyResults={allKeyResults}
          isSaving={saveJsonMutation.isPending}
          errorMessage={crudError}
          onClose={() => {
            setCrudError(null);
            setHabitModalState(null);
          }}
          onSave={(hab) => void handleSaveHabitModal(hab)}
        />
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          open={true}
          itemLabel={
            deleteTarget.kind === "kr"
              ? `${deleteTarget.kr.id} · ${deleteTarget.kr.title}`
              : `${deleteTarget.habit.id} · ${deleteTarget.habit.name}`
          }
          blockedReason={deleteBlockedReason}
          dependencyIds={deleteDependencyIds}
          isDeleting={saveJsonMutation.isPending}
          errorMessage={crudError}
          onClose={() => {
            setCrudError(null);
            setDeleteTarget(null);
          }}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}
    </div>
  );
}
