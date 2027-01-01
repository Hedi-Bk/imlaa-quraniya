import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import * as Font from "expo-font";
import { useQuran } from "@/hooks/useQuran";
import { emitToast } from "@/shared/feedback";
import { dispatchPushNotifications } from "@/infrastructure/push/pushService";
import { mushafSource } from "@/constants/mushaf";
import {
  addEvaluationEvent,
  commitEvaluation,
  createEvaluation,
  evaluationGroups,
  eventId,
  importQaloun,
  loadCatalog,
  loadEvaluation,
  loadEvaluations,
  loadRevisions,
  mushafFontUri,
  undoEvaluationEvent,
  type EvaluationBundle,
  type EvaluationEvent,
  type EvaluationRecord,
  type EvaluationRevision,
  type EventKind,
  type MushafCatalog,
  type QuranAyah,
} from "@/features/evaluations/services/evaluationService";

type Mutation =
  | { type: "add"; event: EvaluationEvent }
  | { type: "undo"; id: string };
interface EvaluationContextValue {
  catalog: MushafCatalog | null;
  fontReady: boolean;
  catalogLoading: boolean;
  importing: boolean;
  busy: boolean;
  error: string;
  records: EvaluationRecord[];
  active: EvaluationBundle | null;
  events: EvaluationEvent[];
  revisions: EvaluationRevision[];
  pendingCount: number;
  correction: boolean;
  allowedGroupIds: string[];
  clearError: () => void;
  refresh: () => Promise<void>;
  reloadCatalog: () => Promise<void>;
  importMushaf: () => Promise<void>;
  create: (
    studentId: string,
    range: QuranAyah[],
    selectedSurahNumbers: number[],
    date: string,
    key: string,
  ) => Promise<boolean>;
  open: (id: string) => Promise<boolean>;
  close: () => void;
  mark: (ayahId: number, kind: EventKind) => void;
  undo: (id: string) => void;
  startCorrection: () => void;
  cancelCorrection: () => void;
  approve: (
    tajweed: string,
    reason: string,
    memorizationStatus: "mastered" | "retry",
  ) => Promise<boolean>;
  canEdit: (record: EvaluationRecord) => boolean;
}
export const EvaluationContext = createContext<
  EvaluationContextValue | undefined
>(undefined);
const message = (e: unknown) =>
  e instanceof Error ? e.message : "تعذرت عملية التقييم";
