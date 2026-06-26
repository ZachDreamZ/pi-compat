/**
 * Source Analyzer
 *
 * Scans TypeScript source code to detect pi.dev API usage patterns.
 * Uses regex-based static analysis — no AST parsing needed for the
 * patterns we care about.
 */

import {
  API_CATALOG,
  type APIEntry,
  compareVersions,
  isAPIAvailable,
  isAPIDeprecated,
  PI_VERSIONS,
} from "./catalog.js";

export interface DetectedAPI {
  /** The API entry from the catalog */
  entry: APIEntry;
  /** Line number where detected (1-indexed) */
  line: number;
  /** The matched text */
  match: string;
}

export interface CompatResult {
  /** All detected APIs */
  detected: DetectedAPI[];
  /** Version compatibility matrix */
  matrix: VersionCompat[];
  /** Deprecated API usages */
  deprecations: DeprecationWarning[];
  /** Migration suggestions */
  migrations: MigrationSuggestion[];
  /** Minimum pi version required */
  minVersion: string | null;
}

export interface VersionCompat {
  version: string;
  supported: boolean;
  issues: string[];
}

export interface DeprecationWarning {
  api: string;
  deprecatedIn: string;
  replacement: string | null;
  line: number;
  match: string;
}

export interface MigrationSuggestion {
  from: string;
  to: string;
  reason: string;
  line: number;
  match: string;
}

/**
 * Detection patterns — maps regex patterns to catalog API names.
 * Each pattern is designed to catch the common usage forms.
 */
interface DetectionPattern {
  /** Regex to match in source */
  regex: RegExp;
  /** Maps to catalog API name(s) */
  apiNames: string[];
  /** Category hint */
  category: string;
}

