"use client";

import { useEffect } from "react";
import Link from "next/link";
import type { LinkingRow } from "@/lib/types";
import modal from "./EventForm.module.css";
import styles from "./LinkPicker.module.css";

type LinkListProps = {
  name: string;
  links: LinkingRow[];
  hiddenCount: number;
  onClose: () => void;
};

// A pop-up listing every row that links to an item. `links` are the ones this
// person can open (see linksTo), and `hiddenCount` is how many more there are.
export default function LinkList({ name, links, hiddenCount, onClose }: LinkListProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className={modal.backdrop} onClick={onClose}>
      <div
        className={modal.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="link-list-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="link-list-title">Links to {name}</h2>
        {links.length > 0 && (
          <ul className={styles.list}>
            {links.map((link) => (
              <li key={link.rowId}>
                <Link href={`/documents/${link.documentId}`} className={styles.item}>
                  <span className={styles.name}>{link.documentTitle}</span>
                  <span className={styles.from}>{link.department}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {hiddenCount > 0 && (
          <p className={styles.empty}>
            {hiddenCount} {links.length > 0 && "more "}
            {hiddenCount === 1 ? "link is in a document" : "links are in documents"} you can&rsquo;t
            open.
          </p>
        )}
        <div className={modal.actions}>
          <button type="button" className="btn btn-secondary" onClick={onClose} autoFocus>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
