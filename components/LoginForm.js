"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { IconMask } from "./icons";
import styles from "./LoginForm.module.css";

export default function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(e) {
    const fullEmail = email.includes("@") ? email : `${email}@example.com`;

    e.preventDefault(); // stop the browser reloading the page
    const { error } = await supabase.auth.signInWithPassword({ email: fullEmail, password });
    if (error) setMessage("Email or password is incorrect.");
  }

  return (
    <main className={styles.page}>
      <form className={styles.panel} onSubmit={handleSubmit}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>
            <IconMask width={20} height={20} />
          </span>
          Production Manager
        </div>

        <h1>Welcome back</h1>
        <p className={styles.subtitle}>Log in to your production workspace.</p>

        <div className={styles.field}>
          <label htmlFor="login-email">Email or Username</label>
          <input
            id="login-email"
            type="text"
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="login-password">Password</label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        {message && (
          <p className={styles.error} role="alert">
            {message}
          </p>
        )}

        <button className={`btn btn-primary ${styles.submit}`}>Log in</button>
      </form>
    </main>
  );
}
