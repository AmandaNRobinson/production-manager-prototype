// The message under a field that isn't filled in right (see useFieldErrors).
export default function FieldError({ id, errors }) {
  if (!errors[id]) return null;
  return (
    <p id={`${id}-error`} className="field-error">
      {errors[id]}
    </p>
  );
}
