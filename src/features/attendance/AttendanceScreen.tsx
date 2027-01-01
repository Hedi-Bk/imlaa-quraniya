import { useState, useEffect, useMemo } from "react";
import { View, FlatList, Pressable, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Screen } from "@/components/layout/Screen";
import {
  Copy,
  Button,
  Field,
  Card,
  Empty,
  Section,
} from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import { emitToast, useAlert } from "@/shared/feedback";
import { approveAttendance, today, dateLabel } from "@/services/quranService";
import { dispatchPushNotifications } from "@/infrastructure/push/pushService";
import { theme as t } from "@/constants/theme";
export function AttendanceScreen() {
  const q = useQuran();
  const { showAlert } = useAlert();
  const [groupId, setGroupId] = useState("");
  const [date, setDate] = useState(today());
  const [absent, setAbsent] = useState<string[]>([]);
  const [history, setHistory] = useState(false);
  const parent = q.membership?.role === "guardian";
  const gid = groupId || q.groups[0]?.id || "";
  const [parentStudentId, setParentStudentId] = useState("all");
  const [parentDate, setParentDate] = useState("all");
  useEffect(() => setAbsent([]), [gid, date]);
  const approved = q.sessions.find(
    (s) =>
      s.group_id === gid && s.session_date === date && s.status === "approved",
  );
  const students = useMemo(
    () => q.students.filter((s) => !s.archived && s.group_id === gid),
    [q.students, gid],
  );
  const records = q.attendance.filter((a) =>
    q.sessions.some((s) => s.id === a.session_id && s.status === "approved"),
  );
  const linkedStudentIds = useMemo(
    () =>
      new Set(
        q.links
          .filter((link) => link.guardian_id === q.membership?.user_id)
          .map((link) => link.student_id),
      ),
    [q.links, q.membership?.user_id],
  );
  const parentStudents = useMemo(
    () =>
      q.students.filter(
        (student) => !student.archived && linkedStudentIds.has(student.id),
      ),
    [q.students, linkedStudentIds],
  );
  const parentRecords = useMemo(() => {
    const linkedSessions = q.sessions.filter(
      (session) =>
        session.status === "approved" &&
        (parentDate === "all" || session.session_date === parentDate),
    );
    return records.filter(
      (record) =>
        linkedStudentIds.has(record.student_id) &&
        (parentStudentId === "all" ||
          record.student_id === parentStudentId) &&
        linkedSessions.some((session) => session.id === record.session_id),
    );
  }, [
    records,
    q.sessions,
    linkedStudentIds,
    parentStudentId,
    parentDate,
  ]);
  const parentDates = useMemo(
    () =>
      Array.from(
        new Set(
          q.sessions
            .filter((session) => session.status === "approved")
            .map((session) => session.session_date),
        ),
      ).sort((a, b) => b.localeCompare(a)),
    [q.sessions],
  );
  const visibleHistory = parent || history;
  const historyData = parent ? parentRecords : records;
  return (
    <Screen
      title="الحضور والغياب"
      subtitle="الحضور يُحتسب بعد اعتماد الحصة فقط"
      scroll={false}
    >
      <FlatList
        data={visibleHistory ? historyData : students}
        keyExtractor={(item: any) =>
          visibleHistory ? `${item.session_id}:${item.student_id}` : item.id
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            {!parent ? (
              <>
                <View style={styles.modes}>
                  <Button
                    compact
                    tone={!history ? "primary" : "secondary"}
                    label="تسجيل الحصة"
                    onPress={() => setHistory(false)}
                  />
                  <Button
                    compact
                    tone={history ? "primary" : "secondary"}
                    label="الأرشيف"
                    onPress={() => setHistory(true)}
                  />
                </View>
                {!history ? (
                  <>
                    <Copy bold>الحلقة</Copy>
                    <View style={styles.chipWrap}>
                      <FlatList
                        horizontal
                        data={q.groups}
                        keyExtractor={(g) => g.id}
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.chips}
                        renderItem={({ item }) => (
                          <Pressable
                            onPress={() => setGroupId(item.id)}
                            style={({ pressed }) => [
                              styles.chip,
                              gid === item.id ? styles.active : null,
                              { opacity: pressed ? 0.6 : 1 },
                            ]}
                          >
                            <Copy
                              color={
                                gid === item.id
                                  ? t.colors.surface
                                  : t.colors.brown
                              }
                            >
                              {item.name}
                            </Copy>
                          </Pressable>
                        )}
                      />
                    </View>
                    <Field
                      label="تاريخ الحصة"
                      value={date}
                      onChangeText={setDate}
                      placeholder="YYYY-MM-DD"
                      style={styles.ltr}
                    />
                    <Card>
                      <View style={styles.status}>
                        <Feather
                          name={approved ? "check-circle" : "edit-3"}
                          size={23}
                          color={approved ? t.colors.success : t.colors.primary}
                        />
                        <Copy
                          bold
                          color={approved ? t.colors.success : t.colors.primary}
                        >
                          {approved
                            ? "الحصة معتمدة"
                            : "قيد التسجيل · غير محتسبة"}
                        </Copy>
                      </View>
                      <Copy color={t.colors.subtle}>
                        {approved
                          ? "سُجلت الحصة وحُفظ الحضور. لن يُكرر الاعتماد."
                          : "الجميع حاضر افتراضيًا. اضغط «غائب» على من لم يحضر، ثم اعتمد الحصة."}
                      </Copy>
                      {!approved ? (
                        <Button
                          label={`اعتماد الحضور · ${students.length - absent.length} حاضر / ${absent.length} غائب`}
                          icon="check-circle"
                          disabled={!students.length}
                          loading={q.busy}
                          onPress={() =>
                            showAlert(
                              "اعتماد الحضور",
                              "ستُحفظ الحصة وتُرسل إشعارات الحضور والغياب إلى أولياء التلاميذ المرتبطين.",
                              [
                                { text: "مراجعة", style: "cancel" },
                                {
                                  text: "اعتماد",
                                  onPress: () => {
                                    void (async () => {
                                      let notificationIds: string[] = [];
                                      const saved = await q.run(async () => {
                                        notificationIds =
                                          await approveAttendance(
                                            gid,
                                            date,
                                            absent,
                                          );
                                      });
                                      if (!saved || !notificationIds.length)
                                        return;
                                      try {
                                        const result =
                                          await dispatchPushNotifications(
                                            notificationIds,
                                          );
                                        if (result.pending)
                                          emitToast(
                                            "تم اعتماد الحضور؛ حُفظت بعض الإشعارات لإعادة المحاولة عند توفر جهاز الولي.",
                                            "error",
                                          );
                                      } catch {
                                        emitToast(
                                          "تم اعتماد الحضور، لكن تعذر بدء الإشعار الفوري. بقيت الإشعارات محفوظة لإعادة المحاولة.",
                                          "error",
                                        );
                                      }
                                    })();
                                  },
                                },
                              ],
                            )
                          }
                        />
                      ) : null}
                    </Card>
                  </>
                ) : null}
              </>
            ) : (
              <>
                <Card>
                  <Copy bold size={23}>
                    ملخص الحضور
                  </Copy>
                  <Copy>
                    {parentRecords.filter((a) => !a.absent).length} حضور ·{" "}
                    {parentRecords.filter((a) => a.absent).length} غياب
                  </Copy>
                  <Copy color={t.colors.subtle}>
                    تظهر الحصص المعتمدة لأبنائك فقط.
                  </Copy>
                </Card>
                {parentStudents.length > 1 ? (
                  <View style={styles.parentFilters}>
                    <Copy bold>الابن</Copy>
                    <View style={styles.chipWrap}>
                      {[
                        { id: "all", full_name: "كل الأبناء" },
                        ...parentStudents,
                      ].map((student) => (
                        <Pressable
                          key={student.id}
                          accessibilityRole="button"
                          accessibilityState={{
                            selected: parentStudentId === student.id,
                          }}
                          onPress={() => setParentStudentId(student.id)}
                          style={[
                            styles.chip,
                            parentStudentId === student.id
                              ? styles.active
                              : null,
                          ]}
                        >
                          <Copy
                            color={
                              parentStudentId === student.id
                                ? t.colors.surface
                                : t.colors.brown
                            }
                          >
                            {student.full_name}
                          </Copy>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
                <View style={styles.parentFilters}>
                  <Copy bold>التاريخ</Copy>
                  <View style={styles.chipWrap}>
                    {["all", ...parentDates].map((value) => (
                      <Pressable
                        key={value}
                        accessibilityRole="button"
                        accessibilityState={{ selected: parentDate === value }}
                        onPress={() => setParentDate(value)}
                        style={[
                          styles.chip,
                          parentDate === value ? styles.active : null,
                        ]}
                      >
                        <Copy
                          color={
                            parentDate === value
                              ? t.colors.surface
                              : t.colors.brown
                          }
                        >
                          {value === "all" ? "كل التواريخ" : dateLabel(value)}
                        </Copy>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </>
            )}
            <Section
              title={
                visibleHistory
                  ? "سجل الحصص المعتمدة"
                  : `${q.groups.find((g) => g.id === gid)?.name ?? "الحلقة"} · ${students.length} تلميذًا`
              }
            />
          </View>
        }
        ListEmptyComponent={
          <Empty
            icon="calendar"
            title={
              visibleHistory
                ? "لا توجد حصص معتمدة"
                : "لا يوجد تلاميذ في هذه الحلقة"
            }
            message={
              visibleHistory
                ? "تظهر السجلات بعد اعتماد الإمام للحصة."
                : "أضف التلاميذ أو اختر مجموعة أخرى."
            }
          />
        }
        ItemSeparatorComponent={() => <View style={styles.spacer} />}
        renderItem={({ item }: any) => {
          if (visibleHistory) {
            const student = q.students.find((s) => s.id === item.student_id);
            const lesson = q.sessions.find((s) => s.id === item.session_id);
            return (
              <Card>
                <View style={styles.record}>
                  <View style={styles.flex}>
                    <Copy bold size={20}>
                      {student?.full_name}
                    </Copy>
                    <Copy color={t.colors.subtle} size={14}>
                      {dateLabel(lesson?.session_date ?? "")}
                    </Copy>
                  </View>
                  <View
                    style={[
                      styles.pill,
                      {
                        backgroundColor: item.absent
                          ? t.colors.dangerSoft
                          : t.colors.successSoft,
                      },
                    ]}
                  >
                    <Copy
                      color={item.absent ? t.colors.danger : t.colors.success}
                      bold
                    >
                      {item.absent ? "غائب" : "حاضر"}
                    </Copy>
                  </View>
                </View>
              </Card>
            );
          }
          const existing = q.attendance.find(
            (a) => a.session_id === approved?.id && a.student_id === item.id,
          );
          const isAbsent = approved
            ? !!existing?.absent
            : absent.includes(item.id);
          return (
            <View style={styles.student}>
              <View style={styles.flex}>
                <Copy bold size={20}>
                  {item.full_name}
                </Copy>
                <Copy color={t.colors.subtle} size={13}>
                  {approved
                    ? "معتمد"
                    : isAbsent
                      ? "سيُسجل غائبًا عند الاعتماد"
                      : "حاضر افتراضيًا · لم يُعتمد"}
                </Copy>
              </View>
              <Pressable
                disabled={!!approved || q.busy}
                accessibilityRole="button"
                accessibilityLabel={`${item.full_name}: ${isAbsent ? "غائب، اضغط لتسجيل حاضر" : "حاضر، اضغط لتسجيل غائب"}`}
                onPress={() =>
                  setAbsent((ids) =>
                    ids.includes(item.id)
                      ? ids.filter((i) => i !== item.id)
                      : [...ids, item.id],
                  )
                }
                style={({ pressed }) => [
                  styles.attendanceButton,
                  {
                    backgroundColor: isAbsent
                      ? t.colors.dangerSoft
                      : t.colors.successSoft,
                    opacity: pressed ? 0.6 : 1,
                  },
                ]}
              >
                <Feather
                  name={isAbsent ? "x-circle" : "check-circle"}
                  size={18}
                  color={isAbsent ? t.colors.danger : t.colors.success}
                />
                <Copy
                  bold
                  color={isAbsent ? t.colors.danger : t.colors.success}
                >
                  {isAbsent ? "غائب" : "حاضر"}
                </Copy>
              </Pressable>
            </View>
          );
        }}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
  header: { gap: 16, paddingBottom: 16 },
  modes: { flexDirection: "row-reverse", gap: 8 },
  chipWrap: { minHeight: 48 },
  parentFilters: { gap: 8 },
  chips: { gap: 8, alignItems: "center" },
  chip: {
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 18,
    justifyContent: "center",
    backgroundColor: t.colors.muted,
  },
  active: { backgroundColor: t.colors.primary },
  ltr: { textAlign: "left", writingDirection: "ltr" },
  status: { flexDirection: "row-reverse", alignItems: "center", gap: 10 },
  spacer: { height: 12 },
  student: {
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
  },
  flex: { flex: 1 },
  attendanceButton: {
    minWidth: 86,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 14,
    flexDirection: "row-reverse",
    gap: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  record: { flexDirection: "row-reverse", gap: 12, alignItems: "center" },
  pill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 12 },
});
