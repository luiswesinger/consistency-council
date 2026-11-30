import type { Locale } from "@coherence/contracts";
import { LOCALE_TAGS } from "../../lib/i18n.js";
import { useAuthMe } from "../auth/use-auth.js";

export interface DashboardCopy {
  header: {
    eyebrow: string;
    title: string;
    subtitle: string;
    cyclePacing: string;
    exportJson: string;
    exporting: string;
    importFile: string;
    importing: string;
  };
  importDialog: {
    confirmTitle: string;
    confirmReplaceBody: string;
    confirmAction: string;
    cancelAction: string;
    successMessage: string;
    errors: {
      emptyFile: string;
      unsupportedExtension: string;
      invalidJson: string;
      invalidBundle: string;
      invalidYaml: string;
      requestFailed: string;
    };
  };
  exportDialog: {
    successMessage: string;
    errorMessage: string;
  };
  kpi: {
    weeklyRateTitle: string;
    weeklyRateHint: string;
    invariantDefaultTitle: string;
    invariantTargetHint: string;
    invariantUnconfigured: string;
    invariantUnconfiguredHint: string;
    breachesLabel: string;
    openPatchesTitle: string;
    openPatchesClear: string;
    openPatchesPending: string;
  };
  okrs: {
    sectionTitle: string;
    priorityLabel: string;
    pacingLegend: string;
    emptyTitle: string;
    emptyDescription: string;
    loadError: string;
  };
  trends: {
    sectionTitle: string;
    subtitle: string;
    thresholdLabel: string;
    patchesBadge: string;
    invariantLabel: string;
    emptyText: string;
    svgTitle: string;
  };
  reviews: {
    sectionTitle: string;
    weekCol: string;
    dateCol: string;
    patchesCol: string;
    noteCol: string;
    emptyText: string;
  };
  analytics: {
    fabLabel: string;
    modalTitle: string;
    modalSubtitle: string;
    closeLabel: string;
    retryLabel: string;
    loadingLabel: string;
    loadError: string;
    qualityTitle: string;
    qualitySuccessLabel: string;
    qualityFull: string;
    qualityMve: string;
    qualityMissed: string;
    qualityEmpty: string;
    qualitySvgTitle: string;
    objectiveTitle: string;
    objectiveSubtitle: string;
    objectiveEmpty: string;
    curveTitle: string;
    curveSubtitle: string;
    curveThresholdLabel: string;
    curveSinglePoint: string;
    curveEmpty: string;
    curveSvgTitle: string;
    rankingTitle: string;
    rankingEmpty: string;
    loggedUnit: string;
  };
}

