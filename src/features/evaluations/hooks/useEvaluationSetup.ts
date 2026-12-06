import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import {
  eventId,
  numeric,
  type RangeValues,
} from "@/features/evaluations/services/evaluationService";
import { saveSettings, today, western } from "@/services/quranService";

export function useEvaluationSetup() {
  const q = useQuran();
  const e = useEvaluations();
  const [studentId, setStudentId] = useState("");
  const [selectedSurahs, setSelectedSurahs] = useState<number[]>([]);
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
  const student = students.find((s) => s.id === studentId);
  const group = q.groups.find((item) => item.id === student?.group_id);
  const allowedSurahs = group?.selected_surah_numbers ?? [];
  useEffect(() => {
    setSelectedSurahs((current) =>
      current.filter((number) => allowedSurahs.includes(number)),
    );
  }, [studentId, allowedSurahs.join(",")]);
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
    if (!selectedSurahs.length)
      return { range: [], error: "اختر سورة واحدة على الأقل من برنامج الحلقة" };
    try {
      const range = e.catalog.ayahs.filter((ayah) =>
        selectedSurahs.includes(ayah.surah_number),
      );
      if (!range.length) throw new Error("السور المختارة غير موجودة في مصحف قالون");
      return { range, error: "" };
    } catch (err) {
      return {
        range: [],
        error: err instanceof Error ? err.message : "مقطع غير صحيح",
      };
    }
  }, [e.catalog, selectedSurahs]);
  const start = useCallback(async () => {
    setError("");
    if (!studentId) {
      setError("اختر تلميذًا نشطًا من مجموعاتك المسموح بها");
      return false;
    }
    if (!selectedSurahs.length || !preview.range.length) {
      setError(preview.error || "حدد مادة التقييم");
      return false;
    }
    if (!key.current) key.current = eventId();
    const ok = await e.create(
      studentId,
      preview.range,
      selectedSurahs,
      date,
      key.current,
    );
    if (ok) key.current = "";
    return ok;
  }, [studentId, selectedSurahs, preview, date, e.create]);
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
    selectedSurahs,
    setSelectedSurahs,
    allowedSurahs,
    update,
    preview,
    error,
    initialScore,
    setInitialScore: (value: string) => setInitialScore(western(value)),
    saveInitialScore,
    start,
  };
}
