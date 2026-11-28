import styles from "./PageHeader.module.css";

export default function PageHeader({ title, subtitle, action }) {
  return (
    <div className={styles.wrap}>
      <div>
        <div className={styles.eyebrow}>ANTIGONE / PRODUCTION WORKSPACE</div>
        <h1 className={styles.title}>{title}</h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
