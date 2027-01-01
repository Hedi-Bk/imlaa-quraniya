import { useEffect, useMemo, useState } from "react";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import { scoreEvents } from "@/features/evaluations/services/evaluationService";
import { western } from "@/services/quranService";
export function useEvaluationReview() {
  const e = useEvaluations();
  const [tajweed, setTajweed] = useState("");
  const [reason, setReason] = useState("");
  const [memorizationStatus, setMemorizationStatus] = useState<
    "mastered" | "retry" | ""
  >("");
  useEffect(() => {
    setTajweed(
      e.active?.evaluation.tajweed_score === null ||
        e.active?.evaluation.tajweed_score === undefined
        ? ""
        : String(e.active.evaluation.tajweed_score),
    );
    setReason("");
    setMemorizationStatus(e.active?.evaluation.memorization_status ?? "");
  }, [e.active?.evaluation.id, e.correction]);
  const totals = useMemo(
    () => scoreEvents(e.events, e.active?.evaluation.initial_score ?? 20),
    [e.events, e.active?.evaluation.initial_score],
  );
  return {
    tajweed,
    setTajweed: (value: string) => setTajweed(western(value)),
    reason,
    setReason,
    memorizationStatus,
    setMemorizationStatus,
    totals,
  };
}
