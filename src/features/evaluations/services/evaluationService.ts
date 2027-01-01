import { FunctionsHttpError } from "@supabase/supabase-js";
import * as Crypto from "expo-crypto";
import { getSupabaseClient } from "@/infrastructure/supabase";
import { validDate, western } from "@/services/quranService";
import { mushafSource } from "@/constants/mushaf";

export interface MushafEdition {
  id: string;
  source_id: number;
  source_url: string;
  name: string;
  description: string;
  font_url: string;
  font_storage_path: string;
  font_sha256: string;
  bismillah: string;
  page_count: number;
  ayah_count: number;
  surah_count: number;
  imported_at: string;
  ready: boolean;
}
export interface QuranSurah {
  number: number;
  name: string;
  ayah_count: number;
  first_page: number;
  last_page: number;
}
export interface QuranAyah {
  source_id: number;
  surah_number: number;
  number: number;
  ordinal: number;
  page: number;
  juz: number;
  hizb: number;
  text: string;
}
export interface MushafCatalog {
  edition: MushafEdition;
  surahs: QuranSurah[];
  ayahs: QuranAyah[];
}
export type EventKind = "warning" | "error";
export interface EvaluationEvent {
  id: string;
  evaluation_id: string;
  ayah_id: number;
  kind: EventKind;
  actor_id: string;
  occurred_at: string;
  undone_at: string | null;
  undone_by: string | null;
}
export interface EvaluationRecord {
  id: string;
  student_id: string;
  group_id: string;
  institution_id: string;
  edition_id: string;
  start_ayah_id: number;
  end_ayah_id: number;
  session_date: string;
  initial_score: number;
  warning_deduction: number;
  error_deduction: number;
  memorization_score: number | null;
  tajweed_score: number | null;
  warning_count: number;
  error_count: number;
  status: "draft" | "approved" | "amended";
  revision: number;
  created_by: string;
  updated_by: string;
  updated_by_name: string;
  evaluator_name: string;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
  change_reason: string | null;
  selected_surah_numbers: number[];
  memorization_status: "mastered" | "retry" | null;
}
export interface EvaluationBundle {
  evaluation: EvaluationRecord;
  events: EvaluationEvent[];
  notification_ids?: string[];
}
export interface EvaluationRevision {
  id: string;
  revision: number;
  actor_id: string;
  actor_name: string;
  reason: string;
  created_at: string;
  previous_result: EvaluationBundle;
}
export interface RangeValues {
  mode: "ayahs" | "pages";
  startSurah: number;
  startAyah: string;
  endSurah: number;
  endAyah: string;
  startPage: string;
  pageLength: string;
}
const client = () => getSupabaseClient();
function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}
export function eventId() {
  return Crypto.randomUUID();
}
export function numeric(
  value: string,
  label: string,
  max: number,
  integer = false,
) {
  const safe = western(value).trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(safe))
    throw new Error(`${label}: أدخل رقمًا صحيحًا`);
  const number = Number(safe);
  if (
    !Number.isFinite(number) ||
    number < 0 ||
    number > max ||
    (integer && !Number.isInteger(number))
  )
    throw new Error(`${label}: القيمة خارج النطاق`);
  return number;
}
export function scoreEvents(events: EvaluationEvent[], initial: number) {
  const active = events.filter((e) => !e.undone_at);
  const warnings = active.filter((e) => e.kind === "warning").length;
  const errors = active.filter((e) => e.kind === "error").length;
  // Calculate in quarter-point units; do not combine memorization and tajweed.
  const deduction = (warnings + errors * 2) / 4;
  return {
    warnings,
    errors,
    deduction,
    score: Math.max(
      0,
      Math.min(20, Math.round(Number(initial) * 100 - deduction * 100) / 100),
    ),
  };
}
export function resolveRange(
  catalog: MushafCatalog,
  values: RangeValues,
): QuranAyah[] {
  const { ayahs, edition } = catalog;
  let first: QuranAyah | undefined;
  let last: QuranAyah | undefined;
  if (values.mode === "ayahs") {
    const start = numeric(values.startAyah, "آية البداية", 1000, true);
    const end = numeric(values.endAyah, "آية النهاية", 1000, true);
    first = ayahs.find(
      (a) => a.surah_number === values.startSurah && a.number === start,
    );
    last = ayahs.find(
      (a) => a.surah_number === values.endSurah && a.number === end,
    );
  } else {
    const page = numeric(
      values.startPage,
      "صفحة البداية",
      edition.page_count,
      true,
    );
    const length = numeric(
      values.pageLength,
      "عدد الصفحات",
      edition.page_count,
    );
    if (page < 1 || length <= 0)
      throw new Error("صفحة البداية وعدد الصفحات يجب أن يكونا أكبر من 0");
    const finalPage = page + Math.ceil(length) - 1;
    if (finalPage > edition.page_count)
      throw new Error("المقطع يتجاوز آخر صفحة من مصحف المصدر");
    first = ayahs.find((a) => a.page === page);
    const pageAyahs = ayahs.filter((a) => a.page === finalPage);
    if (Number.isInteger(length)) last = pageAyahs[pageAyahs.length - 1];
    else {
      // Quranpedia provides verse-page boundaries, not line geometry. Never fabricate a half-page boundary.
      const end = numeric(
        values.endAyah,
        "آية نهاية الجزء من الصفحة",
        1000,
        true,
      );
      last = pageAyahs.find(
        (a) => a.surah_number === values.endSurah && a.number === end,
      );
      if (!last)
        throw new Error(
          `اختر آية نهاية من الصفحة ${finalPage} لتحديد الجزء المطلوب بدقة`,
        );
    }
  }
  if (!first || !last || last.ordinal < first.ordinal)
    throw new Error("اختر بداية ونهاية صحيحتين وفق ترقيم قالون في المصدر");
  return ayahs.slice(first.ordinal - 1, last.ordinal);
}
export function rangeLabel(
  record: EvaluationRecord,
  catalog: MushafCatalog | null,
) {
  if (!catalog || catalog.edition.id !== record.edition_id)
    return "مقطع من مصحف قالون · الإصدار المحفوظ";
  const first = catalog.ayahs.find((a) => a.source_id === record.start_ayah_id);
  const last = catalog.ayahs.find((a) => a.source_id === record.end_ayah_id);
  if (!first || !last) return "مقطع من مصحف قالون";
  const name = (n: number) =>
    catalog.surahs.find((s) => s.number === n)?.name ?? `سورة ${n}`;
  return `${name(first.surah_number)} ${first.number} ← ${name(last.surah_number)} ${last.number} · ص ${first.page}–${last.page}`;
}
export async function importQaloun() {
  const { data, error } = await client().functions.invoke("import-qaloun", {
    body: {},
  });
  if (error) {
    let message = error.message;
    if (error instanceof FunctionsHttpError) {
      try {
        const text = await error.context.text();
        const result = JSON.parse(text);
        message = result.error ?? text;
      } catch {
        message = "تعذر استيراد المصحف. راجع سجلات وظيفة import-qaloun.";
      }
    }
    throw new Error(message);
  }
  if (!data?.ok || !data.editionId)
    throw new Error("لم يؤكد الخادم اكتمال استيراد المصحف");
  return data.editionId as string;
}
export async function loadCatalog(editionId: string): Promise<MushafCatalog> {
  const { data: edition, error } = await client()
    .from("q_mushaf_editions")
    .select("*")
    .eq("id", editionId)
    .single();
  check(error);
  if (
    !edition?.ready ||
    edition.source_id !== 7 ||
    edition.source_url !== mushafSource.apiUrl ||
    edition.font_url !== mushafSource.fontUrl
  )
    throw new Error(
      "إصدار المصحف لا يطابق Quranpedia رقم 7 أو لم يكتمل استيراده",
    );
  if (
    !/^[a-f0-9]{64}$/.test(edition.font_sha256 ?? "") ||
    !new RegExp(
      `^qaloun/${edition.font_sha256}/UthmanicQaloun(?:-v-3\\.0)?\\.(?:ttf|woff|woff2)$`,
    ).test(edition.font_storage_path ?? "")
  )
    throw new Error("لم يتحقق حفظ ملف خط قالون الأصلي");
  const surahResult = await client()
    .from("q_quran_surahs")
    .select("number,name,ayah_count,first_page,last_page")
    .eq("edition_id", editionId)
    .order("number");
  check(surahResult.error);
  const ayahs: QuranAyah[] = [];
  const chunks = Math.ceil(edition.ayah_count / 500);
  for (let i = 0; i < chunks; i += 4) {
    const results = await Promise.all(
      Array.from({ length: Math.min(4, chunks - i) }, (_, offset) => {
        const from = (i + offset) * 500;
        return client()
          .from("q_quran_ayahs")
          .select("source_id,surah_number,number,ordinal,page,juz,hizb,text")
          .eq("edition_id", editionId)
          .order("ordinal")
          .range(from, from + 499);
      }),
    );
    for (const result of results) {
      check(result.error);
      ayahs.push(...((result.data ?? []) as QuranAyah[]));
    }
  }
  if (
    ayahs.length !== edition.ayah_count ||
    surahResult.data?.length !== 114 ||
    ayahs.some((a, i) => a.ordinal !== i + 1)
  )
    throw new Error(
      "لم تُحمّل جميع آيات المصحف. أعد المحاولة؛ لن يُستخدم نص جزئي.",
    );
  return {
    edition: edition as MushafEdition,
    surahs: surahResult.data as QuranSurah[],
    ayahs,
  };
}
export function mushafFontUri(catalog: MushafCatalog) {
  return client()
    .storage.from("quran-fonts")
    .getPublicUrl(catalog.edition.font_storage_path).data.publicUrl;
}
export async function evaluationGroups(userId: string) {
  const { data, error } = await client()
    .from("q_assignments")
    .select("group_id")
    .eq("user_id", userId)
    .eq("evaluation", true);
  check(error);
  return (data ?? []).map((a) => a.group_id as string);
}
export async function loadEvaluations() {
  const byId = new Map<string, EvaluationRecord>();
  for (let from = 0; ; from += 200) {
    const { data, error } = await client()
      .rpc("q_visible_evaluations")
      .range(from, from + 199);
    check(error);
    for (const record of (data ?? []) as EvaluationRecord[]) {
      byId.set(record.id, record);
    }
    if (!data || data.length < 200) break;
  }
  for (let from = 0; ; from += 200) {
    const { data, error } = await client()
      .from("q_evaluations")
      .select("*")
      .order("session_date", { ascending: false })
      .range(from, from + 199);
    check(error);
    for (const record of (data ?? []) as EvaluationRecord[]) {
      if (!byId.has(record.id)) byId.set(record.id, record);
    }
    if (!data || data.length < 200) break;
  }
  return Array.from(byId.values()).sort((a, b) =>
    b.session_date.localeCompare(a.session_date),
  );
}
export async function loadEvaluation(id: string): Promise<EvaluationBundle> {
  const { data, error } = await client().rpc("q_evaluation_bundle", {
    eid: id,
  });
  check(error);
  if (!data?.evaluation || !Array.isArray(data.events))
    throw new Error("تعذر تحميل تفاصيل التقييم");
  return data as EvaluationBundle;
}
export async function createEvaluation(
  studentId: string,
  catalog: MushafCatalog,
  range: QuranAyah[],
  selectedSurahNumbers: number[],
  date: string,
  key: string,
): Promise<EvaluationBundle> {
  if (!range.length) throw new Error("حدد مادة التقييم");
  const { data, error } = await client().rpc("q_create_evaluation", {
    sid: studentId,
    mid: catalog.edition.id,
    first_ayah: range[0].source_id,
    last_ayah: range[range.length - 1].source_id,
    surahs: selectedSurahNumbers,
    day: validDate(date),
    key,
  });
  check(error);
  return data as EvaluationBundle;
}
export async function addEvaluationEvent(
  bundle: EvaluationBundle,
  event: EvaluationEvent,
): Promise<EvaluationBundle> {
  const { data, error } = await client().rpc("q_add_evaluation_event", {
    eid: bundle.evaluation.id,
    event_key: event.id,
    ayah: event.ayah_id,
    event_kind: event.kind,
    expected_revision: bundle.evaluation.revision,
  });
  check(error);
  return data as EvaluationBundle;
}
export async function undoEvaluationEvent(
  bundle: EvaluationBundle,
  eventKey: string,
): Promise<EvaluationBundle> {
  const { data, error } = await client().rpc("q_undo_evaluation_event", {
    eid: bundle.evaluation.id,
    event_key: eventKey,
    expected_revision: bundle.evaluation.revision,
  });
  check(error);
  return data as EvaluationBundle;
}
export async function commitEvaluation(
  bundle: EvaluationBundle,
  tajweed: string,
  reason = "",
  added: EvaluationEvent[] = [],
  undone: string[] = [],
  memorizationStatus: "mastered" | "retry",
): Promise<EvaluationBundle> {
  const score = numeric(tajweed, "درجة التجويد", 20);
  const { data, error } = await client().rpc("q_commit_evaluation", {
    eid: bundle.evaluation.id,
    expected_revision: bundle.evaluation.revision,
    tajweed: score,
    reason: reason.trim(),
    added_events: added.map((e) => ({
      id: e.id,
      ayah_id: e.ayah_id,
      kind: e.kind,
    })),
    undone_ids: undone,
    memorization_status: memorizationStatus,
  });
  check(error);
  return data as EvaluationBundle;
}
export async function loadRevisions(id: string) {
  const { data, error } = await client()
    .from("q_evaluation_revisions")
    .select("*")
    .eq("evaluation_id", id)
    .order("created_at", { ascending: false });
  check(error);
  return (data ?? []) as EvaluationRevision[];
}