const DETECTION_PATTERNS: DetectionPattern[] = [
  // ── Import patterns ──
  {
    regex: /from\s+["']@earendil-works\/pi-coding-agent["']/g,
    apiNames: ["@earendil-works/pi-coding-agent", "ExtensionAPI"],
    category: "import",
  },
  {
    regex: /from\s+["']@mariozechner\/pi-coding-agent["']/g,
    apiNames: ["@mariozechner/pi-coding-agent"],
    category: "import",
  },
  {
    regex: /from\s+["']@earendil-works\/pi-ai["']/g,
    apiNames: ["@earendil-works/pi-ai"],
    category: "import",
  },
  {
    regex: /from\s+["']@earendil-works\/pi-agent-core["']/g,
    apiNames: ["@earendil-works/pi-agent-core"],
    category: "import",
  },
  {
    regex: /from\s+["']@earendil-works\/pi-tui["']/g,
    apiNames: ["@earendil-works/pi-tui"],
    category: "import",
  },
  {
    regex: /from\s+["']typebox["']/g,
    apiNames: ["typebox"],
    category: "import",
  },
  {
    regex: /import\s+type\s*\{[^}]*ExtensionAPI[^}]*\}\s*from/g,
    apiNames: ["ExtensionAPI"],
    category: "import",
  },

  // ── Tool registration ──
  {
    regex: /registerTool\s*\(/g,
    apiNames: ["registerTool"],
    category: "tool",
  },
  {
    regex: /registerCommand\s*\(/g,
    apiNames: ["registerCommand"],
    category: "tool",
  },

  // ── TypeBox patterns ──
  {
    regex: /Type\.Object\s*\(/g,
    apiNames: ["Type.Object"],
    category: "schema",
  },
  {
    regex: /Type\.String\s*\(/g,
    apiNames: ["Type.String"],
    category: "schema",
  },
  {
    regex: /Type\.Boolean\s*\(/g,
    apiNames: ["Type.Boolean"],
    category: "schema",
  },
  {
    regex: /Type\.Number\s*\(/g,
    apiNames: ["Type.Number"],
    category: "schema",
  },
  {
    regex: /Type\.Array\s*\(/g,
    apiNames: ["Type.Array"],
    category: "schema",
  },
  {
    regex: /Type\.Optional\s*\(/g,
    apiNames: ["Type.Optional"],
    category: "schema",
  },
  {
    regex: /Type\.Union\s*\(/g,
    apiNames: ["Type.Union"],
    category: "schema",
  },
  {
    regex: /Type\.Enum\s*\(/g,
    apiNames: ["Type.Enum"],
    category: "schema",
  },

  // ── Return type patterns ──
  {
    regex: /type:\s*["']text["']/g,
    apiNames: ["content_text_return"],
    category: "return",
  },
  {
    regex: /\bdetails\s*:/g,
    apiNames: ["details_field"],
    category: "return",
  },

  // ── UI / Context patterns ──
  {
    regex: /ctx\.hasUI/g,
    apiNames: ["ctx.hasUI"],
    category: "ui",
  },
  {
    regex: /ctx\.workspace/g,
    apiNames: ["ctx.workspace"],
    category: "ui",
  },
  {
    regex: /ctx\.env/g,
    apiNames: ["ctx.env"],
    category: "ui",
  },
  {
    regex: /onUpdate\s*[,)]/g,
    apiNames: ["onUpdate"],
    category: "ui",
  },

  // ── Legacy string return (deprecated) ──
  {
    regex: /return\s+["'`]/g,
    apiNames: ["string_return"],
    category: "return",
  },
];

/**
 * Get the line number for a match index in source text.
 */
function getLineNumber(source: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) {
    if (source[i] === "\n") line++;
  }
  return line;
}

/**
 * Scan source code and detect all pi.dev API usages.
 */
export function detectAPIs(source: string): DetectedAPI[] {
  const detected: DetectedAPI[] = [];
  const seen = new Map<string, number>(); // apiName -> first line

  for (const pattern of DETECTION_PATTERNS) {
    // Reset regex lastIndex for global patterns
    pattern.regex.lastIndex = 0;
    let match: RegExpExecArray | null;

    // Use separate assignment pattern (Biome-safe)
    match = pattern.regex.exec(source);
    while (match !== null) {
      const line = getLineNumber(source, match.index);
      for (const apiName of pattern.apiNames) {
        const entry = API_CATALOG.find((e) => e.name === apiName);
        if (!entry) continue;

        // Deduplicate: only record first occurrence per API
        if (!seen.has(apiName)) {
          seen.set(apiName, line);
          detected.push({ entry, line, match: match[0].trim() });
        }
      }
      match = pattern.regex.exec(source);
    }
  }

  return detected;
}

/**
 * Build the version compatibility matrix for detected APIs.
 */
export function buildCompatMatrix(detected: DetectedAPI[]): VersionCompat[] {
  const matrix: VersionCompat[] = [];

  for (const version of PI_VERSIONS) {
    const issues: string[] = [];

    for (const d of detected) {
      // Check if API is available in this version
      if (!isAPIAvailable(d.entry, version)) {
        if (compareVersions(version, d.entry.addedIn) < 0) {
          issues.push(
            `${d.entry.name} not available until v${d.entry.addedIn} (found at line ${d.line})`,
          );
        } else if (d.entry.removedIn && compareVersions(version, d.entry.removedIn) >= 0) {
          issues.push(`${d.entry.name} removed in v${d.entry.removedIn} (found at line ${d.line})`);
        }
      }
    }

    matrix.push({
      version,
      supported: issues.length === 0,
      issues,
    });
  }

  return matrix;
}

/**
 * Find deprecated API usages.
 */
export function findDeprecations(
  detected: DetectedAPI[],
  targetVersion?: string,
): DeprecationWarning[] {
  const warnings: DeprecationWarning[] = [];
  const version = targetVersion ?? PI_VERSIONS[PI_VERSIONS.length - 1];

  for (const d of detected) {
    if (isAPIDeprecated(d.entry, version)) {
      warnings.push({
        api: d.entry.name,
        deprecatedIn: d.entry.deprecatedIn ?? "unknown",
        replacement: d.entry.replacement,
        line: d.line,
        match: d.match,
      });
    }
  }

  return warnings;
}

/**
 * Generate migration suggestions for deprecated or removed APIs.
 */
export function suggestMigrations(detected: DetectedAPI[]): MigrationSuggestion[] {
  const suggestions: MigrationSuggestion[] = [];

  for (const d of detected) {
    if (d.entry.deprecatedIn && d.entry.replacement) {
      suggestions.push({
        from: d.entry.name,
        to: d.entry.replacement,
        reason: `${d.entry.name} was deprecated in v${d.entry.deprecatedIn}. Use ${d.entry.replacement} instead.`,
        line: d.line,
        match: d.match,
      });
    }
    if (d.entry.removedIn && d.entry.replacement) {
      suggestions.push({
        from: d.entry.name,
        to: d.entry.replacement,
        reason: `${d.entry.name} was removed in v${d.entry.removedIn}. Use ${d.entry.replacement} instead.`,
        line: d.line,
        match: d.match,
      });
    }
  }

  return suggestions;
}

/**
 * Determine the minimum pi version required by the detected APIs.
 */
export function findMinVersion(detected: DetectedAPI[]): string | null {
  if (detected.length === 0) return null;

  let maxVersion = "0.0.0";
  for (const d of detected) {
    if (compareVersions(d.entry.addedIn, maxVersion) > 0) {
      maxVersion = d.entry.addedIn;
    }
  }

  return maxVersion;
}

/**
 * Run full compatibility analysis on source code.
 */
export function analyzeSource(source: string, targetVersion?: string): CompatResult {
  const detected = detectAPIs(source);
  const matrix = buildCompatMatrix(detected);
  const deprecations = findDeprecations(detected, targetVersion);
  const migrations = suggestMigrations(detected);
  const minVersion = findMinVersion(detected);

  return { detected, matrix, deprecations, migrations, minVersion };
}
