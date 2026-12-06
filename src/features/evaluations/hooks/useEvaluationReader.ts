import { useCallback, useEffect, useMemo, useState } from "react";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import { scoreEvents, type EventKind } from "@/features/evaluations/services/evaluationService";
export function useEvaluationReader() {
  const e = useEvaluations();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    setIndex(0);
  }, [e.active?.evaluation.id]);
  const range = useMemo(() => {
    if (
      !e.active ||
      !e.catalog ||
      e.active.evaluation.edition_id !== e.catalog.edition.id
    )
      return [];
    const first = e.catalog.ayahs.find(
      (a) => a.source_id === e.active!.evaluation.start_ayah_id,
    );
    const last = e.catalog.ayahs.find(
      (a) => a.source_id === e.active!.evaluation.end_ayah_id,
    );
    return first && last
      ? e.catalog.ayahs.slice(first.ordinal - 1, last.ordinal)
      : [];
  }, [e.active?.evaluation.id, e.active?.evaluation.edition_id, e.catalog]);
  const totals = useMemo(
    () => scoreEvents(e.events, e.active?.evaluation.initial_score ?? 20),
    [e.events, e.active?.evaluation.initial_score],
  );
  const byAyah = useMemo(() => {
    const map = new Map<number, { warning: number; error: number }>();
    for (const event of e.events)
      if (!event.undone_at) {
        const count = map.get(event.ayah_id) ?? { warning: 0, error: 0 };
        count[event.kind]++;
        map.set(event.ayah_id, count);
      }
    return map;
  }, [e.events]);
  const select = useCallback(
    (value: number) => {
      setIndex(Math.max(0, Math.min(Math.max(0, range.length - 1), value)));
    },
    [range.length],
  );
  const next = useCallback(() => {
    setIndex((value) => Math.min(Math.max(0, range.length - 1), value + 1));
  }, [range.length]);
  const mark = useCallback(
    (value: number, kind: EventKind) => {
      const ayah = range[value];
      if (ayah) {
        setIndex(value);
        e.mark(ayah.source_id, kind);
      }
    },
    [e.mark, range],
  );
  const lastEvent = [...e.events].reverse().find((event) => !event.undone_at);
  return {
    range,
    index,
    current: range[index],
    select,
    next,
    mark,
    totals,
    byAyah,
    lastEvent,
    progress: range.length ? Math.round(((index + 1) / range.length) * 100) : 0,
  };
}
