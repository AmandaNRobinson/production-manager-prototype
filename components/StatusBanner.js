import styles from "./StatusBanner.module.css";

export default function StatusBanner({ message, countdown }) {
  return (
    <div className={styles.banner}>
      <div className={styles.left}>
        <span className={styles.dot} />
        <span>{message}</span>
      </div>
      {countdown && <div className={styles.countdown}>{countdown}</div>}
    </div>
  );
}
