import { describe, expect, it } from "vitest";
import { storageKeys } from "./chrome";
import {
  createUrlRuleMatcher,
  looksLikeRegex,
  migrateUrlRules,
  type UrlRule,
  type UrlRulesStorage,
} from "./urlRules";

const MS_PER_MINUTE = 60 * 1000;

function createStorage(initial: Record<string, unknown>) {
  const data: Record<string, unknown> = { ...initial };
  const storage: UrlRulesStorage = {
    get: async (keys) =>
      Object.fromEntries(
        keys.filter((key) => key in data).map((key) => [key, data[key]]),
      ),
    set: async (items) => {
      Object.assign(data, items);
    },
    remove: async (keys) => {
      for (const key of keys) {
        delete data[key];
      }
    },
  };
  return { data, storage };
}

describe("createUrlRuleMatcher", () => {
  it("matches contains rules case-insensitively", () => {
    const matcher = createUrlRuleMatcher([
      {
        pattern: "Mail.Google.com",
        matchType: "contains",
        timeoutMinutes: null,
      },
    ]);

    expect(matcher.isExcluded("https://mail.google.com/inbox")).toEqual(true);
    expect(matcher.isExcluded("https://docs.google.com")).toEqual(false);
  });

  it("matches regex rules case-insensitively and skips invalid ones", () => {
    const matcher = createUrlRuleMatcher([
      {
        pattern: "^http://localhost:\\d+",
        matchType: "regex",
        timeoutMinutes: 5,
      },
      { pattern: "(", matchType: "regex", timeoutMinutes: null },
    ]);

    expect(matcher.getTimeoutMs("HTTP://LOCALHOST:3000/app")).toEqual(
      5 * MS_PER_MINUTE,
    );
    expect(matcher.getTimeoutMs("https://example.com/?q=localhost:1")).toEqual(
      undefined,
    );
    expect(matcher.isExcluded("http://localhost:3000/(")).toEqual(false);
  });

  it("returns the shortest matching timeout", () => {
    const rules: UrlRule[] = [
      { pattern: "localhost", matchType: "contains", timeoutMinutes: 10 },
      { pattern: "localhost:\\d+", matchType: "regex", timeoutMinutes: 5 },
      { pattern: "example.com", matchType: "contains", timeoutMinutes: 1 },
    ];

    expect(
      createUrlRuleMatcher(rules).getTimeoutMs("http://localhost:3000/"),
    ).toEqual(5 * MS_PER_MINUTE);
  });
});

describe("migrateUrlRules", () => {
  it("converts legacy keys into contains rules and removes them", async () => {
    const { data, storage } = createStorage({
      [storageKeys.legacyExcludedPatterns]: ["mail.google.com", "localhost"],
      [storageKeys.legacyTimeoutOverrides]: [
        { pattern: "localhost", minutes: 5 },
        { pattern: "github.com", minutes: 60 },
      ],
    });

    await migrateUrlRules(storage);

    expect(data).toEqual({
      [storageKeys.urlRules]: [
        {
          pattern: "mail.google.com",
          matchType: "contains",
          timeoutMinutes: null,
        },
        { pattern: "localhost", matchType: "contains", timeoutMinutes: null },
        { pattern: "github.com", matchType: "contains", timeoutMinutes: 60 },
      ],
    });
  });

  it("does nothing once urlRules exists", async () => {
    const urlRules: UrlRule[] = [
      { pattern: "localhost", matchType: "regex", timeoutMinutes: 5 },
    ];
    const { data, storage } = createStorage({
      [storageKeys.urlRules]: urlRules,
      [storageKeys.legacyExcludedPatterns]: ["mail.google.com"],
    });

    await migrateUrlRules(storage);

    expect(data).toEqual({
      [storageKeys.urlRules]: urlRules,
      [storageKeys.legacyExcludedPatterns]: ["mail.google.com"],
    });
  });
});

describe("looksLikeRegex", () => {
  it.each([
    "^https://github.com",
    "localhost:3000$",
    "github.com/.*/pull",
    "localhost:\\d+",
    "example\\.com",
    "item-[0-9]",
    "(mail|docs).google.com",
    "(app(-staging)?|admin).example.com",
  ])("detects %s", (pattern) => {
    expect(looksLikeRegex(pattern)).toEqual(true);
  });

  it.each([
    "example.com",
    "https://example.com/page?id=1",
    "http://localhost:",
    "^(",
  ])("ignores %s", (pattern) => {
    expect(looksLikeRegex(pattern)).toEqual(false);
  });
});
