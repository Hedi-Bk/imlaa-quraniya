import { useMemo, useState } from "react";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import { rangeLabel } from "@/features/evaluations/services/evaluationService";
export function useEvaluationArchive() {
  const q = useQuran();
  const e = useEvaluations();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<
    "all" | "draft" | "approved" | "amended"
  >("all");
  const [studentId, setStudentId] = useState("all");
  const records = useMemo(() => {
    const term = search.trim();
    return e.records.filter(
      (r) =>
        (status === "all" || r.status === status) &&
        (studentId === "all" || r.student_id === studentId) &&
        (!term ||
          `${q.students.find((s) => s.id === r.student_id)?.full_name ?? ""} ${rangeLabel(r, e.catalog)} ${r.session_date} ${r.evaluator_name}`.includes(
            term,
          )),
    );
  }, [e.records, e.catalog, q.students, search, status, studentId]);
  return {
    records,
    search,
    setSearch,
    status,
    setStatus,
    studentId,
    setStudentId,
  };
}
