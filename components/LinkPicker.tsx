"use client";

import { useEffect, useState } from "react";
import { linkableItems, useAppState } from "@/lib/state";
import type { LinkableItem, ProductionDocument } from "@/lib/types";
import modal from "./EventForm.module.css";
import styles from "./LinkPicker.module.css";

type LinkPickerProps = {
  doc: ProductionDocument;
  onPick: (item: LinkableItem) => void;
  onClose: () => void;
};

// A pop-up for choosing an item in another document to link to. `onPick` gets
// the chosen item (see linkableItems).
export default function LinkPicker({ doc, onPick, onClose }: LinkPickerProps) {
  const { state } = useAppState();
  const [search, setSearch] = useState("");

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const items = linkableItems(state.documents, doc);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = items.filter((item) => {
    const text = `${item.name} ${item.documentTitle} ${item.department}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  return (
    <div className={modal.backdrop} onClick={onClose}>
      <div
        className={modal.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="link-picker-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="link-picker-title">Link an item</h2>
        <p className={styles.hint}>
          The new row shows the item&rsquo;s details from its own document, and stays up to date
          when they change.
        </p>

        {items.length === 0 ? (
          <p className={styles.empty}>
            There&rsquo;s nothing to link. Items need to be in another document that you can open
            and that shares a suggested column with this one, such as Piece or Status.
          </p>
        ) : (
          <>
            <div className={modal.field}>
              <label htmlFor="link-picker-search">Search items or documents</label>
              <input
                id="link-picker-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                autoFocus
              />
            </div>
            <ul className={styles.list}>
              {matches.map((item) => (
                <li key={item.rowId}>
                  <button type="button" className={styles.item} onClick={() => onPick(item)}>
                    <span className={styles.name}>{item.name}</span>
                    <span className={styles.from}>
                      {item.documentTitle} · {item.department}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {matches.length === 0 && <p className={styles.empty}>No items match your search.</p>}
          </>
        )}

        <div className={modal.actions}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
