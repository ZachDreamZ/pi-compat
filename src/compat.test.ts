import { describe, expect, it } from "vitest";
import {
  analyzeSource,
  buildCompatMatrix,
  detectAPIs,
  findDeprecations,
  findMinVersion,
  suggestMigrations,
} from "./analyzer.js";
import {
  API_CATALOG,
  compareVersions,
  isAPIAvailable,
  isAPIDeprecated,
  PI_VERSIONS,
} from "./catalog.js";

// ── Test source fixtures ──

const MODERN_SOURCE = `
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

export default function register(pi: ExtensionAPI): void {
  pi.registerTool({
    name: "my_tool",
    label: "My Tool",
    description: "Does something useful",
    parameters: Type.Object({
      input: Type.String({ description: "Input value" }),
      verbose: Type.Optional(Type.Boolean({ description: "Verbose output" })),
    }),
    async execute(_toolCallId, params, _signal, onUpdate, ctx) {
      onUpdate({ progress: 0.5 });
      const result = ctx.workspace ? "has workspace" : "no workspace";
      return {
        content: [{ type: "text", text: "Done: " + result }],
        details: { success: true },
      };
    },
  });
}
`;

const LEGACY_SOURCE = `
import { registerTool } from "@mariozechner/pi-coding-agent";

function myTool() {
  registerTool({
    name: "old_tool",
    execute() {
      return "simple string result";
    }
  });
}
`;

const DEPRECATED_ENUM_SOURCE = `
import { Type } from "typebox";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function register(pi: ExtensionAPI): void {
  pi.registerTool({
    name: "enum_tool",
    parameters: Type.Object({
      mode: Type.Enum(["fast", "slow"]),
    }),
    async execute() {
      return { content: [{ type: "text", text: "ok" }] };
    },
  });
}
`;

const EMPTY_SOURCE = `// empty file`;

const MULTI_DEP_SOURCE = `
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

export default function register(pi: ExtensionAPI): void {
  pi.registerTool({
    name: "multi",
    parameters: Type.Object({
      a: Type.String(),
      b: Type.Number(),
      c: Type.Array(Type.String()),
      d: Type.Optional(Type.Boolean()),
    }),
    async execute(_id, _params, _signal, _onUpdate, ctx) {
      if (ctx.hasUI) {
        ctx.env;
      }
      return {
        content: [{ type: "text", text: "done" }],
        details: { count: 4 },
      };
    },
  });
}
`;

// ── Catalog Tests ──

describe("catalog", () => {
  it("should have entries for all known pi versions", () => {
    expect(PI_VERSIONS).toContain("1.0.0");
    expect(PI_VERSIONS).toContain("1.4.0");
    expect(PI_VERSIONS.length).toBeGreaterThanOrEqual(4);
  });

  it("should have at least 20 API entries", () => {
    expect(API_CATALOG.length).toBeGreaterThanOrEqual(20);
  });

  it("compareVersions should correctly order semver strings", () => {
    expect(compareVersions("1.0.0", "1.0.0")).toBe(0);
    expect(compareVersions("1.0.0", "1.1.0")).toBe(-1);
    expect(compareVersions("1.4.0", "1.2.0")).toBe(1);
    expect(compareVersions("2.0.0", "1.9.9")).toBe(1);
  });

  it("isAPIAvailable should check added/removed versions", () => {
    const entry = API_CATALOG.find((e) => e.name === "registerTool")!;
    expect(isAPIAvailable(entry, "1.0.0")).toBe(true);
    expect(isAPIAvailable(entry, "1.4.0")).toBe(true);
    expect(isAPIAvailable(entry, "0.9.0")).toBe(false);

    const legacyImport = API_CATALOG.find((e) => e.name === "@mariozechner/pi-coding-agent")!;
    expect(isAPIAvailable(legacyImport, "0.9.0")).toBe(true);
    expect(isAPIAvailable(legacyImport, "1.0.0")).toBe(true); // deprecated but still available
    expect(isAPIAvailable(legacyImport, "1.2.0")).toBe(false); // removed
  });

  it("isAPIDeprecated should detect deprecated APIs", () => {
    const enumEntry = API_CATALOG.find((e) => e.name === "Type.Enum")!;
    expect(isAPIDeprecated(enumEntry, "1.0.0")).toBe(false);
    expect(isAPIDeprecated(enumEntry, "1.2.0")).toBe(false);
    expect(isAPIDeprecated(enumEntry, "1.3.0")).toBe(true);
    expect(isAPIDeprecated(enumEntry, "1.4.0")).toBe(true);

    const registerTool = API_CATALOG.find((e) => e.name === "registerTool")!;
    expect(isAPIDeprecated(registerTool, "1.4.0")).toBe(false);
  });
});

