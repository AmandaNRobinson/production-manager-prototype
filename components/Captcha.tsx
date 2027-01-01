import { useEffect, useRef } from "react";

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

// The parts of Turnstile that are used here.
type Turnstile = {
  render: (
    box: HTMLElement,
    options: {
      sitekey: string;
      theme?: string;
      size: "compact" | "flexible";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": (code: string) => boolean;
    }
  ) => string | undefined;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile; // once its script has loaded
  }
}

let loading: Promise<Turnstile> | undefined; // the script is only added once, however many times this is shown

function loadTurnstile() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("The script didn't start."));
    };
    script.onerror = () => {
      loading = undefined; // so the next attempt can try again
      script.remove();
      reject(new Error("The script didn't load."));
    };
    document.head.append(script);
  });
  return loading;
}

type CaptchaProps = {
  siteKey: string;
  onToken: (token: string) => void;
  onError: () => void;
};

// Cloudflare Turnstile, which checks that a person is there. Calls `onToken` with
// a token to send to Supabase, or with "" once it expires. Each token works once,
// so give this a new `key` to get another. `onError` is called if it can't run.
export default function Captcha({ siteKey, onToken, onError }: CaptchaProps) {
  const box = useRef<HTMLDivElement>(null);
  // Turnstile keeps the functions it's given first, so these always call the latest.
  const handlers = useRef({ onToken, onError });
  useEffect(() => {
    handlers.current = { onToken, onError };
  });

  useEffect(() => {
    let removed = false;
    let widgetId: string | undefined;
    loadTurnstile()
      .then((turnstile) => {
        if (removed || !box.current) return;
        widgetId = turnstile.render(box.current, {
          sitekey: siteKey,
          theme: document.documentElement.dataset.theme,
          size: box.current.offsetWidth < 300 ? "compact" : "flexible", // flexible needs 300px
          callback: (token) => handlers.current.onToken(token),
          "expired-callback": () => handlers.current.onToken(""), // it then gets a new one
          "error-callback": (code) => {
            console.error("The security check failed:", code);
            handlers.current.onError();
            return true; // we've dealt with it
          },
        });
      })
      .catch((error) => {
        console.error("Couldn't load the security check:", error.message);
        if (!removed) handlers.current.onError();
      });
    return () => {
      removed = true;
      if (widgetId) window.turnstile?.remove(widgetId);
    };
  }, [siteKey]);

  return <div ref={box} />;
}
