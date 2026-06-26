/**
 * pi-compat — Version compatibility checker for pi.dev extensions
 *
 * Tools:
 *   compat_check   — Analyze extension source for pi API usage and validate against known version constraints
 *   compat_report  — Generate a detailed compatibility report with migration suggestions
 *   compat_migrate — Auto-suggest migration changes for deprecated APIs
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import {
  analyzeSource,
  type DeprecationWarning,
  type DetectedAPI,
  type MigrationSuggestion,
  type VersionCompat,
} from "./analyzer.js";
import { API_CATALOG, PI_VERSIONS } from "./catalog.js";

export type {
  CompatResult,
  DeprecationWarning,
  DetectedAPI,
  MigrationSuggestion,
  VersionCompat,
} from "./analyzer.js";
// ── Re-export for consumers ──
export {
  analyzeSource,
  buildCompatMatrix,
  detectAPIs,
  findDeprecations,
  suggestMigrations,
} from "./analyzer.js";
export type { APIEntry, PiVersion } from "./catalog.js";
export {
  API_CATALOG,
  compareVersions,
  isAPIAvailable,
  isAPIDeprecated,
  PI_VERSIONS,
} from "./catalog.js";

/**
 * Format a compatibility matrix as a readable table.
 */
function formatMatrix(matrix: VersionCompat[]): string {
  const lines: string[] = ["| Version | Supported | Issues |", "|---------|-----------|--------|"];

  for (const v of matrix) {
    const status = v.supported ? "✅ Yes" : "❌ No";
    const issues = v.issues.length > 0 ? v.issues.join("; ") : "—";
    lines.push(`| ${v.version} | ${status} | ${issues} |`);
  }

  return lines.join("\n");
}

/**
 * Format detected APIs as a readable list.
 */
function formatDetected(detected: DetectedAPI[]): string {
  if (detected.length === 0) return "No pi.dev APIs detected.";

  const lines: string[] = ["Detected pi.dev APIs:", ""];
  for (const d of detected) {
    const dep = d.entry.deprecatedIn ? " ⚠️ DEPRECATED" : "";
    const rem = d.entry.removedIn ? " 🚫 REMOVED" : "";
    lines.push(`  • ${d.entry.name} (${d.entry.category}) — line ${d.line}${dep}${rem}`);
    lines.push(`    ${d.entry.description}`);
  }

  return lines.join("\n");
}

/**
 * Format deprecation warnings.
 */
function formatDeprecations(deprecations: DeprecationWarning[]): string {
  if (deprecations.length === 0) return "No deprecated API usage found.";

  const lines: string[] = ["⚠️ Deprecated API Usage:", ""];
  for (const w of deprecations) {
    lines.push(`  • ${w.api} (line ${w.line})`);
    lines.push(`    Deprecated since v${w.deprecatedIn}`);
    if (w.replacement) {
      lines.push(`    → Replace with: ${w.replacement}`);
    }
  }

  return lines.join("\n");
}

/**
 * Format migration suggestions.
 */
function formatMigrations(migrations: MigrationSuggestion[]): string {
  if (migrations.length === 0) return "No migration needed — all APIs are current.";

  const lines: string[] = ["🔄 Migration Suggestions:", ""];
  for (const m of migrations) {
    lines.push(`  • Line ${m.line}: ${m.from} → ${m.to}`);
    lines.push(`    ${m.reason}`);
  }

  return lines.join("\n");
}

/**
 * Register all pi-compat tools.
 */
