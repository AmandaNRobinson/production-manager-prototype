import { useEffect, useRef } from "react";

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let loading; // the script is only added once, however many times this is shown

function loadTurnstile() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve(window.turnstile);
    script.onerror = () => {
      loading = undefined; // so the next attempt can try again
      script.remove();
      reject(new Error("The script didn't load."));
    };
    document.head.append(script);
  });
  return loading;
}

// Cloudflare Turnstile, which checks that a person is there. Calls `onToken` with
// a token to send to Supabase, or with "" once it expires. Each token works once,
// so give this a new `key` to get another. `onError` is called if it can't run.
export default function Captcha({ siteKey, onToken, onError }) {
  const box = useRef(null);
  // Turnstile keeps the functions it's given first, so these always call the latest.
  const handlers = useRef({});
  useEffect(() => {
    handlers.current = { onToken, onError };
  });

  useEffect(() => {
    let removed = false;
    let widgetId;
    loadTurnstile()
      .then((turnstile) => {
        if (removed) return;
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
      if (widgetId) window.turnstile.remove(widgetId);
    };
  }, [siteKey]);

  return <div ref={box} />;
}
