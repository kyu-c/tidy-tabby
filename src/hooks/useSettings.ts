import { useEffect, useState } from "react";
import { storageKeys, type AutoCloseSettings } from "@/lib/chrome";
import {
  CURRENT_WIZARD_VERSION,
  DEFAULT_TIMEOUT_HOURS,
  DEFAULT_TIMEOUT_MINUTES,
} from "@/lib/constants";
import type { UrlRule } from "@/lib/urlRules";

const DEFAULT_TIMEOUT = DEFAULT_TIMEOUT_HOURS * 60 + DEFAULT_TIMEOUT_MINUTES;

type Settings = AutoCloseSettings & { urlRules: UrlRule[] };

type SetupStatus = "loading" | "wizard" | "ready";

export function useSettings() {
  const [status, setStatus] = useState<SetupStatus>("loading");
  const [settings, setSettings] = useState<Settings>({
    autoClose: false,
    smartTimeout: false,
    timeoutMinutes: DEFAULT_TIMEOUT,
    urlRules: [],
  });

  useEffect(() => {
    let cancelled = false;

    chrome.storage.local.get<Partial<Settings> & { wizardVersion?: number }>(
      [
        storageKeys.wizardVersion,
        storageKeys.autoClose,
        storageKeys.smartTimeout,
        storageKeys.timeoutMinutes,
        storageKeys.urlRules,
      ],
      ({ wizardVersion, ...saved }) => {
        if (cancelled) return;

        if (
          wizardVersion === CURRENT_WIZARD_VERSION &&
          saved.timeoutMinutes === undefined
        ) {
          chrome.storage.local.set({
            [storageKeys.timeoutMinutes]: DEFAULT_TIMEOUT,
          });
        }

        setSettings((current) => ({ ...current, ...saved }));
        setStatus(
          wizardVersion === CURRENT_WIZARD_VERSION ? "ready" : "wizard",
        );
      },
    );

    const syncUrlRules = (
      changes: Record<string, chrome.storage.StorageChange>,
    ) => {
      const change = changes[storageKeys.urlRules];
      if (!change) return;

      const urlRules = (change.newValue as UrlRule[] | undefined) ?? [];
      setSettings((current) => ({ ...current, urlRules }));
    };

    chrome.storage.local.onChanged.addListener(syncUrlRules);
    return () => {
      cancelled = true;
      chrome.storage.local.onChanged.removeListener(syncUrlRules);
    };
  }, []);

  const updateSettings = (changes: Partial<Settings>) => {
    setSettings((current) => ({ ...current, ...changes }));
    chrome.storage.local.set(changes);
  };

  const completeSetup = async (changes: Partial<AutoCloseSettings>) => {
    await chrome.storage.local.set({
      [storageKeys.timeoutMinutes]: settings.timeoutMinutes,
      ...changes,
      [storageKeys.wizardVersion]: CURRENT_WIZARD_VERSION,
    });

    setSettings((current) => ({ ...current, ...changes }));
    setStatus("ready");
  };

  return { status, settings, updateSettings, completeSetup };
}
