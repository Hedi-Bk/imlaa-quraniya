import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/hooks/useEvaluations";
import {
  eventId,
  numeric,
  resolveRange,
  type RangeValues,
} from "@/services/evaluationService";
import { saveSettings, today, western } from "@/services/quranService";

export function useEvaluationSetup() {
  const q = useQuran();
  const e = useEvaluations();
  const [studentId, setStudentId] = useState("");
  const [date, setDate] = useState(today());
  const [values, setValues] = useState<RangeValues>({
    mode: "ayahs",
    startSurah: 1,
    startAyah: "1",
    endSurah: 1,
    endAyah: "7",
    startPage: "1",
    pageLength: "1",
  });
  const [initialScore, setInitialScore] = useState("20");
  const [error, setError] = useState("");
  const key = useRef("");
  const students = useMemo(
    () =>
      q.students.filter(
        (s) =>
          !s.archived &&
          (q.membership?.role === "imam" ||
            e.allowedGroupIds.includes(s.group_id)),
      ),
    [q.students, q.membership?.role, e.allowedGroupIds],
  );
  useEffect(() => {
    if (!students.some((s) => s.id === studentId))
      setStudentId(students[0]?.id ?? "");
  }, [students, studentId]);
  useEffect(() => {
    setInitialScore(String(q.institution?.evaluation_initial_score ?? 20));
  }, [q.institution?.evaluation_initial_score]);
  const update = useCallback((next: Partial<RangeValues>) => {
    const safe = { ...next };
    for (const field of [
      "startAyah",
      "endAyah",
      "startPage",
      "pageLength",
    ] as const)
      if (typeof safe[field] === "string") safe[field] = western(safe[field]!);
    setValues((v) => ({ ...v, ...safe }));
    setError("");
    key.current = "";
  }, []);
  const preview = useMemo(() => {
    if (!e.catalog) return { range: [], error: "" };
    try {
      return { range: resolveRange(e.catalog, values), error: "" };
    } catch (err) {
      return {
        range: [],
        error: err instanceof Error ? err.message : "مقطع غير صحيح",
      };
    }
  }, [e.catalog, values]);
  const start = useCallback(async () => {
    setError("");
    if (!studentId) {
      setError("اختر تلميذًا نشطًا من مجموعاتك المسموح بها");
      return false;
    }
    if (!preview.range.length) {
      setError(preview.error || "حدد مادة التقييم");
      return false;
    }
    if (!key.current) key.current = eventId();
    const ok = await e.create(studentId, preview.range, date, key.current);
    if (ok) key.current = "";
    return ok;
  }, [studentId, preview, date, e.create]);
  const saveInitialScore = useCallback(async () => {
    if (!q.institution || q.membership?.role !== "imam") return;
    try {
      const score = numeric(initialScore, "درجة البداية", 20);
      setError("");
      await q.run(() =>
        saveSettings(q.institution!.id, { evaluation_initial_score: score }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "درجة غير صحيحة");
    }
  }, [initialScore, q.institution, q.membership?.role, q.run]);
  return {
    students,
    studentId,
    setStudentId: (id: string) => {
      key.current = "";
      setStudentId(id);
    },
    date,
    setDate: (day: string) => {
      key.current = "";
      setDate(western(day));
    },
    values,
    update,
    preview,
    error,
    initialScore,
    setInitialScore: (value: string) => setInitialScore(western(value)),
    saveInitialScore,
    start,
  };
}
