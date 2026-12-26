import TopBar from "./TopBar";
import styles from "./PageShell.module.css";

// `parent` is the page above this one, if any: { href, label }.
export default function PageShell({ page, parent, children }) {
  return (
    <>
      <TopBar page={page} parent={parent} />
      <div className={styles.content}>{children}</div>
    </>
  );
}
