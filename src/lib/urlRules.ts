import { storageKeys } from "./chrome";

export type UrlRuleMatchType = "contains" | "regex";

export type UrlRule = {
  pattern: string;
  matchType: UrlRuleMatchType;
  timeoutMinutes: number | null;
};

export type UrlRuleMatcher = {
  isExcluded(url: string | undefined): boolean;
  getTimeoutMs(url: string | undefined): number | undefined;
};

export type UrlRulesStorage = {
  get(keys: string[]): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string[]): Promise<void>;
};

type LegacyTimeoutOverride = {
  pattern: string;
  minutes: number;
};

export function isValidRegex(pattern: string): boolean {
  try {
    new RegExp(pattern, "i");
    return true;
  } catch {
    return false;
  }
}

const MAX_REGEX_DETECTION_LENGTH = 500;

const REGEX_SIGNALS = [/^\^/, /\$$/, /\.[*+]/, /\\[.dDwWsS/]/, /\[[^\]]+\]/];

/**
 * Only strong signals count: a bare `.` or `?` is common in plain URLs.
 */
export function looksLikeRegex(pattern: string): boolean {
  if (pattern.length > MAX_REGEX_DETECTION_LENGTH) return false;
  return (
    (REGEX_SIGNALS.some((signal) => signal.test(pattern)) ||
      hasGroupAlternation(pattern)) &&
    isValidRegex(pattern)
  );
}

function hasGroupAlternation(pattern: string): boolean {
  const pipeIndex = pattern.indexOf("|", pattern.indexOf("(") + 1);
  return (
    pattern.includes("(") &&
    pipeIndex !== -1 &&
    pattern.lastIndexOf(")") > pipeIndex
  );
}

export function isSameUrlRule(a: UrlRule, b: UrlRule): boolean {
  return a.pattern === b.pattern && a.matchType === b.matchType;
}

function getUrlTest(rule: UrlRule): ((url: string) => boolean) | undefined {
  if (rule.matchType === "regex") {
    if (!isValidRegex(rule.pattern)) return undefined;
    const regex = new RegExp(rule.pattern, "i");
    return (url) => regex.test(url);
  }
  const pattern = rule.pattern.toLowerCase();
  return (url) => url.toLowerCase().includes(pattern);
}

export function createUrlRuleMatcher(rules: UrlRule[]): UrlRuleMatcher {
  const compiledRules = rules.flatMap((rule) => {
    const test = getUrlTest(rule);
    return test ? [{ rule, test }] : [];
  });

  const getMatchingRules = (url: string | undefined) =>
    url
      ? compiledRules.filter(({ test }) => test(url)).map(({ rule }) => rule)
      : [];

  return {
    isExcluded(url) {
      return getMatchingRules(url).some((rule) => rule.timeoutMinutes === null);
    },
    getTimeoutMs(url) {
      const matchingMinutes = getMatchingRules(url).flatMap((rule) =>
        rule.timeoutMinutes === null ? [] : [rule.timeoutMinutes],
      );
      if (matchingMinutes.length === 0) return undefined;
      return Math.min(...matchingMinutes) * 60 * 1000;
    },
  };
}

/**
 * Converts the pre-regex `excludedPatterns` and `timeoutOverrides` keys into
 * `urlRules`. Safe to run on every startup; remove once all users have
 * upgraded.
 */
export async function migrateUrlRules(storage: UrlRulesStorage) {
  const result = await storage.get([
    storageKeys.urlRules,
    storageKeys.legacyExcludedPatterns,
    storageKeys.legacyTimeoutOverrides,
  ]);
  if (result[storageKeys.urlRules] !== undefined) return;

  const excludedPatterns = (result[storageKeys.legacyExcludedPatterns] ??
    []) as string[];
  const timeoutOverrides = (result[storageKeys.legacyTimeoutOverrides] ??
    []) as LegacyTimeoutOverride[];
  const rules: UrlRule[] = [
    ...excludedPatterns.map((pattern) => ({
      pattern,
      matchType: "contains" as const,
      timeoutMinutes: null,
    })),
    ...timeoutOverrides
      .filter((override) => !excludedPatterns.includes(override.pattern))
      .map((override) => ({
        pattern: override.pattern,
        matchType: "contains" as const,
        timeoutMinutes: override.minutes,
      })),
  ];

  await storage.set({ [storageKeys.urlRules]: rules });
  await storage.remove([
    storageKeys.legacyExcludedPatterns,
    storageKeys.legacyTimeoutOverrides,
  ]);
}
