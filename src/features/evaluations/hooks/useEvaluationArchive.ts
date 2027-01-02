import { useMemo, useState } from "react";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import { rangeLabel } from "@/features/evaluations/services/evaluationService";
export function useEvaluationArchive() {
  const q = useQuran();
  const e = useEvaluations();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<
    "all" | "mastered" | "retry"
  >("all");
  const [studentId, setStudentId] = useState("all");
  const [month, setMonth] = useState("all");
  const records = useMemo(() => {
    const term = search.trim();
    const linkedStudentIds = new Set(
      q.membership?.role === "guardian"
        ? q.links
            .filter((link) => link.guardian_id === q.membership?.user_id)
            .map((link) => link.student_id)
        : q.students.map((student) => student.id),
    );
    return e.records.filter(
      (r) =>
        linkedStudentIds.has(r.student_id) &&
        (q.membership?.role !== "guardian" ||
          r.status === "approved" ||
          r.status === "amended") &&
        (status === "all" || r.memorization_status === status) &&
        (studentId === "all" || r.student_id === studentId) &&
        (month === "all" || r.session_date.slice(0, 7) === month) &&
        (!term ||
          `${q.students.find((s) => s.id === r.student_id)?.full_name ?? ""} ${rangeLabel(r, e.catalog)} ${r.session_date} ${r.evaluator_name}`.includes(
            term,
          )),
    );
  }, [e.records, e.catalog, q.students, search, status, studentId, month, q.links, q.membership]);
  return {
    records,
    search,
    setSearch,
    status,
    setStatus,
    studentId,
    setStudentId,
    month,
    setMonth,
  };
}
