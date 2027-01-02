import { memo, useCallback } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAlert } from "@/shared/feedback";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import { useEvaluationReview } from "@/features/evaluations/hooks/useEvaluationReview";
import { Button, Card, Copy, Empty, Field } from "@/components/ui/Primitives";
import { rangeLabel, type EvaluationEvent } from "@/features/evaluations/services/evaluationService";
import { dateLabel } from "@/services/quranService";
import { theme as t } from "@/constants/theme";
interface EvaluationReviewProps {
  readOnly?: boolean;
  onRead: () => void;
  onApproved: () => void;
  onArchive: () => void;
  showArchiveBack?: boolean;
}
export const EvaluationReview = memo(function EvaluationReview({
  readOnly = false,
  onRead,
  onApproved,
  onArchive,
  showArchiveBack = false,
}: EvaluationReviewProps) {
  const q = useQuran();
  const e = useEvaluations();
  const f = useEvaluationReview();
  const { showAlert } = useAlert();
  const insets = useSafeAreaInsets();
  const record = e.active?.evaluation;
  const confirm = useCallback(() => {
    showAlert(
      e.correction ? "اعتماد التصحيح؟" : "اعتماد نتيجة التقييم؟",
      "سيحسب الخادم الحفظ مستقلًا عن التجويد، ويحفظ النتيجة ويُنشئ إشعارًا للأولياء المرتبطين في نفس العملية.",
      [
        { text: "مراجعة", style: "cancel" },
        {
          text: "اعتماد",
          onPress: () =>
            void e
              .approve(
                f.tajweed,
                f.reason,
                f.memorizationStatus as "mastered" | "retry",
              )
              .then((ok) => {
              if (ok) onApproved();
              }),
        },
      ],
    );
  }, [
    e.correction,
    e.approve,
    f.tajweed,
    f.reason,
    f.memorizationStatus,
    showAlert,
    onApproved,
  ]);
  const undo = useCallback(
    (event: EvaluationEvent) =>
      showAlert(
        "التراجع عن هذه الواقعة؟",
        `آية محفوظة بمعرف ${event.ayah_id} · ${event.kind === "warning" ? "تنبيه 0.25" : "خطأ 0.50"}`,
        [
          { text: "إلغاء", style: "cancel" },
          { text: "تراجع", onPress: () => e.undo(event.id) },
        ],
      ),
    [e.undo, showAlert],
  );
  if (!record)
    return (
      <Empty title="لا يوجد تقييم مفتوح" message="اختر تقييمًا من الأرشيف." />
    );
  const editable = !readOnly && (record.status === "draft" || e.correction);
  return (
    <FlatList
      style={styles.flex}
      data={e.events}
      keyExtractor={(event) => event.id}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        styles.list,
        { paddingBottom: insets.bottom + t.spacing.xl },
      ]}
      ListHeaderComponent={
        <View style={styles.stack}>
          <Card>
            <View style={styles.detailHeader}>
              {showArchiveBack ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="العودة إلى الأرشيف"
                  disabled={e.pendingCount > 0}
                  onPress={onArchive}
                  style={({ pressed }) => [
                    styles.backButton,
                    { opacity: pressed || e.pendingCount > 0 ? 0.6 : 1 },
                  ]}
                >
                  <Feather name="arrow-right" size={20} color={t.colors.brown} />
                </Pressable>
              ) : null}
              <Copy bold size={23} style={styles.flex}>
                {q.students.find((s) => s.id === record.student_id)?.full_name ??
                  "التلميذ"}
              </Copy>
            </View>
            <Copy color={t.colors.subtle}>
              {dateLabel(record.session_date)} · {record.evaluator_name}
            </Copy>
            <Copy>{rangeLabel(record, e.catalog)}</Copy>
            {record.memorization_status ? (
              <Copy
                bold
                color={
                  record.memorization_status === "mastered"
                    ? t.colors.success
                    : t.colors.danger
                }
              >
                اختبار اقرا وارتقي ·{" "}
                {record.memorization_status === "mastered"
                  ? "حافظ متقن"
                  : "المرة القادمة ان شاء الله"}
              </Copy>
            ) : null}
            {e.correction ? (
              <Copy color={t.colors.primary} bold>
                تصحيح نتيجة معتمدة · لا يتغير عرض الولي حتى الاعتماد
              </Copy>
            ) : null}
            <View style={styles.grades}>
              <View style={styles.grade}>
                <Copy bold size={29} color={t.colors.primary}>
                  {readOnly
                    ? (record.memorization_score ?? "—")
                    : f.totals.score}
                  /20
                </Copy>
                <Copy bold>معدل الحفظ</Copy>
              </View>
              <View style={styles.grade}>
                <Copy bold size={29} color={t.colors.brown}>
                  {readOnly ? (record.tajweed_score ?? "—") : f.tajweed || "—"}
                  /20
                </Copy>
                <Copy bold>معدل التجويد</Copy>
              </View>
            </View>
            <View style={styles.calculation}>
              <Copy bold>تفاصيل حساب الحفظ</Copy>
              <Copy>
                البداية {record.initial_score} − ({f.totals.warnings} × 0.25 +{" "}
                {f.totals.errors} × 0.50)
              </Copy>
              <Copy>
                الخصم {f.totals.deduction} · النتيجة {f.totals.score}/20، محصورة
                بين 0 و20
              </Copy>
              <Copy color={t.colors.subtle}>
                لا يُحسب معدل مركب؛ التجويد درجة مستقلة.
              </Copy>
            </View>
            {editable ? (
              <>
                <View style={styles.statusCard}>
                  <Copy bold size={20}>حالة اختبار اقرا وارتقي</Copy>
                  <View style={styles.statusChoices}>
                    <Pressable
                      onPress={() => f.setMemorizationStatus("mastered")}
                      style={[
                        styles.statusChoice,
                        f.memorizationStatus === "mastered"
                          ? styles.statusChoiceActive
                          : null,
                      ]}
                    >
                      <Copy
                        bold
                        color={
                          f.memorizationStatus === "mastered"
                            ? t.colors.surface
                            : t.colors.success
                        }
                      >
                        حافظ متقن
                      </Copy>
                    </Pressable>
                    <Pressable
                      onPress={() => f.setMemorizationStatus("retry")}
                      style={[
                        styles.statusChoice,
                        f.memorizationStatus === "retry"
                          ? styles.statusChoiceActiveRetry
                          : null,
                      ]}
                    >
                      <Copy
                        bold
                        color={
                          f.memorizationStatus === "retry"
                            ? t.colors.surface
                            : t.colors.danger
                        }
                      >
                        المرة القادمة ان شاء الله
                      </Copy>
                    </Pressable>
                  </View>
                </View>
                <Field
                  label="درجة التجويد اليدوية (0–20)"
                  hint="تُحفظ عند اعتماد النتيجة، ولا تُخصم منها وقائع الحفظ."
                  value={f.tajweed}
                  onChangeText={f.setTajweed}
                  keyboardType="decimal-pad"
                  style={styles.ltr}
                />
                {e.correction ? (
                  <Field
                    label="سبب تصحيح النتيجة"
                    hint="مطلوب؛ يُحفظ مع اسم المسؤول والتاريخ والنتيجة السابقة."
                    value={f.reason}
                    onChangeText={f.setReason}
                    multiline
                  />
                ) : null}
                <Button
                  label={
                    e.correction
                      ? "اعتماد التصحيح وحفظ سجل التعديل"
                      : "اعتماد الحفظ والتجويد وإشعار الولي"
                  }
                  loading={e.busy}
                  disabled={
                    e.pendingCount > 0 ||
                    !f.tajweed.trim() ||
                    !f.memorizationStatus ||
                    (e.correction && f.reason.trim().length < 3)
                  }
                  onPress={confirm}
                />
                <Button
                  label="العودة للآيات وتعديل الوقائع"
                  tone="secondary"
                  disabled={e.pendingCount > 0}
                  onPress={onRead}
                />
                {e.correction ? (
                  <Button
                    label="إلغاء التصحيح دون تغيير النتيجة"
                    tone="secondary"
                    onPress={() => {
                      e.cancelCorrection();
                      onApproved();
                    }}
                  />
                ) : null}
              </>
            ) : e.canEdit(record) ? (
              <Button
                label="تصحيح هذا التقييم"
                tone="secondary"
                icon="edit-2"
                onPress={() => {
                  e.startCorrection();
                  onRead();
                }}
              />
            ) : null}
            {record.change_reason ? (
              <Copy color={t.colors.subtle}>
                سبب آخر تعديل: {record.change_reason}
              </Copy>
            ) : null}
            {record.status !== "draft" ? (
              <Copy size={14} color={t.colors.subtle}>
                آخر تحديث: {dateLabel(record.updated_at)} ·{" "}
                {record.updated_at.slice(11, 16)} UTC · {record.updated_by_name}
              </Copy>
            ) : null}
          </Card>
          <Copy bold size={20}>
            وقائع التنبيه والخطأ · {e.events.filter((v) => !v.undone_at).length}
          </Copy>
          {e.events.length === 0 ? (
            <Copy color={t.colors.subtle}>لا توجد تنبيهات أو أخطاء مسجلة.</Copy>
          ) : null}
        </View>
      }
      renderItem={({ item }) => {
        const a = e.catalog?.ayahs.find((v) => v.source_id === item.ayah_id);
        return (
          <Card>
            <View style={styles.row}>
              <View style={styles.flex}>
                <Copy
                  bold
                  color={
                    item.undone_at
                      ? t.colors.subtle
                      : item.kind === "warning"
                        ? t.colors.primary
                        : t.colors.danger
                  }
                >
                  {item.kind === "warning" ? "تنبيه · 0.25" : "خطأ · 0.50"}
                  {item.undone_at ? " · تم التراجع" : ""}
                </Copy>
                <Copy>
                  سورة {a?.surah_number ?? "—"} · آية {a?.number ?? "—"} · ص{" "}
                  {a?.page ?? "—"}
                </Copy>
                <Copy size={14} color={t.colors.subtle}>
                  {item.occurred_at.slice(11, 19)} UTC · واقعة مستقلة
                </Copy>
              </View>
              {editable && !item.undone_at ? (
                <Button
                  label="تراجع"
                  tone="secondary"
                  compact
                  onPress={() => undo(item)}
                />
              ) : null}
            </View>
          </Card>
        );
      }}
      ItemSeparatorComponent={() => <View style={styles.spacer} />}
      ListFooterComponent={
        e.revisions.length ? (
          <View style={styles.history}>
            <Copy bold size={20}>
              سجل تصحيحات محفوظ
            </Copy>
            <FlatList
              scrollEnabled={false}
              data={e.revisions}
              keyExtractor={(revision) => revision.id}
              ItemSeparatorComponent={() => <View style={styles.spacer} />}
              renderItem={({ item }) => (
                <Card>
                  <Copy bold>{item.reason}</Copy>
                  <Copy>
                    النتيجة السابقة: الحفظ{" "}
                    {item.previous_result.evaluation.memorization_score}/20 ·
                    التجويد {item.previous_result.evaluation.tajweed_score}/20
                  </Copy>
                  <Copy size={14} color={t.colors.subtle}>
                    {dateLabel(item.created_at)} ·{" "}
                    {item.created_at.slice(11, 16)} UTC
                  </Copy>
                  <Copy size={13} color={t.colors.subtle}>
                    المسؤول:{" "}
                    {item.actor_name ||
                      (item.actor_id === q.membership?.user_id
                        ? q.membership.display_name
                        : "إمام مخوّل")}
                  </Copy>
                </Card>
              )}
            />
          </View>
        ) : undefined
      }
    />
  );
});
const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: t.spacing.md },
  stack: { gap: t.spacing.md, marginBottom: t.spacing.md },
  detailHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: t.spacing.sm,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.background,
  },
  grades: { flexDirection: "row-reverse", gap: t.spacing.sm },
  grade: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: t.spacing.lg,
    paddingHorizontal: t.spacing.sm,
    backgroundColor: t.colors.primarySoft,
    borderRadius: t.radius.sm,
    gap: t.spacing.sm,
  },
  calculation: {
    padding: t.spacing.md,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.background,
    gap: t.spacing.sm,
  },
  ltr: { textAlign: "left", writingDirection: "ltr" },
  statusCard: {
    gap: t.spacing.sm,
    padding: t.spacing.md,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.background,
  },
  statusChoices: {
    flexDirection: "row-reverse",
    gap: t.spacing.sm,
  },
  statusChoice: {
    flex: 1,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: t.radius.sm,
    borderWidth: 1,
    borderColor: t.colors.border,
    paddingHorizontal: t.spacing.sm,
  },
  statusChoiceActive: { backgroundColor: t.colors.success, borderColor: t.colors.success },
  statusChoiceActiveRetry: { backgroundColor: t.colors.danger, borderColor: t.colors.danger },
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: t.spacing.sm,
  },
  spacer: { height: t.spacing.md },
  history: { marginTop: t.spacing.lg, gap: t.spacing.md },
});
