import { memo, useMemo, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import { useEvaluationArchive } from "@/features/evaluations/hooks/useEvaluationArchive";
import { Card, Copy, Empty, Field } from "@/components/ui/Primitives";
import { MushafSourceCard } from "@/features/evaluations/components/MushafSourceCard";
import {
  rangeLabel,
  type EvaluationRecord,
} from "@/features/evaluations/services/evaluationService";
import { dateLabel } from "@/services/quranService";
import { theme as t } from "@/constants/theme";
interface EvaluationArchiveProps {
  onOpen: (record: EvaluationRecord) => void;
}
const statuses = [
  { value: "all", label: "الكل" },
  { value: "mastered", label: "حافظ متقن" },
  { value: "retry", label: "المرة القادمة ان شاء الله" },
] as const;
const arabicMonths = [
  "جانفي",
  "فيفري",
  "مارس",
  "أفريل",
  "ماي",
  "جوان",
  "جويلية",
  "أوت",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];
function monthLabel(value: string) {
  const [year, month] = value.split("-");
  const index = Number(month) - 1;
  return `${arabicMonths[index] ?? month} ${westernYear(year)}`;
}
function westernYear(value: string) {
  return value.replace(/[٠-٩]/g, (digit) =>
    String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)),
  );
}
export const EvaluationArchive = memo(function EvaluationArchive({
  onOpen,
}: EvaluationArchiveProps) {
  const q = useQuran();
  const e = useEvaluations();
  const f = useEvaluationArchive();
  const insets = useSafeAreaInsets();
  const parent = q.membership?.role === "guardian";
  const [page, setPage] = useState(0);
  const linkedStudentIds = useMemo(
    () =>
      new Set(
        q.links
          .filter((link) => link.guardian_id === q.membership?.user_id)
          .map((link) => link.student_id),
      ),
    [q.links, q.membership?.user_id],
  );
  const linkedChildren = useMemo(
    () => q.students.filter((student) => linkedStudentIds.has(student.id)),
    [q.students, linkedStudentIds],
  );
  const monthOptions = useMemo(() => {
    const months = Array.from(
      new Set(
        e.records
          .filter((record) =>
            linkedStudentIds.has(record.student_id),
          )
          .map((record) => record.session_date.slice(0, 7))
          .filter(Boolean),
      ),
    ).sort((a, b) => b.localeCompare(a));
    return [
      { value: "all", label: "كل الشهور" },
      ...months.map((value) => ({ value, label: monthLabel(value) })),
    ];
  }, [e.records, linkedStudentIds]);
  const pageCount = Math.ceil(f.records.length / 5);
  const currentPage = Math.min(page, Math.max(0, pageCount - 1));
  const visibleRecords = useMemo(
    () => f.records.slice(currentPage * 5, currentPage * 5 + 5),
    [f.records, currentPage],
  );
  return (
    <FlatList
      style={styles.flex}
      data={visibleRecords}
      keyExtractor={(r) => r.id}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      refreshing={e.busy}
      onRefresh={() => void e.refresh()}
      contentContainerStyle={[
        styles.list,
        { paddingBottom: insets.bottom + t.spacing.xl },
      ]}
      ListHeaderComponent={
        <View style={styles.header}>
          {!parent ? <MushafSourceCard compact /> : null}
          <Card>
            <Copy bold size={22}>
              {parent ? "تقييمات الأبناء المعتمدة" : "أرشيف التقييمات"}
            </Copy>
            <Copy color={t.colors.subtle}>
              {parent
                ? "نتائج أبنائك فقط؛ لا تظهر المسودات أو بيانات أطفال آخرين."
                : "مسودات قابلة للاستئناف ونتائج معتمدة وتصحيحات موثقة."}
            </Copy>
            {parent ? (
              <>
                <Copy bold>الابن</Copy>
                <View style={styles.filterRail}>
                  {[
                    { value: "all", label: "كل الأبناء" },
                    ...linkedChildren.map((child) => ({
                      value: child.id,
                      label: child.full_name,
                    })),
                  ].map((choice) => (
                    <Pressable
                      key={choice.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: f.studentId === choice.value }}
                      onPress={() => {
                        f.setStudentId(choice.value);
                        setPage(0);
                      }}
                      style={[
                        styles.chip,
                        f.studentId === choice.value ? styles.selected : null,
                      ]}
                    >
                      <Copy
                        bold
                        color={
                          f.studentId === choice.value
                            ? t.colors.surface
                            : t.colors.brown
                        }
                      >
                        {choice.label}
                      </Copy>
                    </Pressable>
                  ))}
                </View>
                <Copy bold>الشهر</Copy>
                <View style={styles.filterRail}>
                  {monthOptions.map((choice) => (
                    <Pressable
                      key={choice.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: f.month === choice.value }}
                      onPress={() => {
                        f.setMonth(choice.value);
                        setPage(0);
                      }}
                      style={[
                        styles.chip,
                        f.month === choice.value ? styles.selected : null,
                      ]}
                    >
                      <Copy
                        bold
                        color={
                          f.month === choice.value
                            ? t.colors.surface
                            : t.colors.brown
                        }
                      >
                        {choice.label}
                      </Copy>
                    </Pressable>
                  ))}
                </View>
                <Copy bold>حالة الاختبار</Copy>
                <View style={styles.filterRail}>
                  {statuses.map((choice) => (
                    <Pressable
                      key={choice.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: f.status === choice.value }}
                      onPress={() => {
                        f.setStatus(choice.value);
                        setPage(0);
                      }}
                      style={[
                        styles.chip,
                        f.status === choice.value ? styles.selected : null,
                      ]}
                    >
                      <Copy
                        bold
                        color={
                          f.status === choice.value
                            ? t.colors.surface
                            : t.colors.brown
                        }
                      >
                        {choice.label}
                      </Copy>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <>
                <Field
                  label="بحث بالاسم أو السورة أو الإمام أو التاريخ"
                  placeholder="اسم التلميذ أو YYYY-MM-DD"
                  value={f.search}
                  onChangeText={(value) => {
                    f.setSearch(value);
                    setPage(0);
                  }}
                />
                <View style={styles.rail}>
                  <FlatList
                    horizontal
                    data={statuses}
                    keyExtractor={(s) => s.value}
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.chips}
                    renderItem={({ item }) => (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: f.status === item.value }}
                        onPress={() => {
                          f.setStatus(item.value);
                          setPage(0);
                        }}
                        style={({ pressed }) => [
                          styles.chip,
                          f.status === item.value ? styles.selected : null,
                          { opacity: pressed ? 0.7 : 1 },
                        ]}
                      >
                        <Copy
                          bold
                          color={
                            f.status === item.value
                              ? t.colors.surface
                              : t.colors.brown
                          }
                        >
                          {item.label}
                        </Copy>
                      </Pressable>
                    )}
                  />
                </View>
              </>
            )}
            <Copy color={t.colors.subtle}>
              عدد النتائج في التصفية: {f.records.length}
            </Copy>
          </Card>
        </View>
      }
      ListEmptyComponent={
        <Empty
          title="لا توجد تقييمات مطابقة"
          message={
            parent
              ? "تظهر النتائج هنا بعد اعتمادها من الإمام."
              : "ابدأ تقييمًا جديدًا أو غيّر التصفية."
          }
        />
      }
      ListFooterComponent={
        pageCount > 1 ? (
          <View style={styles.pagination}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="الصفحة السابقة"
              disabled={currentPage === 0}
              onPress={() => setPage((value) => Math.max(0, value - 1))}
              style={[
                styles.pageButton,
                currentPage === 0 ? styles.pageDisabled : null,
              ]}
            >
              <Feather
                name="chevron-right"
                size={20}
                color={t.colors.primary}
              />
            </Pressable>
            <Copy bold>
              {currentPage + 1} / {pageCount}
            </Copy>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="الصفحة التالية"
              disabled={currentPage >= pageCount - 1}
              onPress={() =>
                setPage((value) => Math.min(pageCount - 1, value + 1))
              }
              style={[
                styles.pageButton,
                currentPage >= pageCount - 1
                  ? styles.pageDisabled
                  : null,
              ]}
            >
              <Feather
                name="chevron-left"
                size={20}
                color={t.colors.primary}
              />
            </Pressable>
          </View>
        ) : undefined
      }
      ItemSeparatorComponent={() => <View style={styles.spacer} />}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`فتح تقييم ${q.students.find((s) => s.id === item.student_id)?.full_name ?? ""}`}
          disabled={e.busy || e.pendingCount > 0}
          onPress={() => onOpen(item)}
          style={({ pressed }) => ({
            opacity: pressed ? 0.75 : 1,
            transform: [{ scale: pressed ? 0.99 : 1 }],
          })}
        >
          <Card>
            <View style={styles.row}>
              <Copy bold size={22} style={styles.flex}>
                {q.students.find((s) => s.id === item.student_id)?.full_name ??
                  "تلميذ المؤسسة"}
              </Copy>
              {!parent ? (
                item.memorization_status ? (
                  <Copy
                    bold
                    color={
                      item.memorization_status === "mastered"
                        ? t.colors.success
                        : t.colors.danger
                    }
                  >
                    {item.memorization_status === "mastered"
                      ? "حافظ متقن"
                      : "المرة القادمة ان شاء الله"}
                  </Copy>
                ) : null
              ) : item.memorization_status ? (
                <Copy
                  bold
                  color={
                    item.memorization_status === "mastered"
                      ? t.colors.success
                      : t.colors.danger
                  }
                >
                  {item.memorization_status === "mastered"
                    ? "حافظ متقن"
                    : "المرة القادمة ان شاء الله"}
                </Copy>
              ) : null}
            </View>
            <Copy>{rangeLabel(item, e.catalog)}</Copy>
            {item.status !== "draft" ? (
              <View style={styles.grades}>
                <View style={styles.grade}>
                  <Copy bold color={t.colors.primary} size={24}>
                    {item.memorization_score ?? "—"}/20
                  </Copy>
                  <Copy size={14}>الحفظ</Copy>
                </View>
                <View style={styles.grade}>
                  <Copy bold color={t.colors.brown} size={24}>
                    {item.tajweed_score ?? "—"}/20
                  </Copy>
                  <Copy size={14}>التجويد</Copy>
                </View>
              </View>
            ) : (
              <Copy color={t.colors.subtle}>
                اضغط لاستئناف تسجيل الوقائع ومراجعة النتيجة.
              </Copy>
            )}
            <Copy size={14} color={t.colors.subtle}>
              {dateLabel(item.session_date)} · {item.evaluator_name}
            </Copy>
            {item.status !== "draft" ? (
              <Copy size={14} color={t.colors.subtle}>
                تنبيهات {item.warning_count} · أخطاء {item.error_count}
              </Copy>
            ) : null}
          </Card>
        </Pressable>
      )}
    />
  );
});
const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { paddingTop: t.spacing.sm },
  header: { gap: t.spacing.md, marginBottom: t.spacing.md },
  filterRail: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: t.spacing.sm,
  },
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: t.spacing.sm,
  },
  rail: { minHeight: 56 },
  chips: {
    gap: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    alignItems: "center",
  },
  chip: {
    height: 48,
    borderRadius: t.radius.pill,
    justifyContent: "center",
    paddingHorizontal: t.spacing.md,
    backgroundColor: t.colors.muted,
  },
  selected: { backgroundColor: t.colors.primary },
  grades: { flexDirection: "row-reverse", gap: t.spacing.sm },
  grade: {
    flex: 1,
    padding: t.spacing.md,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.primarySoft,
    alignItems: "center",
    gap: t.spacing.sm,
  },
  pagination: {
    minHeight: 56,
    flexDirection: "row-reverse",
    justifyContent: "center",
    alignItems: "center",
    gap: t.spacing.md,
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
  spacer: { height: t.spacing.md },
});
