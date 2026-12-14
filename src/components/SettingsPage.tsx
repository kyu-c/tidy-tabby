import { ArrowLeft, ChevronRight } from "lucide-react";
import { ThemeMenu } from "@/components/ThemeMenu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { AutoCloseSettings } from "@/lib/chrome";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip";

type SettingsPageProps = {
  settings: AutoCloseSettings;
  onChange: (changes: Partial<AutoCloseSettings>) => void;
  urlRuleCount: number;
  onBack: () => void;
  onOpenUrlRules: () => void;
};

export default function SettingsPage({
  settings: { autoClose, smartTimeout, timeoutMinutes },
  onChange,
  urlRuleCount,
  onBack,
  onOpenUrlRules,
}: SettingsPageProps) {
  const hours = Math.floor(timeoutMinutes / 60);
  const minutes = timeoutMinutes % 60;

  const updateTimeout = (hours: number, minutes: number) => {
    onChange({ timeoutMinutes: hours * 60 + minutes });
  };

  return (
    <div className="w-full">
      <div className="flex items-center gap-2 mb-6">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className="text-xl font-bold">Settings</h1>
      </div>

      <div className="space-y-6">
        {/* Theme Section */}
        <div className="flex items-center justify-between">
          <Label className="text-base">Theme</Label>
          <ThemeMenu />
        </div>

        <hr className="border-border" />

        {/* Auto Close Section */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-base">Auto Close</Label>
              <p className="text-sm text-muted-foreground mt-1">
                Automatically close inactive tabs after a set time
              </p>
            </div>
            <Switch
              checked={autoClose}
              onCheckedChange={(autoClose) => onChange({ autoClose })}
            />
          </div>

          {autoClose && (
            <>
              <div className="flex items-center justify-between">
                <Label className="text-sm">Close inactive tabs after</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="hours"
                    type="number"
                    min={0}
                    value={hours}
                    onChange={(e) =>
                      updateTimeout(
                        Math.max(0, Number.parseInt(e.target.value, 10) || 0),
                        minutes,
                      )
                    }
                    className="w-16 text-center"
                  />
                  <span className="text-sm text-muted-foreground">hrs</span>
                  <Input
                    id="minutes"
                    type="number"
                    step={5}
                    min={0}
                    max={59}
                    value={minutes}
                    onChange={(e) =>
                      updateTimeout(
                        hours,
                        Math.max(
                          0,
                          Math.min(
                            59,
                            Number.parseInt(e.target.value, 10) || 0,
                          ),
                        ),
                      )
                    }
                    className="w-16 text-center"
                  />
                  <span className="text-sm text-muted-foreground">min</span>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm">Smart Timeout</Label>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <p className="text-sm text-muted-foreground mt-1 underline decoration-dotted cursor-help">
                          Extend timeout for frequently visited tabs
                        </p>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Tabs you visit often will have longer</p>
                        <p>timeouts before being auto-closed.</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <Switch
                  checked={smartTimeout}
                  onCheckedChange={(smartTimeout) => onChange({ smartTimeout })}
                />
              </div>
            </>
          )}
        </div>

        <hr className="border-border" />

        <button
          type="button"
          onClick={onOpenUrlRules}
          className="flex w-full items-center justify-between text-left"
        >
          <div>
            <Label className="text-base cursor-pointer">
              URL Rules ({urlRuleCount})
            </Label>
            <p className="text-sm text-muted-foreground mt-1">
              Never close, or use a custom timeout for matching URLs
            </p>
          </div>
          <ChevronRight className="h-5 w-5 text-muted-foreground" />
        </button>
      </div>
    </div>
  );
}