// ── Analyzer: Detection Tests ──

describe("detectAPIs", () => {
  it("should detect core APIs in modern source", () => {
    const detected = detectAPIs(MODERN_SOURCE);
    const names = detected.map((d) => d.entry.name);

    expect(names).toContain("registerTool");
    expect(names).toContain("Type.Object");
    expect(names).toContain("Type.String");
    expect(names).toContain("Type.Optional");
    expect(names).toContain("Type.Boolean");
    expect(names).toContain("content_text_return");
    expect(names).toContain("ctx.workspace");
    expect(names).toContain("onUpdate");
  });

  it("should detect deprecated legacy import", () => {
    const detected = detectAPIs(LEGACY_SOURCE);
    const names = detected.map((d) => d.entry.name);

    expect(names).toContain("@mariozechner/pi-coding-agent");
    expect(names).toContain("registerTool");
    expect(names).toContain("string_return");
  });

  it("should detect Type.Enum usage", () => {
    const detected = detectAPIs(DEPRECATED_ENUM_SOURCE);
    const names = detected.map((d) => d.entry.name);

    expect(names).toContain("Type.Enum");
  });

  it("should return empty array for empty source", () => {
    const detected = detectAPIs(EMPTY_SOURCE);
    expect(detected).toHaveLength(0);
  });

  it("should detect multiple schema types", () => {
    const detected = detectAPIs(MULTI_DEP_SOURCE);
    const names = detected.map((d) => d.entry.name);

    expect(names).toContain("Type.String");
    expect(names).toContain("Type.Number");
    expect(names).toContain("Type.Array");
    expect(names).toContain("Type.Optional");
    expect(names).toContain("Type.Boolean");
    expect(names).toContain("ctx.hasUI");
    expect(names).toContain("ctx.env");
    expect(names).toContain("details_field");
  });
});

// ── Analyzer: Compatibility Matrix Tests ──

describe("buildCompatMatrix", () => {
  it("should show modern source compatible with v1.1.0+ but not v1.0.0", () => {
    const detected = detectAPIs(MODERN_SOURCE);
    const matrix = buildCompatMatrix(detected);

    // ctx.workspace and details_field require v1.1.0+
    const v10 = matrix.find((v) => v.version === "1.0.0")!;
    expect(v10.supported).toBe(false);
    expect(v10.issues.length).toBeGreaterThan(0);

    // v1.1.0+ should all be supported
    for (const v of matrix.filter((v) => v.version !== "1.0.0")) {
      expect(v.supported).toBe(true);
      expect(v.issues).toHaveLength(0);
    }
  });

  it("should flag legacy source as incompatible with v1.2.0+", () => {
    const detected = detectAPIs(LEGACY_SOURCE);
    const matrix = buildCompatMatrix(detected);

    // @mariozechner/pi-coding-agent removed in 1.2.0
    const v12 = matrix.find((v) => v.version === "1.2.0")!;
    expect(v12.supported).toBe(false);
    expect(v12.issues.some((i) => i.includes("@mariozechner/pi-coding-agent"))).toBe(true);

    // Should be supported in 1.0.0
    const v10 = matrix.find((v) => v.version === "1.0.0")!;
    expect(v10.supported).toBe(true);
  });

  it("should handle empty source", () => {
    const detected = detectAPIs(EMPTY_SOURCE);
    const matrix = buildCompatMatrix(detected);

    for (const v of matrix) {
      expect(v.supported).toBe(true);
    }
  });
});

// ── Analyzer: Deprecation Tests ──

