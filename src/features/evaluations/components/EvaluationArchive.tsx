import { memo, useMemo } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import { useEvaluationArchive } from "@/features/evaluations/hooks/useEvaluationArchive";
import { Card, Copy, Empty, Field } from "@/components/ui/Primitives";
import { ChoicePicker } from "@/components/ui/ChoicePicker";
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
  { value: "draft", label: "مسودة" },
  { value: "approved", label: "معتمد" },
  { value: "amended", label: "معدّل" },
] as const;
export const EvaluationArchive = memo(function EvaluationArchive({
  onOpen,
}: EvaluationArchiveProps) {
  const q = useQuran();
  const e = useEvaluations();
  const f = useEvaluationArchive();
  const insets = useSafeAreaInsets();
  const parent = q.membership?.role === "guardian";
  const children = useMemo(
    () => [
      {
        value: "all",
        label: parent ? "جميع أبنائي" : "جميع التلاميذ المتاحين",
      },
      ...q.students.map((s) => ({ value: s.id, label: s.full_name })),
    ],
    [q.students, parent],
  );
  return (
    <FlatList
      style={styles.flex}
      data={f.records}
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
            <Field
              label="بحث بالاسم أو السورة أو الإمام أو التاريخ"
              placeholder="اسم التلميذ أو YYYY-MM-DD"
              value={f.search}
              onChangeText={f.setSearch}
            />
            <ChoicePicker
              label={parent ? "الابن" : "التلميذ"}
              value={f.studentId}
              choices={children}
              onChange={f.setStudentId}
            />
            <View style={styles.rail}>
              <FlatList
                horizontal
                data={statuses.filter((s) => !parent || s.value !== "draft")}
                keyExtractor={(s) => s.value}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: f.status === item.value }}
                    onPress={() => f.setStatus(item.value)}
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
              <Copy
                bold
                color={
                  item.status === "draft" ? t.colors.primary : t.colors.success
                }
              >
                {item.status === "draft"
                  ? "مسودة"
                  : item.status === "amended"
                    ? "معدّل"
                    : "معتمد"}
              </Copy>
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
  spacer: { height: t.spacing.md },
});
