"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconHome,
  IconCalendar,
  IconChecklist,
  IconDocument,
  IconBox,
  IconUsers,
  IconGear,
  IconMask,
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

function NavGroup({ label, links, pathname }) {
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

  return (
    <nav className={styles.sidebar}>
      <div className={styles.brand}>
        <span className={styles.brandMark}>
          <IconMask width={20} height={20} />
        </span>
        Production Manager
      </div>

      <div className={styles.productionSwitch}>
        <div>
          <div className={styles.productionLabel}>CURRENT PRODUCTION</div>
          <div className={styles.productionName}>Antigone</div>
        </div>
      </div>

      <NavGroup label="WORKSPACE" links={workspaceLinks} pathname={pathname} />
      <NavGroup label="PRODUCTION" links={productionLinks} pathname={pathname} />

      <div className={styles.footerNote}>WPI Theatre · Fall 2026</div>
    </nav>
  );
}
