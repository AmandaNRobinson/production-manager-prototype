import { NO_DEPARTMENT } from "@/lib/documents";
import { departmentPillStyle } from "@/lib/state";

// A document's department as a colored label. If it has none, this shows
// `fallback` instead, which is nothing unless it's given.
export default function DepartmentPill({ department, fallback = null }) {
  if (department === NO_DEPARTMENT) return fallback;
  return (
    <span className="pill" style={departmentPillStyle(department)}>
      {department}
    </span>
  );
}
