import { useState } from "react";
import tidyTabby from "@/assets/tidy-tabby.png";
import CloseAllTabsButton from "@/components/CloseAllTabsButton";
import CloseInactiveButton from "@/components/CloseInactiveButton";
import OpenTabsTable from "@/components/OpenTabsTable";
import Settings from "@/components/Settings";
import SettingsPage from "@/components/SettingsPage";
import SetupWizard from "@/components/SetupWizard";
import { ThemeProvider } from "@/components/ThemeProvider";
import UrlRulesPage from "@/components/UrlRulesPage";
import { useSettings } from "@/hooks/useSettings";
import type {
  CleanupInactiveTabsMessage,
  CloseAllTabsMessage,
} from "@/lib/chrome";
type View = "tabs" | "settings" | "urlRules";

function LoadingView() {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      <img
        src={tidyTabby}
        alt="TidyTabby"
        className="w-24 h-24 animate-pulse"
      />
    </div>
  );
}

type TabsViewProps = {
  onOpenSettings: () => void;
};

function TabsView({ onOpenSettings }: TabsViewProps) {
  const [tableKey, setTableKey] = useState(0);

  const handleCloseInactive = () => {
    chrome.runtime.sendMessage({
      kind: "cleanupInactiveTabs",
    } satisfies CleanupInactiveTabsMessage);
    setTimeout(() => {
      setTableKey((prev) => prev + 1);
    }, 500);
  };

  const handleCloseAll = () => {
    chrome.runtime.sendMessage({
      kind: "closeAllTabs",
    } satisfies CloseAllTabsMessage);
    setTimeout(() => {
      setTableKey((prev) => prev + 1);
    }, 500);
  };

  return (
    <>
      <div className="flex justify-between w-full">
        <img src={tidyTabby} alt="TidyTabby" className="w-20 h-20 ml-3" />
        <div className="flex text-5xl font-bold items-center font-darumadropone text-orange-400">
          TidyTabby
        </div>
        <div className="ml-14">
          <Settings onOpenSettings={onOpenSettings} />
        </div>
      </div>
      <div className="w-full mt-4">
        <OpenTabsTable key={tableKey} />
      </div>
      <div className="flex flex-col gap-3">
        <CloseInactiveButton onClick={handleCloseInactive} />
        <CloseAllTabsButton onClick={handleCloseAll} />
      </div>
    </>
  );
}

function App() {
  const { status, settings, updateSettings, completeSetup } = useSettings();
  const [page, setPage] = useState<View>("tabs");
  const view = status === "ready" ? page : status;

  return (
    <ThemeProvider>
      <div className="flex w-[600px] p-3 bg-slate-100 dark:bg-transparent">
        <div className="flex flex-col items-center w-full h-full rounded-xl p-3 bg-white dark:bg-transparent">
          {view === "loading" && <LoadingView />}
          {view === "wizard" && <SetupWizard onComplete={completeSetup} />}
          {view === "settings" && (
            <SettingsPage
              settings={settings}
              onChange={updateSettings}
              urlRuleCount={settings.urlRules.length}
              onBack={() => setPage("tabs")}
              onOpenUrlRules={() => setPage("urlRules")}
            />
          )}
          {view === "urlRules" && (
            <UrlRulesPage
              autoClose={settings.autoClose}
              rules={settings.urlRules}
              onChange={(urlRules) => updateSettings({ urlRules })}
              onBack={() => setPage("settings")}
            />
          )}
          {view === "tabs" && (
            <TabsView onOpenSettings={() => setPage("settings")} />
          )}
        </div>
      </div>
    </ThemeProvider>
  );
}

export default App;
