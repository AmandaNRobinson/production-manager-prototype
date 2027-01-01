import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";
import styles from "./layout.module.css";
import Sidebar from "@/components/Sidebar";
import AuthGate from "@/components/AuthGate";
import ConfirmDialog from "@/components/ConfirmDialog";
import { THEME_SCRIPT } from "@/lib/theme";

const calSans = localFont({
  src: "./fonts/CalSans-SemiBold.ttf",
  weight: "600",
  variable: "--font-title",
  display: "swap",
  fallback: ["Inter", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  title: "Production Manager — Antigone production workspace",
  description:
    "A shared theater workspace for schedules, tasks, piece lists, and borrowing.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme script changes <html> before React starts, which React would warn about.
    <html lang="en" className={calSans.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <AuthGate>
          <div className={styles.shell}>
            <Sidebar />
            <div className={styles.main}>{children}</div>
          </div>
        </AuthGate>
        <ConfirmDialog />
      </body>
    </html>
  );
}
