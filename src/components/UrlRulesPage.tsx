import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { storageKeys } from "@/lib/chrome";
import {
  isSameUrlRule,
  isValidRegex,
  looksLikeRegex,
  type UrlRule,
  type UrlRuleMatchType,
} from "@/lib/urlRules";
import { cn } from "@/lib/utils";

const DEFAULT_RULE_TIMEOUT_MINUTES = 30;

function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

function getUrlRuleKey(rule: UrlRule): string {
  return `${rule.matchType}:${rule.pattern}`;
}

function sortUrlRules(rules: UrlRule[]): UrlRule[] {
  return [...rules].sort((a, b) => a.pattern.localeCompare(b.pattern));
}

function parseTimeoutMinutes(hours: string, minutes: string): number | null {
  if (hours.trim() === "" || minutes.trim() === "") return null;
  const parsedHours = Number(hours);
  const parsedMinutes = Number(minutes);
  if (!Number.isInteger(parsedHours) || !Number.isInteger(parsedMinutes)) {
    return null;
  }
  if (parsedHours < 0 || parsedMinutes < 0 || parsedMinutes > 59) return null;
  const totalMinutes = parsedHours * 60 + parsedMinutes;
  return Number.isSafeInteger(totalMinutes) && totalMinutes >= 1
    ? totalMinutes
    : null;
}

type UrlRuleEditorProps = {
  rule?: UrlRule;
  onSave: (rule: UrlRule) => void;
  onCancel: () => void;
  onDelete?: () => void;
};

