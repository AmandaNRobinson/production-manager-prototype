import type { SortDirection } from "@/lib/types";
import { IconArrowUp } from "./icons";
import styles from "./SortableHeading.module.css";

type SortableHeadingProps = {
  label: string;
  sorted: SortDirection | null;
  onSort: () => void;
  onOpenSettings?: () => void;
};

// A column's title, with an arrow for sorting. Clicking the rest of the heading
// sorts too, unless `onOpenSettings` is given, which opens the column's settings
// instead. `sorted` is "asc", "desc" or null.
export default function SortableHeading({ label, sorted, onSort, onOpenSettings }: SortableHeadingProps) {
  const next = sorted === "asc" ? "descending" : "ascending";
  return (
    <th
      className={styles.heading}
      aria-sort={sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined}
      onClick={onOpenSettings ?? onSort}
    >
      <div className={styles.headingContent}>
        {/* Its clicks are handled by the heading. It's a button for the keyboard. */}
        <button
          type="button"
          className={styles.headingTitle}
          title={onOpenSettings ? "Change column type" : undefined}
        >
          {label}
        </button>
        <button
          type="button"
          className={`${styles.sortBtn} ${sorted ? styles.sorted : ""} ${
            sorted === "desc" ? styles.descending : ""
          }`}
          onClick={(e) => {
            e.stopPropagation(); // or the heading would handle it too
            onSort();
          }}
          aria-label={`Sort by ${label}, ${next}`}
          title={`Sort ${next}`}
        >
          <IconArrowUp width={11} height={11} aria-hidden="true" />
        </button>
      </div>
    </th>
  );
}

// The # above the row numbers, which puts the sorting back to its default.
export function ResetSortHeading({ onReset }: { onReset: () => void }) {
  return (
    <th className={styles.heading} onClick={onReset}>
      {/* Its clicks are handled by the heading, like a column's title. */}
      <button
        type="button"
        className={styles.headingTitle}
        aria-label="Reset sorting"
        title="Reset sorting"
      >
        #
      </button>
    </th>
  );
}
