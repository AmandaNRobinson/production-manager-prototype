"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppState } from "@/lib/state";
import {
  IconHome,
  IconCalendar,
  IconChecklist,
  IconDocument,
  IconBox,
  IconUsers,
  IconGear,
  IconMask,
  IconXmark,
} from "./icons";
import styles from "./Sidebar.module.css";

const workspaceLinks = [
  { href: "/", label: "Overview", Icon: IconHome },
  { href: "/calendar", label: "Calendar", Icon: IconCalendar },
  { href: "/todo", label: "To-do list", Icon: IconChecklist },
  { href: "/documents", label: "Documents", Icon: IconDocument },
  { href: "/borrowing", label: "Borrowing tracker", Icon: IconBox },
];

const productionLinks = [
  { href: "/team", label: "Team & roles", Icon: IconUsers },
  { href: "/settings", label: "My settings", Icon: IconGear },
];

type NavGroupProps = {
  label: string;
  links: { href: string; label: string; Icon: typeof IconHome }[];
  pathname: string;
  onNavigate: () => void;
};

function NavGroup({ label, links, pathname, onNavigate }: NavGroupProps) {
  return (
    <div>
      <div className={styles.groupLabel}>{label}</div>
      <div className={styles.navGroup}>
        {links.map(({ href, label, Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              className={`${styles.navLink} ${active ? styles.navLinkActive : ""}`}
            >
              <Icon className={styles.navIcon} />
              {label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { state, dispatch } = useAppState();

  function close() {
    dispatch({ type: "SET_SIDEBAR_OPEN", open: false });
  }

  return (
    <>
      {state.sidebarOpen && (
        <div className={styles.backdrop} onClick={close} aria-hidden="true" />
      )}
      <nav className={`${styles.sidebar} ${state.sidebarOpen ? styles.open : ""}`}>
        <div className={styles.brandRow}>
          <Link href="/" className={styles.brand} onClick={close} title="Go to Overview">
            <span className={styles.brandMark}>
              <IconMask width={20} height={20} />
            </span>
            Production Manager
          </Link>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={close}
            aria-label="Close menu"
          >
            <IconXmark width={16} height={16} />
          </button>
        </div>

        <div className={styles.productionSwitch}>
          <div>
            <div className={styles.productionLabel}>CURRENT PRODUCTION</div>
            <div className={styles.productionName}>Antigone</div>
          </div>
        </div>

        <NavGroup label="WORKSPACE" links={workspaceLinks} pathname={pathname} onNavigate={close} />
        <NavGroup label="PRODUCTION" links={productionLinks} pathname={pathname} onNavigate={close} />

        <div className={styles.footerNote}>WPI Theatre · Winter 2026–27</div>
      </nav>
    </>
  );
}
