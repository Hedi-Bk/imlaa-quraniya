import { useState, useMemo } from "react";
import { View, FlatList, Pressable, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Calendar } from "react-native-calendars";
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
  const [parentMonth, setParentMonth] = useState(today().slice(0, 7));
  const [monthOnly, setMonthOnly] = useState(true);
  const [historyPage, setHistoryPage] = useState(0);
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
        (parentDate !== "all"
          ? session.session_date === parentDate
          : monthOnly
            ? session.session_date.startsWith(parentMonth)
            : true),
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
    parentMonth,
    monthOnly,
  ]);
  const earliestRegistration = useMemo(() => {
    const dates = parentStudents
      .map((student) => student.registered_on)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
    return dates[0] || today().slice(0, 7) + "-01";
  }, [parentStudents]);
  const calendarMarkedDates = useMemo(() => {
    const marked: Record<string, any> = {};
    parentRecords.forEach((record) => {
      const session = q.sessions.find((item) => item.id === record.session_id);
      if (!session) return;
      const dot = {
        key: record.absent ? "absent" : "present",
        color: record.absent ? t.colors.danger : t.colors.success,
      };
      marked[session.session_date] = {
        dots: [
          ...((marked[session.session_date]?.dots as any[]) ?? []).filter(
            (existing) => existing.key !== dot.key,
          ),
          dot,
        ],
      };
    });
    if (parentDate !== "all" && marked[parentDate]) {
      marked[parentDate] = { ...marked[parentDate], selected: true };
    }
    return marked;
  }, [parentRecords, q.sessions, parentDate]);
  const parentHistorySessions = useMemo(() => {
    const sessionIds = Array.from(
      new Set(parentRecords.map((record) => record.session_id)),
    );
    return sessionIds
      .map((id) => q.sessions.find((session) => session.id === id))
      .filter((session): session is NonNullable<typeof session> =>
        Boolean(session),
      )
      .sort((a, b) => b.session_date.localeCompare(a.session_date));
  }, [parentRecords, q.sessions]);
  const historyPageCount = Math.ceil(parentHistorySessions.length / 5);
  const paginatedParentSessions = useMemo(
    () => parentHistorySessions.slice(historyPage * 5, historyPage * 5 + 5),
    [parentHistorySessions, historyPage],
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
        data={
          visibleHistory
            ? parent
              ? paginatedParentSessions
              : historyData
            : students
        }
        keyExtractor={(item: any) =>
          visibleHistory
            ? parent
              ? item.id
              : `${item.session_id}:${item.student_id}`
            : item.id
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
                            onPress={() => {
                              setGroupId(item.id);
                              setAbsent([]);
                            }}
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
                      onChangeText={(value) => {
                        setDate(value);
                        setAbsent([]);
                      }}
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
                          onPress={() => {
                            setParentStudentId(student.id);
                            setHistoryPage(0);
                          }}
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
                  <Copy bold>تصفية الحضور</Copy>
                  <View style={styles.modeChips}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: monthOnly && parentDate === "all" }}
                      onPress={() => {
                        setParentMonth(today().slice(0, 7));
                        setMonthOnly(true);
                        setParentDate("all");
                        setHistoryPage(0);
                      }}
                      style={[
                        styles.chip,
                        monthOnly && parentDate === "all"
                          ? styles.active
                          : null,
                      ]}
                    >
                      <Copy
                        color={
                          monthOnly && parentDate === "all"
                            ? t.colors.surface
                            : t.colors.brown
                        }
                      >
                        هذا الشهر
                      </Copy>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: !monthOnly && parentDate === "all" }}
                      onPress={() => {
                        setMonthOnly(false);
                        setParentDate("all");
                        setHistoryPage(0);
                      }}
                      style={[
                        styles.chip,
                        !monthOnly && parentDate === "all"
                          ? styles.active
                          : null,
                      ]}
                    >
                      <Copy
                        color={
                          !monthOnly && parentDate === "all"
                            ? t.colors.surface
                            : t.colors.brown
                        }
                      >
                        كل التواريخ
                      </Copy>
                    </Pressable>
                  </View>
                </View>
                <Card>
                  <View style={styles.legend}>
                    <View style={styles.legendItem}>
                      <View
                        style={[styles.legendDot, { backgroundColor: t.colors.success }]}
                      />
                      <Copy>حضور</Copy>
                    </View>
                    <View style={styles.legendItem}>
                      <View
                        style={[styles.legendDot, { backgroundColor: t.colors.danger }]}
                      />
                      <Copy>غياب</Copy>
                    </View>
                  </View>
                  <Calendar
                    current={`${parentMonth}-01`}
                    minDate={earliestRegistration}
                    maxDate={today()}
                    markingType="multi-dot"
                    markedDates={calendarMarkedDates}
                    onDayPress={(day) => {
                      setMonthOnly(false);
                      setParentDate(day.dateString);
                      setParentMonth(day.dateString.slice(0, 7));
                      setHistoryPage(0);
                    }}
                    onMonthChange={(month) => {
                      setMonthOnly(true);
                      setParentDate("all");
                      setParentMonth(`${month.year}-${String(month.month).padStart(2, "0")}`);
                      setHistoryPage(0);
                    }}
                    theme={{
                      calendarBackground: t.colors.surface,
                      textSectionTitleColor: t.colors.subtle,
                      selectedDayBackgroundColor: t.colors.primary,
                      todayTextColor: t.colors.primary,
                      dayTextColor: t.colors.text,
                      textDisabledColor: t.colors.border,
                      monthTextColor: t.colors.text,
                      arrowColor: t.colors.primary,
                      textDayFontFamily: t.fonts.regular,
                      textMonthFontFamily: t.fonts.bold,
                      textDayHeaderFontFamily: t.fonts.medium,
                      textDayFontSize: 14,
                      textMonthFontSize: 18,
                      textDayHeaderFontSize: 13,
                    }}
                  />
                </Card>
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
        ListFooterComponent={
          parent && visibleHistory && historyPageCount > 1 ? (
            <View style={styles.pagination}>
              <Pressable
                accessibilityRole="button"
                disabled={historyPage === 0}
                onPress={() => setHistoryPage((page) => Math.max(0, page - 1))}
                style={[
                  styles.pageButton,
                  historyPage === 0 ? styles.pageDisabled : null,
                ]}
              >
                <Feather name="chevron-right" size={20} color={t.colors.primary} />
              </Pressable>
              <Copy bold>
                {historyPage + 1} / {historyPageCount}
              </Copy>
              <Pressable
                accessibilityRole="button"
                disabled={historyPage >= historyPageCount - 1}
                onPress={() =>
                  setHistoryPage((page) =>
                    Math.min(historyPageCount - 1, page + 1),
                  )
                }
                style={[
                  styles.pageButton,
                  historyPage >= historyPageCount - 1
                    ? styles.pageDisabled
                    : null,
                ]}
              >
                <Feather name="chevron-left" size={20} color={t.colors.primary} />
              </Pressable>
            </View>
          ) : undefined
        }
        ItemSeparatorComponent={() => <View style={styles.spacer} />}
        renderItem={({ item }: any) => {
          if (visibleHistory) {
            if (parent) {
              const sessionRecords = parentRecords.filter(
                (record) => record.session_id === item.id,
              );
              return (
                <Card>
                  <View style={styles.sessionHeader}>
                    <View style={styles.flex}>
                      <Copy bold size={20}>
                        {dateLabel(item.session_date)}
                      </Copy>
                      <Copy color={t.colors.subtle} size={13}>
                        حصة معتمدة
                      </Copy>
                    </View>
                  </View>
                  <View style={styles.sessionStatuses}>
                    {sessionRecords.map((record) => {
                      const student = q.students.find(
                        (candidate) => candidate.id === record.student_id,
                      );
                      return (
                        <View key={record.student_id} style={styles.sessionStatusRow}>
                          <Copy bold style={styles.flex}>
                            {student?.full_name}
                          </Copy>
                          <View
                            style={[
                              styles.pill,
                              {
                                backgroundColor: record.absent
                                  ? t.colors.dangerSoft
                                  : t.colors.successSoft,
                              },
                            ]}
                          >
                            <Copy
                              color={
                                record.absent
                                  ? t.colors.danger
                                  : t.colors.success
                              }
                              bold
                            >
                              {record.absent ? "غائب" : "حاضر"}
                            </Copy>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </Card>
              );
            }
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
  modeChips: { flexDirection: "row-reverse", gap: 8 },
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
  legend: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 18,
    marginBottom: 8,
  },
  legendItem: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 7,
  },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  pagination: {
    minHeight: 56,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
  },
  pageButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: t.colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  pageDisabled: { opacity: 0.35 },
  sessionHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    marginBottom: 12,
  },
  sessionStatuses: { gap: 8 },
  sessionStatusRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
  },
});
