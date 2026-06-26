/**
 * pi.dev API Catalog
 *
 * Versioned registry of pi.dev APIs — tracks when each API was added,
 * deprecated, or removed. Used by the compatibility analyzer to determine
 * which pi versions an extension supports.
 */

export interface APIEntry {
  /** API name (import symbol, function, or pattern) */
  name: string;
  /** Category for grouping */
  category: "core" | "tool" | "schema" | "ui" | "import" | "return";
  /** pi version when this API was introduced */
  addedIn: string;
  /** pi version when this API was deprecated (null if current) */
  deprecatedIn: string | null;
  /** pi version when this API was removed (null if still available) */
  removedIn: string | null;
  /** Replacement API name, if any */
  replacement: string | null;
  /** Human-readable description */
  description: string;
}

/**
 * Known pi.dev API catalog.
 *
 * Versions tracked: 1.0.0 through 1.4.0
 * Sources: pi.dev docs, @earendil-works/pi-coding-agent changelog
 */
export const API_CATALOG: APIEntry[] = [
  // ── Core Extension APIs ──
  {
    name: "registerTool",
    category: "tool",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Register a tool with the pi runtime",
  },
  {
    name: "registerCommand",
    category: "tool",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Register a slash command with the pi runtime",
  },
  {
    name: "ExtensionAPI",
    category: "import",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Extension API type from @earendil-works/pi-coding-agent",
  },

  // ── Schema / TypeBox ──
  {
    name: "Type.Object",
    category: "schema",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "TypeBox object schema",
  },
  {
    name: "Type.String",
    category: "schema",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "TypeBox string schema",
  },
  {
    name: "Type.Boolean",
    category: "schema",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "TypeBox boolean schema",
  },
  {
    name: "Type.Number",
    category: "schema",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "TypeBox number schema",
  },
  {
    name: "Type.Array",
    category: "schema",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "TypeBox array schema",
  },
  {
    name: "Type.Optional",
    category: "schema",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "TypeBox optional modifier",
  },
  {
    name: "Type.Union",
    category: "schema",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "TypeBox union schema",
  },
  {
    name: "Type.Enum",
    category: "schema",
    addedIn: "1.0.0",
    deprecatedIn: "1.3.0",
    removedIn: null,
    replacement: "Type.Union with Type.Literal",
    description: "TypeBox enum schema — deprecated in favor of Union(Literal(...))",
  },

  // ── Return Type Patterns ──
  {
    name: "content_text_return",
    category: "return",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Standard return format: { content: [{ type: 'text', text: string }] }",
  },
  {
    name: "string_return",
    category: "return",
    addedIn: "1.0.0",
    deprecatedIn: "1.2.0",
    removedIn: "1.4.0",
    replacement: "content_text_return",
    description: "Legacy string return — must use content array format",
  },
  {
    name: "details_field",
    category: "return",
    addedIn: "1.1.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Optional details field in tool return for structured data",
  },

  // ── UI / Context ──
  {
    name: "ctx.hasUI",
    category: "ui",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Check if the extension has a UI surface",
  },
  {
    name: "ctx.workspace",
    category: "ui",
    addedIn: "1.1.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Access workspace root path",
  },
  {
    name: "ctx.env",
    category: "ui",
    addedIn: "1.2.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Access environment variables safely",
  },
  {
    name: "onUpdate",
    category: "ui",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Progress callback for long-running tools",
  },

  // ── Peer Dependencies ──
  {
    name: "@earendil-works/pi-coding-agent",
    category: "import",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Primary pi coding agent package",
  },
  {
    name: "@earendil-works/pi-ai",
    category: "import",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Pi AI provider interface",
  },
  {
    name: "@earendil-works/pi-agent-core",
    category: "import",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Pi agent core runtime",
  },
  {
    name: "@earendil-works/pi-tui",
    category: "import",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "Pi terminal UI components",
  },
  {
    name: "typebox",
    category: "import",
    addedIn: "1.0.0",
    deprecatedIn: null,
    removedIn: null,
    replacement: null,
    description: "TypeBox schema library",
  },

  // ── Deprecated imports ──
  {
    name: "@mariozechner/pi-coding-agent",
    category: "import",
    addedIn: "0.9.0",
    deprecatedIn: "1.0.0",
    removedIn: "1.2.0",
    replacement: "@earendil-works/pi-coding-agent",
    description: "Old package name — must use @earendil-works scope",
  },
];

/** All known pi versions in the catalog */
export const PI_VERSIONS = ["1.0.0", "1.1.0", "1.2.0", "1.3.0", "1.4.0"] as const;

export type PiVersion = (typeof PI_VERSIONS)[number];

/**
 * Compare two semver strings.
 * Returns -1 if a < b, 0 if equal, 1 if a > b.
 */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

/**
 * Check if an API is available in a given pi version.
 */
export function isAPIAvailable(entry: APIEntry, version: string): boolean {
  if (compareVersions(version, entry.addedIn) < 0) return false;
  if (entry.removedIn && compareVersions(version, entry.removedIn) >= 0) return false;
  return true;
}

/**
 * Check if an API is deprecated in a given pi version.
 */
export function isAPIDeprecated(entry: APIEntry, version: string): boolean {
  if (!entry.deprecatedIn) return false;
  return compareVersions(version, entry.deprecatedIn) >= 0;
}
