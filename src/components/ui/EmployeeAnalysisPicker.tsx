"use client";

import { useRouter } from "next/navigation";
import MultiSelectSearch, { type MultiSelectOption } from "@/components/ui/MultiSelectSearch";

// Super Admin dashboard shortcut: pick an employee to open their analysis
// drill-down (sales tab first; the page has a payments tab beside it).
export default function EmployeeAnalysisPicker({ employees }: { employees: MultiSelectOption[] }) {
  const router = useRouter();

  function open([id]: number[]) {
    const employee = employees.find((e) => e.id === id);
    if (!employee) return;
    router.push(`/analysis/sales/group?${new URLSearchParams({ dimension: "employee", key: String(id), name: employee.name, range: "LAST_30" })}`);
  }

  return (
    <div className="w-44 sm:w-56">
      <MultiSelectSearch id="employee-analysis" options={employees} selectedIds={[]} onChange={open} placeholder="Search employee…" multiple={false} />
    </div>
  );
}
