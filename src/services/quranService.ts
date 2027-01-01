import { getSupabaseClient } from "@/infrastructure/supabase";
import type { Session } from "@supabase/supabase-js";
import { calculateMemorizationScore } from "@/shared/quran/scoreCalculator";
export interface Membership {
  user_id: string;
  institution_id: string;
  role: "imam" | "assistant" | "guardian";
  display_name: string;
  phone: string | null;
  must_change_password: boolean;
}
export interface Institution {
  id: string;
  name: string;
  phone: string;
  session_time: string;
  weekly_days: number[];
  summer_start: string | null;
  summer_end: string | null;
  consolidation_start: string | null;
  consolidation_end: string | null;
  mushaf_edition_id: string | null;
  evaluation_initial_score: number;
}
export interface Group {
  id: string;
  name: string;
  selected_surah_numbers: number[];
}
export interface SurahOption {
  number: number;
  name: string;
}
export interface Student {
  id: string;
  full_name: string;
  guardian_name: string;
  guardian_phone: string;
  age: number | null;
  group_id: string;
  archived: boolean;
  registered_on: string;
  institution_id: string;
}
export interface Lesson {
  id: string;
  group_id: string;
  session_date: string;
  status: string;
  approved_at: string | null;
}
export interface Attendance {
  session_id: string;
  student_id: string;
  absent: boolean;
}
export interface Program {
  id: string;
  group_id: string;
  session_date: string;
  material: string;
  notes: string;
}
export interface Notice {
  id: string;
  recipient_id: string | null;
  title: string;
  message: string;
  created_at: string;
  category: "attendance" | "evaluation" | "program" | "general";
  data: Record<string, unknown>;
  read_at: string | null;
}
export interface Competition {
  id: string;
  title: string;
  season: string;
  test_date: string;
  location: string;
  material: string;
  conditions: string;
}
export interface Note {
  id: string;
  student_id: string;
  body: string;
  category: string;
  visible_to_guardian: boolean;
  created_at: string;
}
export interface Link {
  guardian_id: string;
  student_id: string;
}
export interface Audit {
  id: string;
  action: string;
  created_at: string;
  actor_id: string;
}
export interface Assistant {
  user_id: string;
  display_name: string;
  phone: string | null;
  email: string | null;
  permissions: {
    can_manage_students: boolean;
    can_manage_attendance: boolean;
    can_manage_evaluations: boolean;
    can_add_notes: boolean;
    can_track_memorization: boolean;
    can_view_reports: boolean;
  };
  group_ids: string[];
}
export interface Snapshot {
  membership: Membership | null;
  institution: Institution | null;
  groups: Group[];
  students: Student[];
  sessions: Lesson[];
  attendance: Attendance[];
  programs: Program[];
  notices: Notice[];
  competitions: Competition[];
  notes: Note[];
  links: Link[];
  audit: Audit[];
  assistants: Assistant[];
  memorizedProgress: MemorizedProgress[];
}
export interface MemorizedSurahProgress {
  number: number;
  name: string;
  versesCount: number;
  memorized: boolean;
}
export interface MemorizedProgress {
  student_id: string;
  student_name: string;
  surahs: MemorizedSurahProgress[];
  memorizedVerses: number;
  totalVerses: number;
  scorePercentage: number;
}
export const emptySnapshot: Snapshot = {
  membership: null,
  institution: null,
  groups: [],
  students: [],
  sessions: [],
  attendance: [],
  programs: [],
  notices: [],
  competitions: [],
  notes: [],
  links: [],
  audit: [],
  assistants: [],
  memorizedProgress: [],
};
export const client = () => getSupabaseClient();
function check(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}
export function western(value: string) {
  return value
    .replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
    .replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)));
}
export function phoneNumber(raw: string) {
  const p = western(raw)
    .replace(/[\s()+-]/g, "")
    .replace(/^00216/, "")
    .replace(/^216(?=\d{8}$)/, "");
  if (!/^[2-9]\d{7}$/.test(p))
    throw new Error("أدخل رقمًا تونسيًا صحيحًا من 8 أرقام");
  return p;
}
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function validDate(value: string) {
  const s = western(value);
  const d = new Date(s + "T12:00:00");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(s) ||
    Number.isNaN(d.getTime()) ||
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` !==
      s
  )
    throw new Error("أدخل تاريخًا صحيحًا بصيغة YYYY-MM-DD");
  return s;
}
export function dateLabel(value: string) {
  const s = value.slice(0, 10).split("-");
  return s.length === 3 ? `${s[2]} / ${s[1]} / ${s[0]}` : value;
}
export function upcomingDays(days: number[]) {
  const items: { day: string; date: string }[] = [];
  const names = [
    "الأحد",
    "الاثنين",
    "الثلاثاء",
    "الأربعاء",
    "الخميس",
    "الجمعة",
    "السبت",
  ];
  for (let i = 0; i < 8; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    if (days.includes(d.getDay())) {
      items.push({
        day: names[d.getDay()],
        date: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`,
      });
      if (items.length === 2) break;
    }
  }
  return items;
}
export async function setupAvailable() {
  const { data, error } = await client().rpc("q_setup_available");
  check(error);
  return !!data;
}
export async function configure(name: string) {
  const { error } = await client().rpc("q_setup", {
    display_name: name.trim() || "الإمام الرئيسي",
  });
  check(error);
}
export async function signIn(
  identifier: string,
  password: string,
  imam: boolean,
) {
  const email = imam
    ? identifier.trim()
    : `${phoneNumber(identifier)}@guardians.istiqama.app`;
  const { error } = await client().auth.signInWithPassword({ email, password });
  if (error)
    throw new Error("تعذر الدخول. تحقق من بيانات الحساب أو تواصل مع الإمام.");
}
export async function register(email: string, password: string) {
  if (!/^\S+@\S+\.\S+$/.test(email))
    throw new Error("أدخل بريدًا إلكترونيًا صحيحًا");
  if (password.length < 8)
    throw new Error("كلمة السر يجب أن تحتوي على 8 أحرف على الأقل");
  const { data, error } = await client().auth.signUp({
    email: email.trim(),
    password,
  });
  check(error);
  return data.session;
}
export async function verify(email: string, token: string) {
  const { error } = await client().auth.verifyOtp({
    email: email.trim(),
    token: western(token),
    type: "signup",
  });
  check(error);
}
export async function signOut() {
  const { error } = await client().auth.signOut();
  check(error);
}
export async function changePassword(password: string) {
  if (password.length < 8) throw new Error("استخدم 8 أحرف على الأقل");
  const { error } = await client().auth.updateUser({ password });
  check(error);
  const result = await client().rpc("q_password_changed");
  check(result.error);
}
export async function loadSnapshot(userId: string): Promise<Snapshot> {
  const { data: m, error } = await client()
    .from("q_memberships")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  check(error);
  if (!m) return { ...emptySnapshot };
  const tables = [
    "q_institutions",
    "q_groups",
    "q_students",
    "q_sessions",
    "q_attendance",
    "q_programs",
    "q_notifications",
    "q_competitions",
    "q_notes",
    "q_guardian_links",
    "q_audit",
  ];
  const results = await Promise.all(
    tables.map((table) => {
      let q = client().from(table).select("*");
      if (
        table === "q_notifications" ||
        table === "q_notes" ||
        table === "q_audit"
      )
        q = q.order("created_at", { ascending: false });
      if (table === "q_groups") q = q.eq("archived", false);
      if (table === "q_sessions" || table === "q_programs")
        q = q.order("session_date", { ascending: false });
      return q;
    }),
  );
  results.forEach((r) => check(r.error));
  const data = results.map((r) => r.data ?? []);
  const { data: progressData, error: progressError } = await client().rpc(
    "q_memorized_progress",
  );
  check(progressError);
  const memorizedProgress = ((progressData ?? []) as {
    student_id: string;
    student_name: string;
    surahs: MemorizedSurahProgress[];
  }[]).map((item) => {
    const score = calculateMemorizationScore(
      item.surahs.map((surah) => ({
        number: surah.number,
        versesCount: surah.versesCount,
      })),
      item.surahs
        .filter((surah) => surah.memorized)
        .map((surah) => surah.number),
    );
    return { ...item, ...score };
  });
  const { data: assistantsData, error: assistantsError } = await client().rpc(
    "q_list_assistants",
  );
  check(assistantsError);
  return {
    membership: m as Membership,
    institution: (data[0][0] as Institution) ?? null,
    groups: data[1] as Group[],
    students: data[2] as Student[],
    sessions: data[3] as Lesson[],
    attendance: data[4] as Attendance[],
    programs: data[5] as Program[],
    notices: data[6] as Notice[],
    competitions: data[7] as Competition[],
    notes: data[8] as Note[],
    links: data[9] as Link[],
    audit: data[10] as Audit[],
    assistants: (assistantsData ?? []) as Assistant[],
    memorizedProgress,
  };
}
export async function saveStudent(
  values: Omit<Student, "id" | "registered_on">,
  id?: string,
) {
  if (
    !values.full_name.trim() ||
    !values.guardian_name.trim() ||
    !values.group_id
  )
    throw new Error("أكمل الاسم واسم الولي والمجموعة");
  const safe = {
    ...values,
    guardian_phone: phoneNumber(values.guardian_phone),
  };
  const q = id
    ? client().from("q_students").update(safe).eq("id", id)
    : client().from("q_students").insert(safe);
  const { error } = await q;
  check(error);
}
export async function addGroup(
  institutionId: string,
  name: string,
  selectedSurahNumbers: number[] = [],
) {
  if (!name.trim()) throw new Error("أدخل اسم الحلقة");
  const { error } = await client()
    .from("q_groups")
    .insert({
      institution_id: institutionId,
      name: name.trim(),
      selected_surah_numbers: selectedSurahNumbers,
    });
  check(error);
}
export async function updateGroup(
  id: string,
  name: string,
  selectedSurahNumbers: number[] = [],
) {
  if (!name.trim()) throw new Error("أدخل اسم الحلقة");
  const { error } = await client()
    .from("q_groups")
    .update({
      name: name.trim(),
      selected_surah_numbers: selectedSurahNumbers,
    })
    .eq("id", id);
  check(error);
}
export async function archiveGroup(id: string) {
  const { count, error: countError } = await client()
    .from("q_students")
    .select("id", { count: "exact", head: true })
    .eq("group_id", id)
    .eq("archived", false);
  check(countError);
  if (count) throw new Error("لا يمكن حذف حلقة تحتوي على تلاميذ نشطين");
  const { error } = await client()
    .from("q_groups")
    .update({ archived: true })
    .eq("id", id);
  check(error);
}
export async function listSurahs(): Promise<SurahOption[]> {
  const { data, error } = await client()
    .from("q_quran_surahs")
    .select("number,name")
    .order("number", { ascending: true });
  check(error);
  return (data ?? []) as SurahOption[];
}
export async function approveAttendance(
  groupId: string,
  date: string,
  absent: string[],
): Promise<string[]> {
  const { data, error } = await client().rpc("q_approve_attendance", {
    gid: groupId,
    day: validDate(date),
    absent_ids: absent,
  });
  if (error?.code === "23505")
    throw new Error("هذه الحصة معتمدة سابقًا. لن يُكرر الحضور أو الإشعار.");
  check(error);
  return (data ?? []) as string[];
}
export async function publishProgram(
  groupId: string,
  date: string,
  material: string,
  notes: string,
) {
  const { error } = await client().rpc("q_publish_program", {
    gid: groupId,
    day: validDate(date),
    content: material.trim(),
    remark: notes.trim(),
  });
  check(error);
}
export async function saveSettings(id: string, values: Partial<Institution>) {
  const payload: Partial<Institution> = { ...values };
  if (payload.phone) payload.phone = phoneNumber(payload.phone);
  if (payload.name !== undefined && !payload.name.trim())
    throw new Error("اسم المؤسسة مطلوب");
  for (const k of [
    "summer_start",
    "summer_end",
    "consolidation_start",
    "consolidation_end",
  ] as const)
    if (payload[k]) validDate(payload[k]!);
  for (const k of [
    "summer_start",
    "summer_end",
    "consolidation_start",
    "consolidation_end",
  ] as const) {
    if (payload[k] === "") payload[k] = null;
  }
  if (
    payload.summer_start &&
    payload.summer_end &&
    payload.summer_start > payload.summer_end
  )
    throw new Error("نهاية دورة الحفظ تسبق بدايتها");
  if (
    payload.consolidation_start &&
    payload.consolidation_end &&
    payload.consolidation_start > payload.consolidation_end
  )
    throw new Error("نهاية دورة التثبيت تسبق بدايتها");
  const { error } = await client()
    .from("q_institutions")
    .update(payload)
    .eq("id", id);
  check(error);
}
export async function saveMembershipName(userId: string, displayName: string) {
  const name = displayName.trim();
  if (!name) throw new Error("اسم الإمام مطلوب");
  const { error } = await client()
    .from("q_memberships")
    .update({ display_name: name })
    .eq("user_id", userId);
  check(error);
}
export async function saveCompetition(
  values: Omit<Competition, "id">,
  institutionId: string,
  userId: string,
) {
  validDate(values.test_date);
  if (
    !values.title.trim() ||
    !values.material.trim() ||
    !values.location.trim()
  )
    throw new Error("أكمل اسم المسابقة والمادة والمكان");
  const { error } = await client()
    .from("q_competitions")
    .insert({ ...values, institution_id: institutionId, created_by: userId });
  check(error);
}
export async function addNote(
  student: Student,
  body: string,
  category: string,
  visible: boolean,
  userId: string,
) {
  if (!body.trim()) throw new Error("اكتب الملاحظة أولًا");
  const { error } = await client()
    .from("q_notes")
    .insert({
      institution_id: student.institution_id,
      student_id: student.id,
      body: body.trim(),
      category,
      visible_to_guardian: visible,
      created_by: userId,
    });
  check(error);
}
export async function guardianAction(
  studentId: string,
  password: string,
  reset = false,
) {
  if (password.length < 8)
    throw new Error("كلمة السر المؤقتة يجب أن تحتوي على 8 أحرف على الأقل");
  const { data, error } = await client().functions.invoke("guardian-access", {
    body: { studentId, password, reset },
  });
  if (error) {
    let message = "تعذر إنشاء حساب الولي. لم يتم تأكيد العملية.";
    if ("context" in error) {
      try {
        const body = await (error as any).context.json();
        message = body.error ?? message;
      } catch {}
    }
    throw new Error(message);
  }
  if (!data?.ok) throw new Error(data?.error || "تعذرت العملية");
  return data as { ok: boolean; reused: boolean };
}
export async function createAssistant(values: {
  email: string;
  password: string;
  displayName: string;
}) {
  if (!/^\S+@\S+\.\S+$/.test(values.email.trim()))
    throw new Error("أدخل بريدًا إلكترونيًا صحيحًا");
  if (values.password.length < 8)
    throw new Error("كلمة السر يجب أن تحتوي على 8 أحرف على الأقل");
  const { data, error } = await client().functions.invoke("assistant-access", {
    body: { action: "create", ...values },
  });
  if (error) throw new Error("تعذر إنشاء حساب الإمام المساعد");
  if (!data?.ok) throw new Error(data?.error || "تعذرت العملية");
}
export async function updateAssistant(
  userId: string,
  values: { email: string; password: string; displayName: string },
) {
  if (!values.displayName.trim()) throw new Error("اسم الإمام المساعد مطلوب");
  if (!/^\S+@\S+\.\S+$/.test(values.email.trim()))
    throw new Error("أدخل بريدًا إلكترونيًا صحيحًا");
  if (values.password && values.password.length < 8)
    throw new Error("كلمة السر يجب أن تحتوي على 8 أحرف على الأقل");
  const { data, error } = await client().functions.invoke("assistant-access", {
    body: { action: "update", userId, ...values },
  });
  if (error) throw new Error("تعذر تعديل حساب الإمام المساعد");
  if (!data?.ok) throw new Error(data?.error || "تعذرت العملية");
}
export async function deleteAssistant(userId: string) {
  const { data, error } = await client().functions.invoke("assistant-access", {
    body: { action: "delete", userId },
  });
  if (error) throw new Error("تعذر حذف حساب الإمام المساعد");
  if (!data?.ok) throw new Error(data?.error || "تعذرت العملية");
}
export async function saveAssistantPermissions(
  userId: string,
  permissions: Assistant["permissions"],
  groupIds: string[],
) {
  const { error } = await client().rpc("q_set_assistant_permissions", {
    target_user: userId,
    permissions,
    group_ids: groupIds,
  });
  check(error);
}
export type { Session };
