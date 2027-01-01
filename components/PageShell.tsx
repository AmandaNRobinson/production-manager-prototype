import type { ReactNode } from "react";
import TopBar from "./TopBar";
import type { TopBarProps } from "./TopBar";
import styles from "./PageShell.module.css";

// `parent` is the page above this one, if any: { href, label }.
export default function PageShell({
  page,
  parent,
  children,
}: TopBarProps & { children: ReactNode }) {
  return (
    <>
      <TopBar page={page} parent={parent} />
      <div className={styles.content}>{children}</div>
    </>
  );
}