export const DASHBOARD_I18N: Record<Locale, DashboardCopy> = {
  de: {
    header: {
      eyebrow: "Vertikale Ausrichtung",
      title: "90-Tage-OKRs & Telemetrie",
      subtitle:
        "Fortschritt gegenüber dem Zyklus-Tempo, Wochen-Trends und Backup-Steuerung.",
      cyclePacing: "Zyklus-Tempo",
      exportJson: "Export JSON",
      exporting: "Exportiere…",
      importFile: "Import JSON/YAML",
      importing: "Importiere…",
    },
    importDialog: {
      confirmTitle: "Vollständigen Backup-Import bestätigen",
      confirmReplaceBody:
        "Dieser JSON-Import ersetzt deine aktuelle Spezifikation, Tages-Logs, Wochen-Reviews und System-Patches vollständig.",
      confirmAction: "Jetzt ersetzen & importieren",
      cancelAction: "Abbrechen",
      successMessage: "Import abgeschlossen",
      errors: {
        emptyFile: "Die ausgewählte Datei ist leer.",
        unsupportedExtension:
          "Nicht unterstütztes Dateiformat. Bitte .json, .yaml oder .yml wählen.",
        invalidJson: "Ungültiges JSON-Format in der Importdatei.",
        invalidBundle:
          "JSON entspricht weder dem ExportBundle-v2- noch dem Legacy-Schema.",
        invalidYaml: "YAML-Spezifikation ist ungültig oder inkohärent.",
        requestFailed: "Import fehlgeschlagen.",
      },
    },
    exportDialog: {
      successMessage: "Backup-Export heruntergeladen.",
      errorMessage: "Export fehlgeschlagen.",
    },
    kpi: {
      weeklyRateTitle: "Wochen-Rate",
      weeklyRateHint: "Ziel: mindestens 70 % Kohärenz",
      invariantDefaultTitle: "Primäre Invariante",
      invariantTargetHint: "Ziel",
      invariantUnconfigured: "Nicht konfiguriert",
      invariantUnconfiguredHint: "Anti-Ziel-Verstöße diese Woche",
      breachesLabel: "Verstöße",
      openPatchesTitle: "Offene Patches",
      openPatchesClear: "Keine offenen System-Korrekturen",
      openPatchesPending: "Offene 70-%-Korrekturen prüfen",
    },
    okrs: {
      sectionTitle: "90-Tage-Objectives & Key Results",
      priorityLabel: "Priorität",
      pacingLegend: "Markierung = verstrichene Zykluszeit",
      emptyTitle: "Noch keine OKR-Spezifikation hinterlegt",
      emptyDescription:
        "Importiere eine YAML/JSON-Spezifikation oder erstelle dein System im Kohärenz-Tab.",
      loadError: "OKR-Fortschritt konnte nicht geladen werden.",
    },
    trends: {
      sectionTitle: "Wochen-Trend vs. 70-%-Schwelle",
      subtitle: "Durchschnittliche Wochen-Adhärenz aus gespeicherten Reviews",
      thresholdLabel: "70-%-Schwelle",
      patchesBadge: "Patches",
      invariantLabel: "Invariante",
      emptyText: "Noch keine abgeschlossenen Wochen-Reviews vorhanden.",
      svgTitle:
        "Balkendiagramm der Wochen-Adhärenz im Vergleich zur 70-Prozent-Schwelle",
    },
    reviews: {
      sectionTitle: "Gespeicherte Wochen-Reviews",
      weekCol: "Woche",
      dateCol: "Eingereicht",
      patchesCol: "Diagnosen",
      noteCol: "Reflexion",
      emptyText: "Keine Wochen-Reviews gespeichert.",
    },
    analytics: {
      fabLabel: "Analytics",
      modalTitle: "System-Analytics",
      modalSubtitle:
        "Ausführungsqualität, Fokusverteilung und 14-Tage-Konsistenz",
      closeLabel: "Schließen",
      retryLabel: "Erneut versuchen",
      loadingLabel: "Lade Analytics…",
      loadError: "Analytics-Übersicht konnte nicht geladen werden.",
      qualityTitle: "Ausführungsqualität",
      qualitySuccessLabel: "Erfüllt",
      qualityFull: "FULL",
      qualityMve: "MVE",
      qualityMissed: "Verpasst",
      qualityEmpty: "Noch keine protokollierten Ausführungen im Zyklus.",
      qualitySvgTitle:
        "Ringdiagramm der Ausführungsqualität nach FULL, MVE und Verpasst",
      objectiveTitle: "Fokus-Verteilung nach Objectives",
      objectiveSubtitle: "Anteil der erledigten Gewohnheiten pro Objective",
      objectiveEmpty: "Keine Objective-Daten vorhanden.",
      curveTitle: "14-Tage-Konsistenzkurve",
      curveSubtitle: "Tägliche Erfüllung relativ zur Wochenziel-Kapazität",
      curveThresholdLabel: "70-%-Linie",
      curveSinglePoint: "Ein Datenpunkt erfasst",
      curveEmpty: "Noch keine 14-Tage-Verlaufsdaten vorhanden.",
      curveSvgTitle: "Liniendiagramm der 14-Tage-Konsistenzkurve",
      rankingTitle: "Gewohnheiten-Ranking",
      rankingEmpty: "Keine Gewohnheiten im aktuellen System.",
      loggedUnit: "gewertet",
    },
  },
  en: {
    header: {
      eyebrow: "Vertical Alignment",
      title: "90-Day OKRs & Telemetry",
      subtitle:
        "Progress relative to cycle pacing, weekly trends, and portable backups.",
      cyclePacing: "Cycle Pace",
      exportJson: "Export JSON",
      exporting: "Exporting…",
      importFile: "Import JSON/YAML",
      importing: "Importing…",
    },
    importDialog: {
      confirmTitle: "Confirm Full Backup Import",
      confirmReplaceBody:
        "This JSON import will replace your current specification, daily logs, weekly reviews, and system patches.",
      confirmAction: "Replace & Import",
      cancelAction: "Cancel",
      successMessage: "Import completed",
      errors: {
        emptyFile: "The selected file is empty.",
        unsupportedExtension:
          "Unsupported file format. Please choose .json, .yaml, or .yml.",
        invalidJson: "Invalid JSON syntax in import file.",
        invalidBundle:
          "JSON does not match ExportBundle v2 or LegacyPrototypeExport schema.",
        invalidYaml: "YAML specification is invalid or incoherent.",
        requestFailed: "Import failed.",
      },
    },
    exportDialog: {
      successMessage: "Backup export downloaded.",
      errorMessage: "Export failed.",
    },
    kpi: {
      weeklyRateTitle: "Weekly Rate",
      weeklyRateHint: "Target: at least 70% coherence",
      invariantDefaultTitle: "Primary Invariant",
      invariantTargetHint: "Target",
      invariantUnconfigured: "Not configured",
      invariantUnconfiguredHint: "Anti-goal breaches this week",
      breachesLabel: "breaches",
      openPatchesTitle: "Open Patches",
      openPatchesClear: "No pending system patches",
      openPatchesPending: "Review open <70% patches",
    },
    okrs: {
      sectionTitle: "90-Day Objectives & Key Results",
      priorityLabel: "Priority",
      pacingLegend: "Tick = elapsed cycle time",
      emptyTitle: "No OKR specification configured yet",
      emptyDescription:
        "Import a YAML/JSON specification or create your system in the Coherence tab.",
      loadError: "Could not load OKR progress.",
    },
    trends: {
      sectionTitle: "Weekly Trend vs. 70% Threshold",
      subtitle: "Mean weekly adherence from submitted reviews",
      thresholdLabel: "70% threshold",
      patchesBadge: "patches",
      invariantLabel: "Invariant",
      emptyText: "No completed weekly reviews yet.",
      svgTitle: "Bar chart of weekly adherence versus the 70 percent threshold",
    },
    reviews: {
      sectionTitle: "Saved Weekly Reviews",
      weekCol: "Week",
      dateCol: "Submitted",
      patchesCol: "Diagnostics",
      noteCol: "Reflection",
      emptyText: "No weekly reviews saved yet.",
    },
    analytics: {
      fabLabel: "Analytics",
      modalTitle: "System Analytics",
      modalSubtitle:
        "Execution quality, objective focus, and 14-day consistency",
      closeLabel: "Close",
      retryLabel: "Retry",
      loadingLabel: "Loading analytics…",
      loadError: "Could not load analytics overview.",
      qualityTitle: "Execution Quality",
      qualitySuccessLabel: "Completed",
      qualityFull: "FULL",
      qualityMve: "MVE",
      qualityMissed: "Missed",
      qualityEmpty: "No logged executions in the current cycle yet.",
      qualitySvgTitle:
        "Donut chart of execution quality split across FULL, MVE, and Missed",
      objectiveTitle: "Objective Focus Allocation",
      objectiveSubtitle: "Share of completed habits per objective",
      objectiveEmpty: "No objective data available.",
      curveTitle: "14-Day Consistency Curve",
      curveSubtitle: "Daily completion relative to weekly target capacity",
      curveThresholdLabel: "70% line",
      curveSinglePoint: "Single data point recorded",
      curveEmpty: "No 14-day history available yet.",
      curveSvgTitle: "Line chart of the 14-day consistency curve",
      rankingTitle: "Habit Ranking",
      rankingEmpty: "No habits in the current system.",
      loggedUnit: "counted",
    },
  },
  es: {
    header: {
      eyebrow: "Alineación Vertical",
      title: "OKRs de 90 Días y Telemetría",
      subtitle:
        "Progreso frente al ritmo del ciclo, tendencias semanales y copias portables.",
      cyclePacing: "Ritmo del ciclo",
      exportJson: "Exportar JSON",
      exporting: "Exportando…",
      importFile: "Importar JSON/YAML",
      importing: "Importando…",
    },
    importDialog: {
      confirmTitle: "Confirmar importación completa",
      confirmReplaceBody:
        "Esta importación JSON reemplazará tu especificación actual, registros diarios, revisiones semanales y parches del sistema.",
      confirmAction: "Reemplazar e importar",
      cancelAction: "Cancelar",
      successMessage: "Importación completada",
      errors: {
        emptyFile: "El archivo seleccionado está vacío.",
        unsupportedExtension:
          "Formato no compatible. Elige .json, .yaml o .yml.",
        invalidJson: "Sintaxis JSON inválida en el archivo.",
        invalidBundle:
          "El JSON no coincide con ExportBundle v2 ni con el esquema Legacy.",
        invalidYaml: "La especificación YAML es inválida o incoherente.",
        requestFailed: "Error al importar.",
      },
    },
    exportDialog: {
      successMessage: "Copia de seguridad descargada.",
      errorMessage: "Error al exportar.",
    },
    kpi: {
      weeklyRateTitle: "Tasa Semanal",
      weeklyRateHint: "Objetivo: al menos 70 % de coherencia",
      invariantDefaultTitle: "Invariante Primaria",
      invariantTargetHint: "Objetivo",
      invariantUnconfigured: "Sin configurar",
      invariantUnconfiguredHint:
        "Incumplimientos de anti-objetivos esta semana",
      breachesLabel: "incumplimientos",
      openPatchesTitle: "Parches Abiertos",
      openPatchesClear: "Sin parches pendientes",
      openPatchesPending: "Revisar parches abiertos (<70 %)",
    },
    okrs: {
      sectionTitle: "Objetivos y Resultados Clave (90 días)",
      priorityLabel: "Prioridad",
      pacingLegend: "Marca = tiempo transcurrido del ciclo",
      emptyTitle: "Aún no hay especificación OKR",
      emptyDescription:
        "Importa una especificación YAML/JSON o crea tu sistema en la pestaña Coherencia.",
      loadError: "No se pudo cargar el progreso de OKRs.",
    },
    trends: {
      sectionTitle: "Tendencia Semanal vs. Umbral del 70 %",
      subtitle: "Adherencia semanal media de las revisiones guardadas",
      thresholdLabel: "Umbral 70 %",
      patchesBadge: "parches",
      invariantLabel: "Invariante",
      emptyText: "Aún no hay revisiones semanales completadas.",
      svgTitle:
        "Gráfico de barras de adherencia semanal frente al umbral del 70 por ciento",
    },
    reviews: {
      sectionTitle: "Revisiones Semanales Guardadas",
      weekCol: "Semana",
      dateCol: "Enviada",
      patchesCol: "Diagnósticos",
      noteCol: "Reflexión",
      emptyText: "No hay revisiones semanales guardadas.",
    },
    analytics: {
      fabLabel: "Analítica",
      modalTitle: "Analítica del Sistema",
      modalSubtitle:
        "Calidad de ejecución, enfoque por objetivos y consistencia de 14 días",
      closeLabel: "Cerrar",
      retryLabel: "Reintentar",
      loadingLabel: "Cargando analítica…",
      loadError: "No se pudo cargar el resumen de analítica.",
      qualityTitle: "Calidad de Ejecución",
      qualitySuccessLabel: "Cumplido",
      qualityFull: "FULL",
      qualityMve: "MVE",
      qualityMissed: "Perdido",
      qualityEmpty: "Aún no hay ejecuciones registradas en el ciclo.",
      qualitySvgTitle: "Gráfico de anillo de calidad entre FULL, MVE y Perdido",
      objectiveTitle: "Distribución por Objetivos",
      objectiveSubtitle: "Proporción de hábitos completados por objetivo",
      objectiveEmpty: "No hay datos por objetivos.",
      curveTitle: "Curva de Consistencia (14 días)",
      curveSubtitle:
        "Cumplimiento diario frente a la capacidad semanal objetivo",
      curveThresholdLabel: "Línea 70 %",
      curveSinglePoint: "Un punto de datos registrado",
      curveEmpty: "Aún no hay historial de 14 días.",
      curveSvgTitle: "Gráfico de líneas de la curva de consistencia de 14 días",
      rankingTitle: "Ranking de Hábitos",
      rankingEmpty: "No hay hábitos en el sistema actual.",
      loggedUnit: "evaluados",
    },
  },
};

export function getDashboardCopy(locale: Locale = "en"): DashboardCopy {
  return DASHBOARD_I18N[locale];
}

export function useDashboardI18n() {
  const { data: user } = useAuthMe();
  const locale: Locale = user?.locale ?? "en";
  return {
    locale,
    tag: LOCALE_TAGS[locale],
    copy: DASHBOARD_I18N[locale],
  };
}