export function EvaluationProvider({ children }: { children: ReactNode }) {
  const q = useQuran();
  const [catalog, setCatalog] = useState<MushafCatalog | null>(null);
  const [fontReady, setFontReady] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [records, setRecords] = useState<EvaluationRecord[]>([]);
  const [active, setActive] = useState<EvaluationBundle | null>(null);
  const [revisions, setRevisions] = useState<EvaluationRevision[]>([]);
  const [pending, setPending] = useState<Mutation[]>([]);
  const [added, setAdded] = useState<EvaluationEvent[]>([]);
  const [undone, setUndone] = useState<string[]>([]);
  const [correction, setCorrection] = useState(false);
  const [allowedGroupIds, setAllowedGroupIds] = useState<string[]>([]);
  const activeRef = useRef<EvaluationBundle | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const generation = useRef(0);
  const pendingRef = useRef(0);
  const archiveRequest = useRef(0);
  const catalogRequest = useRef(0);
  const updateActive = useCallback((next: EvaluationBundle | null) => {
    activeRef.current = next;
    setActive(next);
  }, []);
  const canEdit = useCallback(
    (record: EvaluationRecord) =>
      !!q.membership &&
      (q.membership.role === "imam" ||
        (q.membership.role === "assistant" &&
          allowedGroupIds.includes(record.group_id) &&
          record.created_by === q.membership.user_id)),
    [q.membership, allowedGroupIds],
  );
  const refresh = useCallback(async () => {
    if (!q.membership) return;
    const gen = generation.current;
    const request = ++archiveRequest.current;
    try {
      const result = await loadEvaluations();
      if (gen === generation.current && request === archiveRequest.current)
        setRecords(result);
    } catch (e) {
      if (gen === generation.current && request === archiveRequest.current)
        setError(message(e));
    }
  }, [q.membership?.user_id, q.membership?.must_change_password]);
  const load = useCallback(async (id: string) => {
    const gen = generation.current;
    const request = ++catalogRequest.current;
    setCatalogLoading(true);
    setFontReady(false);
    setError("");
    try {
      const result = await loadCatalog(id);
      if (gen !== generation.current || request !== catalogRequest.current)
        return;
      setCatalog(result);
      try {
        await Font.loadAsync(mushafSource.fontFamily, {
          uri: mushafFontUri(result),
        });
      } catch {
        throw new Error(
          "تعذر تحميل UthmanicQaloun_V21.ttf. لن تُعرض الآيات بخط بديل؛ تحقق من الاتصال وأعد المحاولة.",
        );
      }
      if (gen === generation.current && request === catalogRequest.current)
        setFontReady(true);
    } catch (e) {
      if (gen === generation.current && request === catalogRequest.current)
        setError(message(e));
    } finally {
      if (gen === generation.current && request === catalogRequest.current)
        setCatalogLoading(false);
    }
  }, []);
  const reloadCatalog = useCallback(async () => {
    if (q.institution?.mushaf_edition_id)
      await load(q.institution.mushaf_edition_id);
  }, [q.institution?.mushaf_edition_id, load]);
  useEffect(() => {
    generation.current++;
    archiveRequest.current++;
    catalogRequest.current++;
    updateActive(null);
    setCatalog(null);
    setFontReady(false);
    setRecords([]);
    setPending([]);
    setAdded([]);
    setUndone([]);
    setCorrection(false);
    setAllowedGroupIds([]);
    setRevisions([]);
    setError("");
    setBusy(false);
    setImporting(false);
    setCatalogLoading(false);
    pendingRef.current = 0;
    const gen = generation.current;
    if (!q.membership) return;
    if (q.membership.role === "assistant")
      void evaluationGroups(q.membership.user_id)
        .then((ids) => {
          if (gen === generation.current) setAllowedGroupIds(ids);
        })
        .catch((e) => {
          if (gen === generation.current) setError(message(e));
        });
    void refresh();
    const timer = setInterval(() => void refresh(), 30000);
    return () => {
      generation.current++;
      clearInterval(timer);
    };
  }, [
    q.membership?.user_id,
    q.membership?.institution_id,
    q.membership?.must_change_password,
    refresh,
    updateActive,
  ]);
  useEffect(() => {
    if (q.membership && q.institution?.mushaf_edition_id)
      void load(q.institution.mushaf_edition_id);
  }, [
    q.institution?.mushaf_edition_id,
    q.membership?.user_id,
    q.membership?.must_change_password,
    load,
  ]);
  const importMushaf = useCallback(async () => {
    const gen = generation.current;
    setImporting(true);
    setError("");
    try {
      const id = await importQaloun();
      if (gen !== generation.current) return;
      await load(id);
      await q.refresh();
      emitToast("تم استيراد مصحف قالون بنجاح");
    } catch (e) {
      if (gen === generation.current) {
        setError(message(e));
        emitToast(message(e), "error");
      }
    } finally {
      if (gen === generation.current) setImporting(false);
    }
  }, [load, q.refresh]);
  const create = useCallback(
    async (
      studentId: string,
      range: QuranAyah[],
      selectedSurahNumbers: number[],
      date: string,
      key: string,
    ) => {
      if (!catalog || !fontReady || pendingRef.current) return false;
      const gen = generation.current;
      setBusy(true);
      setError("");
      try {
        const result = await createEvaluation(
          studentId,
          catalog,
          range,
          selectedSurahNumbers,
          date,
          key,
        );
        if (gen !== generation.current) return false;
        updateActive(result);
        setCorrection(false);
        setAdded([]);
        setUndone([]);
        setRevisions([]);
        void refresh();
        emitToast("تم إنشاء مسودة التقييم");
        return true;
      } catch (e) {
        if (gen === generation.current) {
          setError(message(e));
          emitToast(message(e), "error");
        }
        return false;
      } finally {
        if (gen === generation.current) setBusy(false);
      }
    },
    [catalog, fontReady, refresh, updateActive],
  );
  const open = useCallback(
    async (id: string) => {
      if (pendingRef.current) {
        setError("انتظر اكتمال حفظ الوقائع قبل فتح تقييم آخر");
        return false;
      }
      const gen = generation.current;
      setBusy(true);
      setError("");
      try {
        const result = await loadEvaluation(id);
        if (gen !== generation.current) return false;
        updateActive(result);
        setCorrection(false);
        setAdded([]);
        setUndone([]);
        setRevisions([]);
        if (catalog?.edition.id !== result.evaluation.edition_id)
          await load(result.evaluation.edition_id);
        if (canEdit(result.evaluation)) {
          const history = await loadRevisions(id);
          if (gen === generation.current) setRevisions(history);
        }
        return gen === generation.current;
      } catch (e) {
        if (gen === generation.current) setError(message(e));
        return false;
      } finally {
        if (gen === generation.current) setBusy(false);
      }
    },
    [catalog?.edition.id, canEdit, load, updateActive],
  );
  const enqueue = useCallback(
    (operation: Mutation) => {
      const eid = activeRef.current?.evaluation.id;
      if (!eid) return;
      const gen = generation.current;
      pendingRef.current++;
      setPending((items) => [...items, operation]);
      setError("");
      // Serialized writes preserve every tap, including repeated taps on the same verse. Render optimistically.
      queue.current = queue.current.then(async () => {
        if (gen !== generation.current) return;
        try {
          const current = activeRef.current;
          if (!current || current.evaluation.id !== eid)
            throw new Error("تغير التقييم المفتوح");
          const result =
            operation.type === "add"
              ? await addEvaluationEvent(current, operation.event)
              : await undoEvaluationEvent(current, operation.id);
          if (gen === generation.current) updateActive(result);
        } catch (e) {
          if (gen !== generation.current) return;
          // Resolve ambiguous network failures using the persisted state; never report an unsaved tap as saved.
          try {
            const stored = await loadEvaluation(eid);
            if (gen === generation.current) updateActive(stored);
          } catch {}
          if (gen === generation.current)
            setError(
              `${message(e)}. تحقق من الواقعة في السجل قبل إعادة الضغط.`,
            );
        } finally {
          if (gen === generation.current) {
            pendingRef.current = Math.max(0, pendingRef.current - 1);
            setPending((items) => items.filter((item) => item !== operation));
          }
        }
      });
    },
    [updateActive],
  );
  const events = useMemo(() => {
    const rows = [...(active?.events ?? [])];
    for (const item of pending) {
      if (item.type === "add" && !rows.some((e) => e.id === item.event.id))
        rows.push(item.event);
      if (item.type === "undo") {
        const index = rows.findIndex((e) => e.id === item.id);
        if (index >= 0) rows[index] = { ...rows[index], undone_at: "pending" };
      }
    }
    for (const item of added) rows.push(item);
    return rows.map((e) =>
      undone.includes(e.id) ? { ...e, undone_at: "correction" } : e,
    );
  }, [active, pending, added, undone]);
  const mark = useCallback(
    (ayahId: number, kind: EventKind) => {
      const current = activeRef.current;
      if (!current || !canEdit(current.evaluation) || !fontReady) return;
      const event: EvaluationEvent = {
        id: eventId(),
        evaluation_id: current.evaluation.id,
        ayah_id: ayahId,
        kind,
        actor_id: q.membership!.user_id,
        occurred_at: new Date().toISOString(),
        undone_at: null,
        undone_by: null,
      };
      if (correction) setAdded((items) => [...items, event]);
      else if (current.evaluation.status === "draft")
        enqueue({ type: "add", event });
    },
    [canEdit, correction, enqueue, fontReady, q.membership?.user_id],
  );
  const undo = useCallback(
    (id: string) => {
      if (!activeRef.current || !canEdit(activeRef.current.evaluation)) return;
      if (correction) {
        if (added.some((e) => e.id === id))
          setAdded((items) => items.filter((e) => e.id !== id));
        else
          setUndone((items) => (items.includes(id) ? items : [...items, id]));
      } else if (activeRef.current.evaluation.status === "draft")
        enqueue({ type: "undo", id });
    },
    [added, canEdit, correction, enqueue],
  );
  const close = useCallback(() => {
    if (pendingRef.current) {
      setError("انتظر اكتمال حفظ الوقائع");
      return;
    }
    updateActive(null);
    setCorrection(false);
    setAdded([]);
    setUndone([]);
    setRevisions([]);
  }, [updateActive]);
  const startCorrection = useCallback(() => {
    if (
      activeRef.current &&
      canEdit(activeRef.current.evaluation) &&
      activeRef.current.evaluation.status !== "draft"
    ) {
      setCorrection(true);
      setAdded([]);
      setUndone([]);
      setError("");
    }
  }, [canEdit]);
  const cancelCorrection = useCallback(() => {
    setCorrection(false);
    setAdded([]);
    setUndone([]);
  }, []);
  const approve = useCallback(
    async (
      tajweed: string,
      reason: string,
      memorizationStatus: "mastered" | "retry",
    ) => {
      const current = activeRef.current;
      if (!current || pendingRef.current) return false;
      const gen = generation.current;
      setBusy(true);
      setError("");
      try {
        const result = await commitEvaluation(
          current,
          tajweed,
          reason,
          correction ? added : [],
          correction ? undone : [],
          memorizationStatus,
        );
        if (gen !== generation.current) return false;
        let pushPending = false;
        if (result.notification_ids?.length) {
          try {
            const delivery = await dispatchPushNotifications(
              result.notification_ids,
            );
            pushPending = delivery.pending > 0;
          } catch {
            pushPending = true;
          }
        }
        updateActive(result);
        setCorrection(false);
        setAdded([]);
        setUndone([]);
        await Promise.all([refresh(), q.refresh()]);
        if (canEdit(result.evaluation)) {
          const history = await loadRevisions(result.evaluation.id);
          if (gen === generation.current) setRevisions(history);
        }
        emitToast(
          pushPending
            ? "تم اعتماد التقييم؛ حُفظت إشعارات الأولياء لإعادة المحاولة."
            : "تم اعتماد التقييم وحفظ النتيجة",
          pushPending ? "error" : "success",
        );
        return true;
      } catch (e) {
        if (gen === generation.current)
          setError(
            `${message(e)}. لم يتم تأكيد الاعتماد أو إرسال الإشعار؛ افتح الأرشيف للتحقق قبل إعادة المحاولة.`,
          );
        emitToast(message(e), "error");
        return false;
      } finally {
        if (gen === generation.current) setBusy(false);
      }
    },
    [added, canEdit, correction, q.refresh, refresh, undone, updateActive],
  );
  return (
    <EvaluationContext.Provider
      value={{
        catalog,
        fontReady,
        catalogLoading,
        importing,
        busy,
        error,
        records,
        active,
        events,
        revisions,
        pendingCount: pending.length,
        correction,
        allowedGroupIds,
        clearError: () => setError(""),
        refresh,
        reloadCatalog,
        importMushaf,
        create,
        open,
        close,
        mark,
        undo,
        startCorrection,
        cancelCorrection,
        approve,
        canEdit,
      }}
    >
      {children}
    </EvaluationContext.Provider>
  );
}
