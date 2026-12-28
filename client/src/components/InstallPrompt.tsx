import { Button } from "@/components/ui/button";
import { Smartphone, X } from "lucide-react";
import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISSED_KEY = "ayanplay-install-dismissed";

/**
 * Optional "Add to Home Screen" banner. The site is fully playable in mobile
 * Chrome without installing anything — this only offers a home-screen shortcut.
 * Never blocks play; dismissing it is remembered on this device.
 */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISSED_KEY) === "1";
    } catch {
      // storage unavailable — still show once
    }
    if (dismissed) return;

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      setVisible(true);
    };
    const onInstalled = () => setVisible(false);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // ignore
    }
  };

  const install = async () => {
    if (!deferred) return;
    try {
      await deferred.prompt();
      await deferred.userChoice;
    } catch {
      // user cancelled — banner closes below either way
    }
    dismiss();
  };

  return (
    <div
      role="region"
      aria-label="Add Ayan Play to your home screen"
      className="flex items-center gap-3 rounded-2xl border border-sky-300/25 bg-sky-500/[0.08] p-4"
    >
      <div className="rounded-xl bg-sky-400/15 p-2.5 text-sky-200">
        <Smartphone className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-white">Add Ayan Play to your home screen</p>
        <p className="text-xs text-slate-400">
          Optional shortcut — no app download needed. You can keep playing right here in Chrome either way.
        </p>
      </div>
      <Button
        type="button"
        onClick={install}
        className="shrink-0 rounded-xl bg-sky-400 font-bold text-slate-950 hover:bg-sky-300"
      >
        Add
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={dismiss}
        aria-label="Dismiss install suggestion"
        className="shrink-0 text-slate-300 hover:bg-white/10"
      >
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
