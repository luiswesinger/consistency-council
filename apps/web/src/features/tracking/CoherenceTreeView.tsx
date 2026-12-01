import {
  type AtomicHabit,
  type KeyResult,
  type PrimaryInvariantConfig,
  type SystemSpec,
  stringifySpecYaml,
} from "@coherence/contracts";
import { type ChangeEvent, useEffect, useMemo, useState } from "react";
import { ConceptInfoButton } from "../../components/ui/ConceptInfoButton.js";
import { ApiClientError } from "../../lib/api-client.js";
import {
  ConfirmDeleteModal,
  HabitModal,
  KrModal,
  PrimaryInvariantModal,
} from "./TrackingModals.js";
import {
  applyPrimaryInvariantToSpec,
  compareKrId,
  findHabitDependencies,
  findKrDependencies,
  formatApiError,
  nextAvailableId,
  nextAvailableKrId,
  type ParsedImportResult,
  parseImportJsonText,
  removeHabitFromSpec,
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
  const [primaryInvariantModalOpen, setPrimaryInvariantModalOpen] =
    useState(false);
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

  async function handleSavePrimaryInvariant(
    nextInvariant: PrimaryInvariantConfig | null,
  ) {
    if (!spec) return;
    setCrudError(null);
    const nextSpec = applyPrimaryInvariantToSpec(spec, nextInvariant);
    try {
      await saveJsonMutation.mutateAsync(nextSpec);
      setPrimaryInvariantModalOpen(false);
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
      nextSpec = removeHabitFromSpec(spec, deleteTarget.habit.id);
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
      <div className="glass-surface rounded-2xl p-6 text-sm text-muted">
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
      }
    }
  }

  return (
    <div className="grid gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <h2 className="text-base font-bold text-text">
              {t.coherence.title}
            </h2>
            <ConceptInfoButton topic="verticalCoherence" />
          </div>
          {specData && (
            <>
              <span className="rounded-md border border-ok/50 bg-ok/15 px-2.5 py-0.5 font-mono text-[11px] font-bold text-ok-fg">
                {t.coherence.zeroOrphans}
              </span>
              <span className="rounded-md border border-border-subtle bg-surface-elevated px-2.5 py-0.5 font-mono text-[11px] text-accent">
                v{specData.version} · {specData.spec.system_state.cycle_id}
              </span>
            </>
          )}
        </div>
      </div>

      {isMissingSpec && (
        <div className="glass-surface rounded-2xl p-5">
          <h3 className="text-sm font-bold text-text">
            {t.common.noSpecTitle}
          </h3>
          <p className="mt-1 text-xs text-muted">{t.common.noSpecDesc}</p>
        </div>
      )}

      {specQuery.error && !isMissingSpec && (
        <div className="rounded-2xl border border-bad/50 bg-bad/15 p-6 text-sm text-bad-fg">
          {formatApiError(specQuery.error, t.common.errorLoad)}
        </div>
      )}

      {spec && (
        <>
          {/* Layer 1, Layer 2, Anti-Goals */}
          <div className="grid gap-4 lg:grid-cols-3">
            <section className="glass-surface rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-1.5">
                <h3 className="text-sm font-bold text-accent">
                  {t.coherence.invariantsTitle}
                </h3>
                <ConceptInfoButton topic="invariants" />
              </div>

              {(() => {
                const prim = spec.system_state.primary_invariant;
                const matchedHabit = prim
                  ? spec.atomic_habits.find((h) => h.id === prim.habit_id)
                  : undefined;
                return (
                  <div
                    data-coherence-primary-invariant="true"
                    className="mb-3 rounded-xl border border-accent/35 bg-accent/10 p-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold uppercase tracking-wide text-[10px] text-accent">
                        {t.kpi.primaryInvariant}
                      </span>
                      <button
                        type="button"
                        data-edit-primary-invariant="true"
                        aria-label={t.modals.primaryInvariantEditAria}
                        onClick={() => {
                          setCrudError(null);
                          setPrimaryInvariantModalOpen(true);
                        }}
                        className="cursor-pointer rounded-lg border border-accent/40 bg-surface-elevated/90 px-2 py-0.5 text-[11px] font-semibold text-accent transition hover:bg-accent/15"
                      >
                        {prim
                          ? t.common.edit
                          : t.modals.primaryInvariantConfigureBtn}
                      </button>
                    </div>
                    {prim ? (
                      <div className="mt-1.5 grid gap-0.5">
                        <div className="font-semibold text-text">
                          {prim.label}
                        </div>
                        <div className="text-muted">
                          {matchedHabit?.name ?? prim.habit_id} ·{" "}
                          <span className="font-mono text-accent">
                            {t.kpi.invariantMinPrefix} {prim.min_weekly} /{" "}
                            {prim.target_weekly}
                            {t.modals.weeklyDaysUnitShort}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1 text-muted">
                        {t.common.notConfigured}
                      </p>
                    )}
                  </div>
                );
              })()}

              <ul className="grid gap-2.5">
                {spec.layer_1_invariants.map((inv) => (
                  <li
                    key={inv.id}
                    className="rounded-xl border border-border-subtle bg-surface-elevated/70 p-3 text-xs"
                  >
                    <div className="font-semibold text-text">
                      <span className="mr-1.5 font-mono text-muted">
                        {inv.id}
                      </span>
                      {inv.title}
                    </div>
                    <p className="mt-1 text-muted">{inv.rule}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="glass-surface rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-1.5">
                <h3 className="text-sm font-bold text-purple">
                  {t.coherence.visionTitle}
                </h3>
                <ConceptInfoButton topic="vision" />
              </div>
              <ul className="grid gap-2.5">
                {spec.layer_2_vision.map((vis) => (
                  <li
                    key={vis.id}
                    className="rounded-xl border border-border-subtle bg-surface-elevated/70 p-3 text-xs"
                  >
                    <div className="font-semibold text-text">
                      <span className="mr-1.5 font-mono text-muted">
                        {vis.id}
                      </span>
                      {vis.domain}
                    </div>
                    <p className="mt-1 text-muted">{vis.target}</p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="glass-surface rounded-2xl p-5">
              <h3 className="mb-3 text-sm font-bold text-warn">
                {t.coherence.antiGoalsTitle}
              </h3>
              <ul className="grid gap-2.5">
                {spec.anti_goals.map((ag) => (
                  <li
                    key={ag.id}
                    className="rounded-xl border border-border-subtle bg-surface-elevated/70 p-3 text-xs"
                  >
                    <div className="font-semibold text-text">
                      <span className="mr-1.5 font-mono text-muted">
                        {ag.id}
                      </span>
                      {ag.target}
                    </div>
                    <p className="mt-1 text-muted">{ag.rule}</p>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Layer 3 -> 5 Coherence Graph */}
          <section className="glass-surface rounded-2xl p-5">
            <div className="mb-4 flex items-center gap-1.5">
              <h3 className="text-sm font-bold text-text">
                {t.coherence.graphTitle}
              </h3>
              <ConceptInfoButton topic="okrs" />
            </div>

            <div className="grid gap-5">
              {sortedObjectives.map((obj) => {
                const sortedKrs = [...obj.key_results].sort((a, b) =>
                  compareKrId(a.id, b.id),
                );
                return (
                  <div
                    key={obj.id}
                    className="rounded-2xl border border-border-subtle bg-surface/80 p-4"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md border border-accent/40 bg-accent/12 px-2 py-0.5 font-mono text-xs font-bold text-accent">
                          P{obj.priority} · {obj.id}
                        </span>
                        <h4 className="text-sm font-bold text-text">
                          {obj.title}
                        </h4>
                        <span className="font-mono text-[11px] text-muted">
                          ← {obj.parent_vision}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openAddKrModal(obj.id, obj.title)}
                        className="cursor-pointer rounded-lg border border-border-subtle bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-accent hover:border-accent"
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
                            className="rounded-xl border border-border-subtle bg-surface-elevated/65 p-3.5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-bold text-purple">
                                    {kr.id}
                                  </span>
                                  <span className="text-sm font-semibold text-text">
                                    {kr.title}
                                  </span>
                                </div>
                                <div className="mt-1 flex flex-wrap gap-3 font-mono text-[11px] text-muted">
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
                                  className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-2 py-1 text-[11px] text-ok-fg hover:border-ok/60"
                                >
                                  {t.coherence.addHabit}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openEditKrModal(obj.id, obj.title, kr)
                                  }
                                  className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-2 py-1 text-[11px] text-muted hover:border-accent hover:text-text"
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
                                  className="cursor-pointer rounded-lg border border-bad/30 bg-surface px-2 py-1 text-[11px] text-bad-fg hover:bg-bad/15"
                                >
                                  {t.common.delete}
                                </button>
                              </div>
                            </div>

                            {linkedHabits.length > 0 && (
                              <div className="mt-2.5 grid gap-1.5 border-t border-border-subtle pt-2.5">
                                {linkedHabits.map((hab) => (
                                  <div
                                    key={hab.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-bg/60 px-3 py-1.5 text-xs"
                                  >
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="font-mono text-[11px] text-ok-fg">
                                        {hab.id}
                                      </span>
                                      <span className="font-medium text-text">
                                        {hab.name}
                                      </span>
                                      <span className="font-mono text-[11px] text-muted">
                                        {hab.weekly_target_days}
                                        {t.today.targetPerWeek} ·{" "}
                                        {hab.duration_min}m
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => openEditHabitModal(hab)}
                                        className="cursor-pointer text-[11px] text-muted hover:text-accent"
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
                                        className="cursor-pointer text-[11px] text-bad-fg hover:underline"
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
            <h3 className="text-sm font-bold text-text">
              {t.coherence.yamlTitle}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={
                  validateYamlMutation.isPending || yamlText.trim().length < 20
                }
                onClick={() => void handleDryRunYaml()}
                className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-text hover:border-accent disabled:opacity-50"
              >
                {t.coherence.yamlDryRun}
              </button>
              <button
                type="button"
                disabled={
                  saveYamlMutation.isPending || yamlText.trim().length < 20
                }
                onClick={() => void handleSaveYaml()}
                className="cursor-pointer rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-ink hover:brightness-110 disabled:opacity-50"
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
                  ? "border-ok/50 bg-ok/15 text-ok-fg"
                  : "border-bad/60 bg-bad/15 text-bad-fg"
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
            className="w-full rounded-xl border border-border-subtle bg-bg p-3 font-mono text-xs leading-relaxed text-text outline-none focus:border-accent"
          />
        </section>

        <section className="glass-surface rounded-2xl p-5">
          <h3 className="mb-3 text-sm font-bold text-text">
            {t.coherence.revisionsTitle}
          </h3>
          {revisions.length === 0 ? (
            <p className="text-xs text-muted">{t.coherence.noRevisions}</p>
          ) : (
            <ul className="grid max-h-[400px] gap-2 overflow-y-auto pr-1">
              {revisions.map((rev) => (
                <li
                  key={rev.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-elevated/70 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-mono font-bold text-accent">
                      v{rev.version}
                    </div>
                    <div className="font-mono text-[10px] text-muted">
                      {rev.createdAt.slice(0, 16).replace("T", " ")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setYamlText(rev.rawYaml);
                      setYamlStatus(null);
                    }}
                    className="cursor-pointer rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-[11px] font-medium text-text hover:border-accent"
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
          <h3 className="text-sm font-bold text-text">
            {t.coherence.exportImportTitle}
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exportMutation.isPending || !spec}
              onClick={() => void handleExportJson()}
              className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-text hover:border-accent disabled:opacity-50"
            >
              {t.coherence.exportJson}
            </button>
            <button
              type="button"
              disabled={!specData}
              onClick={handleExportYaml}
              className="cursor-pointer rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-text hover:border-accent disabled:opacity-50"
            >
              {t.coherence.exportYaml}
            </button>
          </div>
        </div>

        {importStatus && (
          <div
            className={`mb-4 rounded-xl border px-3 py-2 text-xs ${
              importStatus.kind === "ok"
                ? "border-ok/50 bg-ok/15 text-ok-fg"
                : "border-bad/60 bg-bad/15 text-bad-fg"
            }`}
          >
            {importStatus.text}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {/* JSON replace_all */}
          <div className="rounded-xl border border-border-subtle bg-surface/70 p-4">
            <label className="grid gap-2 text-xs font-semibold text-text">
              {t.coherence.importJsonLabel}
              <input
                type="file"
                accept=".json,application/json"
                onChange={(e) => void handleJsonFileChange(e)}
                className="block w-full cursor-pointer text-xs text-muted file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-border-subtle file:bg-surface-elevated file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-text"
              />
            </label>

            {parsedJsonImport && !parsedJsonImport.ok && (
              <div className="mt-3 rounded-lg border border-bad/50 bg-bad/15 p-2.5 text-xs text-bad-fg">
                {t.coherence.invalidImportFile}: {parsedJsonImport.error}
              </div>
            )}

            {parsedJsonImport?.ok ? (
              <div className="mt-3 grid gap-2 rounded-lg border border-warn/40 bg-warn/10 p-3 text-xs">
                <div className="font-semibold text-warn-fg">
                  {t.coherence.importPreview}:{" "}
                  {parsedJsonImport.summary.kind.toUpperCase()} ·{" "}
                  {parsedJsonImport.summary.cycleId}
                </div>
                <div className="font-mono text-[11px] text-text">
                  {t.coherence.logsLabel}:{" "}
                  {parsedJsonImport.summary.dailyLogsCount} ·{" "}
                  {t.coherence.antiGoalsLabel}:{" "}
                  {parsedJsonImport.summary.antiGoalLogsCount} ·{" "}
                  {t.coherence.reviewsLabel}:{" "}
                  {parsedJsonImport.summary.weeklyReviewsCount} ·{" "}
                  {t.coherence.patchesLabel}:{" "}
                  {parsedJsonImport.summary.systemPatchesCount}
                </div>
                <p className="text-[11px] text-warn-fg">
                  {t.coherence.confirmReplaceAllWarning}
                </p>
                <button
                  type="button"
                  disabled={importMutation.isPending}
                  onClick={() => void handleConfirmJsonImport()}
                  className="cursor-pointer rounded-lg bg-warn px-3 py-1.5 text-xs font-semibold text-accent-ink hover:brightness-110 disabled:opacity-50"
                >
                  {t.coherence.confirmReplaceAll}
                </button>
              </div>
            ) : null}
          </div>

          {/* YAML spec_yaml_only */}
          <div className="rounded-xl border border-border-subtle bg-surface/70 p-4">
            <label className="grid gap-2 text-xs font-semibold text-text">
              {t.coherence.importYamlLabel}
              <input
                type="file"
                accept=".yaml,.yml,text/yaml"
                onChange={(e) => void handleYamlFileChange(e)}
                className="block w-full cursor-pointer text-xs text-muted file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-border-subtle file:bg-surface-elevated file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-text"
              />
            </label>
            <textarea
              aria-label={t.coherence.importYamlLabel}
              value={yamlImportText}
              onChange={(e) => setYamlImportText(e.target.value)}
              rows={4}
              placeholder="schema_version: '2.0'..."
              className="mt-2.5 w-full rounded-lg border border-border-subtle bg-bg p-2 font-mono text-[11px] text-text outline-none focus:border-accent"
            />
            <button
              type="button"
              disabled={
                importMutation.isPending || yamlImportText.trim().length < 20
              }
              onClick={() => void handleConfirmYamlImport()}
              className="mt-2 cursor-pointer rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink hover:brightness-110 disabled:opacity-50"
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

      {primaryInvariantModalOpen && spec && (
        <PrimaryInvariantModal
          open={true}
          initialInvariant={spec.system_state.primary_invariant}
          habits={spec.atomic_habits}
          isSaving={saveJsonMutation.isPending}
          errorMessage={crudError}
          onClose={() => {
            setCrudError(null);
            setPrimaryInvariantModalOpen(false);
          }}
          onSave={(next) => void handleSavePrimaryInvariant(next)}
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