function UrlRuleEditor({
  rule,
  onSave,
  onCancel,
  onDelete,
}: UrlRuleEditorProps) {
  const initialMinutes = rule?.timeoutMinutes ?? DEFAULT_RULE_TIMEOUT_MINUTES;
  const [pattern, setPattern] = useState(rule?.pattern ?? "");
  const [chosenMatchType, setChosenMatchType] =
    useState<UrlRuleMatchType | null>(rule?.matchType ?? null);
  const [neverClose, setNeverClose] = useState(
    rule !== undefined && rule.timeoutMinutes === null,
  );
  const [hours, setHours] = useState(String(Math.floor(initialMinutes / 60)));
  const [minutes, setMinutes] = useState(String(initialMinutes % 60));

  const trimmedPattern = pattern.trim();
  const matchType =
    chosenMatchType ?? (looksLikeRegex(trimmedPattern) ? "regex" : "contains");
  const timeoutMinutes = parseTimeoutMinutes(hours, minutes);
  const isInvalidRegex =
    matchType === "regex" &&
    trimmedPattern !== "" &&
    !isValidRegex(trimmedPattern);
  const isValid =
    trimmedPattern !== "" &&
    !isInvalidRegex &&
    (neverClose || timeoutMinutes !== null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;
    onSave({
      pattern: trimmedPattern,
      matchType,
      timeoutMinutes: neverClose ? null : timeoutMinutes,
    });
  };

  return (
    <form
      className="space-y-3 p-3 border rounded-md"
      onSubmit={handleSubmit}
      noValidate
    >
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          type="button"
          variant={matchType === "contains" ? "default" : "outline"}
          onClick={() => setChosenMatchType("contains")}
        >
          Contains
        </Button>
        <Button
          size="sm"
          type="button"
          variant={matchType === "regex" ? "default" : "outline"}
          onClick={() => setChosenMatchType("regex")}
        >
          Regex
        </Button>
        <Input
          placeholder={
            matchType === "regex"
              ? "e.g. ^http://localhost:\\d+"
              : "e.g. http://localhost:"
          }
          value={pattern}
          onChange={(e) => setPattern(e.target.value)}
          aria-invalid={isInvalidRegex}
          className="flex-1 font-mono"
        />
      </div>
      {isInvalidRegex && (
        <p className="text-sm text-destructive">Invalid regex</p>
      )}

      <div className="flex items-center gap-2">
        <Button
          size="sm"
          type="button"
          variant={neverClose ? "default" : "outline"}
          onClick={() => setNeverClose(true)}
        >
          Never close
        </Button>
        <Button
          size="sm"
          type="button"
          variant={neverClose ? "outline" : "default"}
          onClick={() => setNeverClose(false)}
        >
          Close after
        </Button>
        {!neverClose && (
          <>
            <Input
              type="number"
              min={0}
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="w-16 text-center"
            />
            <span className="text-sm text-muted-foreground">hrs</span>
            <Input
              type="number"
              step={5}
              min={0}
              max={59}
              value={minutes}
              onChange={(e) => setMinutes(e.target.value)}
              className="w-16 text-center"
            />
            <span className="text-sm text-muted-foreground">min</span>
          </>
        )}
      </div>

      <div className="flex justify-between">
        <div>
          {onDelete && (
            <Button
              size="sm"
              type="button"
              variant="destructive"
              onClick={onDelete}
            >
              Delete
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          <Button size="sm" type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button size="sm" type="submit" disabled={!isValid}>
            Save
          </Button>
        </div>
      </div>
    </form>
  );
}

type UrlRulesPageProps = {
  onBack: () => void;
};

export default function UrlRulesPage({ onBack }: UrlRulesPageProps) {
  const [rules, setRules] = useState<UrlRule[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [autoClose, setAutoClose] = useState(false);
  const [search, setSearch] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [editingRule, setEditingRule] = useState<UrlRule | null>(null);

  useEffect(() => {
    let cancelled = false;

    chrome.storage.local.get(
      [storageKeys.autoClose, storageKeys.urlRules],
      (result) => {
        if (cancelled) return;
        setAutoClose(result[storageKeys.autoClose] === true);
        setRules(
          sortUrlRules(
            (result[storageKeys.urlRules] as UrlRule[] | undefined) ?? [],
          ),
        );
        setHydrated(true);
      },
    );

    return () => {
      cancelled = true;
    };
  }, []);

  const persistRules = (nextRules: UrlRule[]) => {
    setRules(nextRules);
    chrome.storage.local.set({ [storageKeys.urlRules]: nextRules });
  };

  const saveRule = (originalRule: UrlRule | null, rule: UrlRule) => {
    const otherRules = rules.filter(
      (r) =>
        !isSameUrlRule(r, rule) &&
        !(originalRule && isSameUrlRule(r, originalRule)),
    );
    persistRules(sortUrlRules([...otherRules, rule]));
    setIsAdding(false);
    setEditingRule(null);
  };

  const deleteRule = (rule: UrlRule) => {
    persistRules(rules.filter((r) => !isSameUrlRule(r, rule)));
    setEditingRule(null);
  };

  const startAdding = () => {
    setEditingRule(null);
    setIsAdding(true);
  };

  const startEditing = (rule: UrlRule) => {
    setIsAdding(false);
    setEditingRule(rule);
  };

  const normalizedSearch = search.trim().toLowerCase();
  const visibleRules = rules.filter((rule) =>
    rule.pattern.toLowerCase().includes(normalizedSearch),
  );

  return (
    <div className="w-full">
      <div className="flex items-center gap-2 mb-6">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-xl font-bold">URL Rules</h1>
      </div>

      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Rules match URLs case-insensitively. If several timeouts match, the
          shortest wins; "Never close" always wins.
        </p>

        <div className="flex gap-2">
          <Input
            placeholder="Search rules"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1"
          />
          <Button
            variant="secondary"
            onClick={startAdding}
            disabled={!hydrated}
          >
            <Plus className="h-4 w-4" />
            Add rule
          </Button>
        </div>

        {isAdding && (
          <UrlRuleEditor
            onSave={(rule) => saveRule(null, rule)}
            onCancel={() => setIsAdding(false)}
          />
        )}

        {rules.length === 0 && !isAdding && (
          <p className="text-sm text-muted-foreground text-center py-6">
            No rules yet
          </p>
        )}

        <div className="space-y-2">
          {visibleRules.map((rule) =>
            editingRule && isSameUrlRule(editingRule, rule) ? (
              <UrlRuleEditor
                key={getUrlRuleKey(rule)}
                rule={rule}
                onSave={(nextRule) => saveRule(rule, nextRule)}
                onCancel={() => setEditingRule(null)}
                onDelete={() => deleteRule(rule)}
              />
            ) : (
              <button
                type="button"
                key={getUrlRuleKey(rule)}
                onClick={() => startEditing(rule)}
                className="flex w-full items-center justify-between gap-2 p-2 bg-muted rounded-md text-left hover:bg-muted/70"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span className="text-sm font-mono truncate">
                    {rule.pattern}
                  </span>
                  {rule.matchType === "regex" && (
                    <span className="shrink-0 rounded bg-background px-1.5 text-xs text-muted-foreground">
                      regex
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "text-sm shrink-0 text-muted-foreground",
                    rule.timeoutMinutes !== null && !autoClose && "opacity-50",
                  )}
                >
                  {rule.timeoutMinutes === null
                    ? "Never close"
                    : `Close after ${formatDuration(rule.timeoutMinutes)}`}
                </span>
              </button>
            ),
          )}
        </div>

        {!autoClose && rules.some((rule) => rule.timeoutMinutes !== null) && (
          <p className="text-sm text-muted-foreground">
            Auto Close is off, so "Close after" rules only apply when you click
            Close inactive tabs.
          </p>
        )}
      </div>
    </div>
  );
}
