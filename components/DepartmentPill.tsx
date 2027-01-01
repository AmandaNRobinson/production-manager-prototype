import { departmentPillStyle } from "@/lib/state";

// A document's department as a colored label.
export default function DepartmentPill({ department }: { department: string }) {
  return (
    <span className="pill" style={departmentPillStyle(department)}>
      {department}
    </span>
  );
}
