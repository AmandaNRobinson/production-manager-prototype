import styles from "./StatusBanner.module.css";

// `stage` is where the show is (see showStage in lib/state.js). It colors the star.
export default function StatusBanner({ stage, message, countdown }) {
  return (
    <div className={styles.banner}>
      <div className={styles.left}>
        <span className={styles.dot} data-stage={stage} />
        <span>{message}</span>
      </div>
      {countdown && <div className={styles.countdown}>{countdown}</div>}
    </div>
  );
}