export default function register(pi: ExtensionAPI): void {
  // ── compat_check ──
  pi.registerTool({
    name: "compat_check",
    label: "Compatibility Check",
    description:
      "Analyze extension source for pi API usage and validate against known version constraints. Returns compatibility matrix showing which pi versions the extension supports.",
    parameters: Type.Object({
      source: Type.String({
        description: "TypeScript source code to analyze (full file content)",
      }),
      targetVersion: Type.Optional(
        Type.String({
          description:
            "Specific pi version to check against (e.g. '1.2.0'). If omitted, checks all known versions.",
        }),
      ),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, _ctx) {
      const { source, targetVersion } = params as {
        source: string;
        targetVersion?: string;
      };

      const result = analyzeSource(source, targetVersion);

      const sections: string[] = [
        "## Compatibility Check Results",
        "",
        `**Minimum pi version required:** ${result.minVersion ?? "None detected"}`,
        `**APIs detected:** ${result.detected.length}`,
        "",
        formatDetected(result.detected),
        "",
        "### Version Matrix",
        "",
        formatMatrix(result.matrix),
      ];

      if (result.deprecations.length > 0) {
        sections.push("", formatDeprecations(result.deprecations));
      }

      const text = sections.join("\n");

      return {
        content: [{ type: "text" as const, text }],
        details: {
          detected: result.detected.map((d) => ({
            name: d.entry.name,
            category: d.entry.category,
            line: d.line,
            deprecated: !!d.entry.deprecatedIn,
            removed: !!d.entry.removedIn,
          })),
          matrix: result.matrix,
          minVersion: result.minVersion,
          deprecationCount: result.deprecations.length,
        },
      };
    },
  });

  // ── compat_report ──
  pi.registerTool({
    name: "compat_report",
    label: "Compatibility Report",
    description:
      "Generate a detailed compatibility report listing which pi versions the extension supports, deprecated API usage, and migration suggestions. More verbose than compat_check.",
    parameters: Type.Object({
      source: Type.String({
        description: "TypeScript source code to analyze (full file content)",
      }),
      targetVersion: Type.Optional(
        Type.String({
          description: "Target pi version for the report (e.g. '1.3.0'). Defaults to latest.",
        }),
      ),
      includeCatalog: Type.Optional(
        Type.Boolean({
          description: "Include the full API catalog in the report. Default: false.",
        }),
      ),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, _ctx) {
      const { source, targetVersion, includeCatalog } = params as {
        source: string;
        targetVersion?: string;
        includeCatalog?: boolean;
      };

      const result = analyzeSource(source, targetVersion);
      const target = targetVersion ?? PI_VERSIONS[PI_VERSIONS.length - 1];

      const sections: string[] = [
        "# pi-compat Report",
        "",
        `**Target version:** ${target}`,
        `**Minimum version required:** ${result.minVersion ?? "None detected"}`,
        `**Total APIs detected:** ${result.detected.length}`,
        `**Deprecation warnings:** ${result.deprecations.length}`,
        `**Migration suggestions:** ${result.migrations.length}`,
        "",
        "---",
        "",
        "## Detected APIs",
        "",
        formatDetected(result.detected),
        "",
        "## Version Compatibility Matrix",
        "",
        formatMatrix(result.matrix),
        "",
        "## Deprecation Warnings",
        "",
        formatDeprecations(result.deprecations),
        "",
        "## Migration Suggestions",
        "",
        formatMigrations(result.migrations),
      ];

      if (includeCatalog) {
        sections.push("", "## API Catalog Reference", "");
        for (const entry of API_CATALOG) {
          const dep = entry.deprecatedIn ? ` (deprecated v${entry.deprecatedIn})` : "";
          const rem = entry.removedIn ? ` (removed v${entry.removedIn})` : "";
          const rep = entry.replacement ? ` → ${entry.replacement}` : "";
          sections.push(
            `- **${entry.name}** [${entry.category}] — added v${entry.addedIn}${dep}${rem}${rep}`,
          );
          sections.push(`  ${entry.description}`);
        }
      }

      const text = sections.join("\n");

      return {
        content: [{ type: "text" as const, text }],
        details: {
          targetVersion: target,
          minVersion: result.minVersion,
          detectedCount: result.detected.length,
          deprecationCount: result.deprecations.length,
          migrationCount: result.migrations.length,
          supportedVersions: result.matrix.filter((v) => v.supported).map((v) => v.version),
          unsupportedVersions: result.matrix.filter((v) => !v.supported).map((v) => v.version),
          deprecations: result.deprecations,
          migrations: result.migrations,
        },
      };
    },
  });

  // ── compat_migrate ──
  pi.registerTool({
    name: "compat_migrate",
    label: "Migration Suggestions",
    description:
      "Auto-suggest migration changes for deprecated or removed APIs. Returns actionable code changes with file locations and replacements.",
    parameters: Type.Object({
      source: Type.String({
        description: "TypeScript source code to analyze",
      }),
      fromVersion: Type.Optional(
        Type.String({
          description:
            "Current pi version the extension targets (e.g. '1.0.0'). Defaults to detected minimum.",
        }),
      ),
      toVersion: Type.String({
        description: "Target pi version to migrate to (e.g. '1.4.0')",
      }),
    }),
    async execute(_toolCallId, params, _signal, _onUpdate, _ctx) {
      const { source, fromVersion, toVersion } = params as {
        source: string;
        fromVersion?: string;
        toVersion: string;
      };

      const result = analyzeSource(source);
      const from = fromVersion ?? result.minVersion ?? "1.0.0";

      // Filter migrations relevant to the version range
      const relevantMigrations = result.migrations.filter((_m) => {
        // Include if the API was deprecated/removed between fromVersion and toVersion
        return true; // Include all — the analyzer already filtered
      });

      // Also check for APIs that will be removed in the target version
      const removalWarnings: string[] = [];
      for (const d of result.detected) {
        if (d.entry.removedIn && d.entry.removedIn === toVersion) {
          removalWarnings.push(
            `⚠️ ${d.entry.name} (line ${d.line}) will be removed in v${toVersion}. ` +
              (d.entry.replacement
                ? `Migrate to: ${d.entry.replacement}`
                : "No replacement available."),
          );
        }
      }

      const sections: string[] = [
        "# Migration Plan",
        "",
        `**From:** pi v${from}`,
        `**To:** pi v${toVersion}`,
        "",
        "## Changes Required",
      ];

      if (relevantMigrations.length === 0 && removalWarnings.length === 0) {
        sections.push("", "✅ No migration changes required. Your code is compatible.");
      } else {
        if (relevantMigrations.length > 0) {
          sections.push("", "### Deprecated API Migrations", "");
          for (const m of relevantMigrations) {
            sections.push(`**Line ${m.line}:** \`${m.from}\` → \`${m.to}\``);
            sections.push(`  ${m.reason}`);
            sections.push("");
          }
        }

        if (removalWarnings.length > 0) {
          sections.push("", "### Removal Warnings", "");
          for (const w of removalWarnings) {
            sections.push(w);
          }
        }
      }

      const text = sections.join("\n");

      return {
        content: [{ type: "text" as const, text }],
        details: {
          fromVersion: from,
          toVersion,
          migrationCount: relevantMigrations.length,
          removalWarnings: removalWarnings.length,
          migrations: relevantMigrations,
        },
      };
    },
  });
}
