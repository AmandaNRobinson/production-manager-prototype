// The app's own version of the browser's confirm and alert pop-ups, which can't
// be styled. These aren't React hooks, because the Back button needs them too
// (see unsavedChanges.ts). components/ConfirmDialog.tsx shows the question.
export type Question = {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string | null; // null leaves out the button
  danger: boolean;
  resolve: (yes: boolean) => void;
};

let question: Question | null = null; // the one being asked, or null
const listeners = new Set<() => void>();

export function getQuestion() {
  return question;
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function show(next: Question | null) {
  question = next;
  listeners.forEach((listener) => listener());
}

// Closes the question. `askConfirm` returns `yes` to whoever asked.
export function answer(yes: boolean) {
  const answered = question;
  if (!answered) return;
  show(null);
  answered.resolve(yes);
}

export function cancelConfirm() {
  answer(false);
}

// Unlike window.confirm, this doesn't freeze the page, so use it with "await".
// It gives true or false. `danger` is for things that can't be undone.
export function askConfirm({
  title,
  message = "",
  confirmText = "OK",
  cancelText = "Cancel",
  danger = false,
}: Pick<Question, "title"> & Partial<Omit<Question, "resolve">>): Promise<boolean> {
  cancelConfirm(); // only one at a time
  return new Promise((resolve) => {
    show({ title, message, confirmText, cancelText, danger, resolve });
  });
}

// Just a message, with one button.
export function showAlert({ title, message }: Pick<Question, "title" | "message">) {
  return askConfirm({ title, message, cancelText: null });
}