describe("findDeprecations", () => {
  it("should find deprecated Type.Enum usage", () => {
    const detected = detectAPIs(DEPRECATED_ENUM_SOURCE);
    const warnings = findDeprecations(detected, "1.4.0");

    expect(warnings.length).toBeGreaterThanOrEqual(1);
    const enumWarning = warnings.find((w) => w.api === "Type.Enum");
    expect(enumWarning).toBeDefined();
    expect(enumWarning?.deprecatedIn).toBe("1.3.0");
    expect(enumWarning?.replacement).toBe("Type.Union with Type.Literal");
  });

  it("should find deprecated legacy import", () => {
    const detected = detectAPIs(LEGACY_SOURCE);
    const warnings = findDeprecations(detected, "1.0.0");

    const importWarning = warnings.find((w) => w.api === "@mariozechner/pi-coding-agent");
    expect(importWarning).toBeDefined();
    expect(importWarning?.replacement).toBe("@earendil-works/pi-coding-agent");
  });

  it("should return empty for clean modern source", () => {
    const detected = detectAPIs(MODERN_SOURCE);
    const warnings = findDeprecations(detected, "1.4.0");

    expect(warnings).toHaveLength(0);
  });
});

// ── Analyzer: Migration Suggestions ──

describe("suggestMigrations", () => {
  it("should suggest migration for legacy import", () => {
    const detected = detectAPIs(LEGACY_SOURCE);
    const migrations = suggestMigrations(detected);

    const importMigration = migrations.find((m) => m.from === "@mariozechner/pi-coding-agent");
    expect(importMigration).toBeDefined();
    expect(importMigration?.to).toBe("@earendil-works/pi-coding-agent");
  });

  it("should suggest migration for Type.Enum", () => {
    const detected = detectAPIs(DEPRECATED_ENUM_SOURCE);
    const migrations = suggestMigrations(detected);

    const enumMigration = migrations.find((m) => m.from === "Type.Enum");
    expect(enumMigration).toBeDefined();
    expect(enumMigration?.to).toBe("Type.Union with Type.Literal");
  });

  it("should return empty for clean source", () => {
    const detected = detectAPIs(MODERN_SOURCE);
    const migrations = suggestMigrations(detected);

    expect(migrations).toHaveLength(0);
  });
});

// ── Analyzer: Min Version ──

describe("findMinVersion", () => {
  it("should return null for empty source", () => {
    expect(findMinVersion([])).toBeNull();
  });

  it("should return 1.0.0 for basic APIs", () => {
    const detected = detectAPIs(MODERN_SOURCE);
    const min = findMinVersion(detected);

    // ctx.workspace was added in 1.1.0, details_field in 1.1.0
    expect(min).toBe("1.1.0");
  });

  it("should return 1.0.0 for legacy source", () => {
    const detected = detectAPIs(LEGACY_SOURCE);
    const min = findMinVersion(detected);

    expect(min).toBe("1.0.0");
  });
});

// ── Analyzer: Full Analysis ──

describe("analyzeSource", () => {
  it("should return complete analysis for modern source", () => {
    const result = analyzeSource(MODERN_SOURCE);

    expect(result.detected.length).toBeGreaterThan(0);
    expect(result.matrix).toHaveLength(PI_VERSIONS.length);
    expect(result.minVersion).toBe("1.1.0");
    expect(result.deprecations).toHaveLength(0);
    expect(result.migrations).toHaveLength(0);
  });

  it("should return complete analysis for legacy source", () => {
    const result = analyzeSource(LEGACY_SOURCE, "1.4.0");

    expect(result.detected.length).toBeGreaterThan(0);
    expect(result.deprecations.length).toBeGreaterThanOrEqual(1);
    expect(result.migrations.length).toBeGreaterThanOrEqual(1);
    expect(result.minVersion).toBe("1.0.0");
  });

  it("should handle empty source gracefully", () => {
    const result = analyzeSource(EMPTY_SOURCE);

    expect(result.detected).toHaveLength(0);
    expect(result.matrix).toHaveLength(PI_VERSIONS.length);
    expect(result.minVersion).toBeNull();
    expect(result.deprecations).toHaveLength(0);
    expect(result.migrations).toHaveLength(0);
  });
});
