"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import type { SelectOption } from "@/lib/types";
import { IconCheck } from "./icons";
import styles from "./Select.module.css";

const GAP = 6; // between the button and its menu
const EDGE = 8; // kept clear at the edges of the window
const MAX_HEIGHT = 340;

type SelectProps<T extends string> = {
  label?: string;
  value: string; // may be a prompt, such as "Add a person", instead of an option
  options: readonly (T | SelectOption<T>)[];
  onChange: (value: T) => void;
  small?: boolean;
  className?: string;
  id?: string;
  disabled?: boolean;
  title?: string;
  autoFocus?: boolean;
};

// A dropdown for picking one option. It looks like the calendar's CheckboxFilter.
// `options` are strings, or { value, label, dividerAfter }. `onChange` gets the
// new value. `label` names it for screen readers, unless a <label> points to `id`.
export default function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  small,
  className = "",
  id,
  disabled,
  title,
  autoFocus,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0); // the highlighted option
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const typed = useRef({ text: "", time: 0 });
  const menuId = useId();

  const items: SelectOption<T>[] = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
  const selectedIndex = items.findIndex((o) => o.value === value);
  const optionId = (i: number) => `${menuId}-${i}`;

  // A popover sits above everything, so tables and pop-ups can't cut it off.
  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    if (!menu || !buttonRef.current) return;
    menu.showPopover();

    const button = buttonRef.current.getBoundingClientRect();
    menu.style.minWidth = `${Math.max(button.width, small ? 150 : 180)}px`;
    const below = window.innerHeight - button.bottom - GAP - EDGE;
    const above = button.top - GAP - EDGE;
    const wanted = Math.min(menu.offsetHeight, MAX_HEIGHT);
    const goesUp = wanted > below && above > below;
    menu.style.maxHeight = `${Math.min(MAX_HEIGHT, goesUp ? above : below)}px`;
    menu.style.top = `${goesUp ? button.top - GAP - menu.offsetHeight : button.bottom + GAP}px`;
    const furthestLeft = window.innerWidth - menu.offsetWidth - EDGE;
    menu.style.left = `${Math.max(EDGE, Math.min(button.left, furthestLeft))}px`;
    menu.querySelector("[data-active]")?.scrollIntoView({ block: "nearest" });
  }, [open, small]);

  // While the menu is open, close it on Escape, a click anywhere else, or when
  // the page moves under it.
  useEffect(() => {
    if (!open) return;
    const button = buttonRef.current;
    if (!button) return;

    function handlePointerDown(e: PointerEvent) {
      if (!button?.contains(e.target as Node) && !menuRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function handleScroll(e: Event) {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    }
    // Listens on the button itself, so Escape doesn't also reach the document
    // and close the pop-up around it.
    function handleEscape(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
    const close = () => setOpen(false);

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", close);
    button.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", close);
      button.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  function openAt(index: number) {
    setActive(Math.max(0, index));
    setOpen(true);
  }

  function choose(index: number) {
    setOpen(false);
    const item = items[index];
    if (item && item.value !== value) onChange(item.value);
  }

  // Highlights an option from the keyboard, opening the menu if needed.
  function moveTo(index: number) {
    if (!open) return openAt(index);
    const next = Math.max(0, Math.min(items.length - 1, index));
    setActive(next);
    document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
  }

  // Typing jumps to the next option that starts with those letters.
  function jumpTo(key: string) {
    const now = Date.now();
    const continues = now - typed.current.time < 700;
    const text = (continues ? typed.current.text : "") + key.toLowerCase();
    typed.current = { text, time: now };

    const from = open ? active : selectedIndex;
    // One letter moves on to the next match; more letters can stay on this one.
    const start = text.length === 1 ? from + 1 : Math.max(0, from);
    for (let n = 0; n < items.length; n++) {
      const i = (start + n) % items.length;
      if (items[i].label.toLowerCase().startsWith(text)) return moveTo(i);
    }
  }

  function handleKeyDown(e: ReactKeyboardEvent) {
    if (e.ctrlKey || e.metaKey) return;
    const isTyping = typed.current.text && Date.now() - typed.current.time < 700;

    if (e.key === "ArrowDown") moveTo(open ? active + 1 : selectedIndex);
    else if (e.key === "ArrowUp") moveTo(open ? active - 1 : selectedIndex);
    else if (e.key === "Home") moveTo(0);
    else if (e.key === "End") moveTo(items.length - 1);
    else if (e.key === "Enter" || (e.key === " " && !isTyping)) {
      if (open) choose(active);
      else openAt(selectedIndex);
    } else if (e.key.length === 1) jumpTo(e.key);
    else return;
    e.preventDefault();
  }

  function handleClick() {
    // Safari doesn't focus a button that's clicked, and the keys need it.
    buttonRef.current?.focus({ preventScroll: true });
    if (open) setOpen(false);
    else openAt(selectedIndex);
  }

  return (
    <>
      <button
        type="button"
        ref={buttonRef}
        id={id}
        className={`${styles.trigger} ${small ? styles.small : ""} ${className}`}
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-activedescendant={open ? optionId(active) : undefined}
        disabled={disabled}
        title={title}
        autoFocus={autoFocus}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        // Space was handled when it was pressed. Firefox would click here too.
        onKeyUp={(e) => e.key === " " && e.preventDefault()}
        onBlur={() => setOpen(false)}
      >
        <span className={styles.value}>{items[selectedIndex]?.label ?? value}</span>
      </button>

      {open && (
        <div
          ref={menuRef}
          id={menuId}
          popover="manual"
          className={`${styles.menu} ${small ? styles.smallMenu : ""}`}
          role="listbox"
          aria-label={label ?? "Options"}
          onMouseDown={(e) => e.preventDefault()} // keeps the focus on the button
          onClick={(e) => {
            // Or a <label> around this would click the button again.
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          {items.map((item, i) => (
            <div key={item.value} role="presentation">
              <div
                id={optionId(i)}
                role="option"
                aria-selected={i === selectedIndex}
                data-active={i === active ? "" : undefined}
                className={styles.option}
                onMouseMove={() => setActive(i)}
                onClick={() => choose(i)}
              >
                <span className={styles.check}>
                  {i === selectedIndex && <IconCheck width={12} height={12} aria-hidden="true" />}
                </span>
                {item.label}
              </div>
              {item.dividerAfter && <div className={styles.divider} />}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
