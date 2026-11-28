import TopBar from "./TopBar";
import styles from "./PageShell.module.css";

export default function PageShell({ page, children }) {
  return (
    <>
      <TopBar page={page} />
      <div className={styles.content}>{children}</div>
    </>
  );
}
