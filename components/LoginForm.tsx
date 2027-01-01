"use client";
import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { AuthError } from "@supabase/supabase-js";
import { IS_DEMO_PUBLIC } from "@/lib/state";
import { supabase } from "@/lib/supabase";
import { useFieldErrors } from "@/lib/useFieldErrors";
import Captcha from "./Captcha";
import FieldError from "./FieldError";
import { IconMask } from "./icons";
import styles from "./LoginForm.module.css";

// Without this, there's no CAPTCHA. It must be set before CAPTCHA protection is
// turned on in Supabase, or nobody can log in.
const CAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

// What to say for each of Supabase's error codes. Anything else is probably the
// connection.
const ERROR_MESSAGES: Record<string, string> = {
  captcha_failed: "The security check didn't work. Try again.",
  invalid_credentials: "Email or password is incorrect.",
  email_not_confirmed: "Confirm your email first, using the link we sent you.",
  anonymous_provider_disabled: "Guest access isn't open right now.",
  signup_disabled: "New accounts aren't open right now.",
  user_already_exists: "That email already has an account. Try logging in.",
  email_address_invalid: "That email address isn't valid.",
  over_request_rate_limit: "Too many people have tried that recently. Wait a while, then try again.",
  over_email_send_rate_limit: "Too many people have tried that recently. Wait a while, then try again.",
};

function messageFor(error: AuthError) {
  if (error.code === "weak_password") return error.message; // it says what's missing
  return ERROR_MESSAGES[error.code ?? ""] ?? "Something went wrong. Check your connection and try again.";
}

