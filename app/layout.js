import localFont from "next/font/local";
import "./globals.css";
import styles from "./layout.module.css";
import { AppStateProvider } from "@/lib/state";
import Sidebar from "@/components/Sidebar";
import AuthGate from "@/components/AuthGate";

const calSans = localFont({
  src: "./fonts/CalSans-SemiBold.ttf",
  weight: "600",
  variable: "--font-title",
  display: "swap",
  fallback: ["Inter", "system-ui", "sans-serif"],
});

export const metadata = {
  title: "Production Manager — Antigone production workspace",
  description:
    "A shared theater workspace for schedules, tasks, piece lists, and borrowing.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={calSans.variable}>
      <head>
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <AuthGate>
          <AppStateProvider>
            <div className={styles.shell}>
              <Sidebar />
              <div className={styles.main}>{children}</div>
            </div>
          </AppStateProvider>
        </AuthGate>
      </body>
    </html>
  );
}
