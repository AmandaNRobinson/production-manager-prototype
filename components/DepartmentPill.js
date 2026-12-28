import { departmentPillStyle } from "@/lib/state";

// A document's department as a colored label.
export default function DepartmentPill({ department }) {
  return (
    <span className="pill" style={departmentPillStyle(department)}>
      {department}
    </span>
  );
}