// The login page. While the demo is public, it can also create an account or let
// someone in as a guest. When any of them works, AuthGate notices the session and
// shows the app.
export default function LoginForm() {
  const [isSigningUp, setIsSigningUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [message, setMessage] = useState("");
  const [isBusy, setIsBusy] = useState(false); // or a double click would make two accounts
  const [needsConfirming, setNeedsConfirming] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [attempt, setAttempt] = useState(0); // each one needs a new token
  const { errors, formProps, fieldProps, clearErrors } = useFieldErrors({
    "sign-up-name": "Enter a name.",
    "login-email": isSigningUp ? "Enter your email." : "Enter your email or username.",
    "login-password": "Enter your password.",
  });

  const isWaiting = isBusy || Boolean(CAPTCHA_SITE_KEY && !captchaToken);
  const captcha = captchaToken ? { captchaToken } : {}; // sent with every request

  // Runs one of Supabase's auth requests, and shows a message if it fails.
  async function send<T extends { error: AuthError | null }>(request: Promise<T>) {
    setIsBusy(true);
    setMessage("");
    const response = await request;
    if (response.error) setMessage(messageFor(response.error));
    setCaptchaToken("");
    setAttempt((n) => n + 1);
    setIsBusy(false);
    return response;
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault(); // stop the browser reloading the page
    const fullEmail = email.includes("@") ? email : `${email}@example.com`;
    send(supabase.auth.signInWithPassword({ email: fullEmail, password, options: captcha }));
  }

  function handleSignInAsGuest() {
    send(supabase.auth.signInAnonymously({ options: captcha }));
  }

  async function handleRegisterAccount(e: FormEvent) {
    e.preventDefault();
    const { data, error } = await send(
      supabase.auth.signUp({
        email,
        password,
        // Anyone can send anything here, so the database only uses it as a name.
        options: { ...captcha, data: { display_name: displayName.trim() } },
      })
    );
    // There's no session yet if they need to confirm their email.
    if (!error && !data.session) setNeedsConfirming(true);
  }

  function switchTo(signingUp: boolean) {
    setIsSigningUp(signingUp);
    setNeedsConfirming(false);
    setPassword("");
    setMessage("");
    clearErrors();
  }

  if (needsConfirming) {
    return (
      <Panel title="Check your email" subtitle={`We sent a link to ${email}. Open it to finish.`}>
        <p className={styles.note}>
          Nothing there? Check your spam folder. If you already have an account, log in instead.
        </p>
        <button
          type="button"
          className={`btn btn-secondary ${styles.submit}`}
          onClick={() => switchTo(false)}
        >
          Back to log in
        </button>
      </Panel>
    );
  }

  return (
    <Panel
      title={isSigningUp ? "Create an account" : "Welcome back"}
      subtitle={
        isSigningUp
          ? "Join the sample production and try things out."
          : "Log in to your production workspace."
      }
    >
      {/* 04_demo.sql gives new accounts this role. If it changes there, change it here. */}
      <p className={styles.preview}>
        {!IS_DEMO_PUBLIC ? (
          <>
            <strong>This is a private demo.</strong> Log in with the account details you were
            given.
          </>
        ) : isSigningUp ? (
          <>
            <strong>You&rsquo;ll be a Costume Coordinator.</strong> Your account can see private
            Costumes documents and make changes in the sample production.
          </>
        ) : (
          <>
            <strong>Preview the app as a Costume Coordinator.</strong> Create an account, or log in
            to one you&rsquo;ve made, to see private Costumes documents and make changes.
          </>
        )}
      </p>

      <form onSubmit={isSigningUp ? handleRegisterAccount : handleSubmit} {...formProps}>
        {isSigningUp && (
          <div className={styles.field}>
            <label htmlFor="sign-up-name">Display name</label>
            <input
              {...fieldProps("sign-up-name", "sign-up-name-hint")}
              type="text"
              autoComplete="nickname"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={40}
              pattern=".*\S.*"
              required
            />
            <FieldError id="sign-up-name" errors={errors} />
            <p id="sign-up-name-hint" className={styles.hint}>
              Other visitors can see this, so don&rsquo;t use your real name.
            </p>
          </div>
        )}

        <div className={styles.field}>
          <label htmlFor="login-email">{isSigningUp ? "Email" : "Email or Username"}</label>
          <input
            {...fieldProps("login-email")}
            type={isSigningUp ? "email" : "text"}
            autoComplete={isSigningUp ? "email" : "username"}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <FieldError id="login-email" errors={errors} />
        </div>

        <div className={styles.field}>
          <label htmlFor="login-password">Password</label>
          <input
            {...fieldProps("login-password")}
            type="password"
            autoComplete={isSigningUp ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <FieldError id="login-password" errors={errors} />
        </div>

        {message && (
          <p className={styles.error} role="alert">
            {message}
          </p>
        )}

        {CAPTCHA_SITE_KEY && (
          <Captcha
            key={attempt}
            siteKey={CAPTCHA_SITE_KEY}
            onToken={setCaptchaToken}
            onError={() =>
              setMessage("The security check couldn't run. Turn off any ad blocker, then reload.")
            }
          />
        )}

        <button className={`btn btn-primary ${styles.submit}`} disabled={isWaiting}>
          {isSigningUp ? "Create account" : "Log in"}
        </button>
      </form>

      {IS_DEMO_PUBLIC && (
        <>
          {isSigningUp ? (
            <p className={styles.note}>
              This is a demo. Other visitors can see what you type, and it may be erased at any time.
            </p>
          ) : (
            <>
              <button
                type="button"
                className={`btn btn-secondary ${styles.submit}`}
                onClick={handleSignInAsGuest}
                disabled={isWaiting}
              >
                Continue as guest
              </button>
              <p className={styles.note}>
                Guests can look around, but can&rsquo;t change anything or preview the Costume
                Coordinator role.
              </p>
            </>
          )}

          <p className={styles.switch}>
            {isSigningUp ? "Already have an account?" : "New here?"}{" "}
            <button type="button" onClick={() => switchTo(!isSigningUp)} disabled={isBusy}>
              {isSigningUp ? "Log in" : "Create an account"}
            </button>
          </p>
        </>
      )}
    </Panel>
  );
}

type PanelProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

function Panel({ title, subtitle, children }: PanelProps) {
  return (
    <main className={styles.page}>
      <div className={styles.panel}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>
            <IconMask width={20} height={20} />
          </span>
          Production Manager
        </div>
        <h1>{title}</h1>
        <p className={styles.subtitle}>{subtitle}</p>
        {children}
      </div>
    </main>
  );
}
