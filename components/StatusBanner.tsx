import type { ReactNode } from "react";
import type { ShowStage } from "@/lib/state";
import styles from "./StatusBanner.module.css";

type StatusBannerProps = {
  stage: ShowStage;
  message: ReactNode;
  countdown: string | null;
};

// `stage` is where the show is (see showStage in lib/state.tsx). It colors the star.
export default function StatusBanner({ stage, message, countdown }: StatusBannerProps) {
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
