import { memo, useCallback, useEffect, useRef } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useViewport } from "@/hooks/useViewport";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluationReader } from "@/features/evaluations/hooks/useEvaluationReader";
import { useAlert } from "@/shared/feedback";
import { Button, Copy, Empty } from "@/components/ui/Primitives";
import { mushafSource } from "@/constants/mushaf";
import { theme as t } from "@/constants/theme";
import type { QuranAyah } from "@/features/evaluations/services/evaluationService";
interface EvaluationReaderProps {
  onReview: () => void;
  onArchive: () => void;
  showArchiveBack?: boolean;
}
export const EvaluationReader = memo(function EvaluationReader({
  onReview,
  onArchive,
  showArchiveBack = false,
}: EvaluationReaderProps) {
  const e = useEvaluations();
  const q = useQuran();
  const r = useEvaluationReader();
  const { landscape } = useViewport();
  const { showAlert } = useAlert();
  const list = useRef<FlatList<QuranAyah>>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
    },
    [],
  );
  const next = useCallback(() => {
    const index = Math.min(r.range.length - 1, r.index + 1);
    r.next();
    if (index >= 0)
      list.current?.scrollToIndex({
        index,
        animated: true,
        viewPosition: 0.15,
      });
  }, [r.index, r.next, r.range.length]);
  const undo = useCallback(() => {
    const last = r.lastEvent;
    if (!last) return;
    showAlert(
      "التراجع عن آخر واقعة؟",
      last.kind === "warning"
        ? "إلغاء خصم التنبيه 0.25 مع الاحتفاظ بسجل التراجع."
        : "إلغاء خصم الخطأ 0.50 مع الاحتفاظ بسجل التراجع.",
      [
        { text: "إلغاء", style: "cancel" },
        { text: "تراجع", onPress: () => e.undo(last.id) },
      ],
    );
  }, [r.lastEvent, showAlert, e.undo]);
  if (!e.fontReady || !r.current || !e.active)
    return (
      <View style={styles.flex}>
        <Empty
          title="النص والخط غير جاهزين"
          message="أعد تحميل مصحف المصدر قبل متابعة التقييم؛ لن يُستخدم خط بديل."
        />
        <Button
          label="إعادة تحميل النص والخط"
          loading={e.catalogLoading}
          onPress={() => void e.reloadCatalog()}
        />
        {showArchiveBack ? (
          <Button
            label="العودة إلى الأرشيف"
            tone="secondary"
            onPress={onArchive}
          />
        ) : null}
      </View>
    );
  const student = q.students.find(
    (s) => s.id === e.active!.evaluation.student_id,
  );
  return (
    <View style={styles.flex}>
      <View
        style={[styles.overview, landscape ? styles.compactOverview : null]}
      >
        <View style={styles.row}>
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
          <View style={styles.flex}>
            <Copy bold size={21}>
              {student?.full_name ?? "التلميذ"}
            </Copy>
            <Copy size={14} color={t.colors.subtle}>
              ص {r.current.page} · سورة {r.current.surah_number} · آية{" "}
              {r.current.number}
            </Copy>
          </View>
          <View style={styles.score}>
            <Copy bold size={24} color={t.colors.primary}>
              {r.totals.score}/20
            </Copy>
            <Copy size={13} color={t.colors.subtle}>
              الحفظ
            </Copy>
          </View>
        </View>
        <Copy size={14}>
          تنبيهات {r.totals.warnings} · أخطاء {r.totals.errors} · خصم{" "}
          {r.totals.deduction}
          {landscape
            ? ` · ${r.index + 1}/${r.range.length} · ${e.pendingCount ? "جارٍ الحفظ" : e.correction ? "تصحيح غير معتمد" : "مسودة محفوظة"}`
            : ""}
        </Copy>
        {!landscape ? (
          <>
            <View style={styles.track}>
              <View style={[styles.progress, { width: `${r.progress}%` }]} />
            </View>
            <Copy size={13} color={t.colors.subtle}>
              {r.index + 1}/{r.range.length} آية ·{" "}
              {e.correction
                ? "تصحيح محلي حتى إعادة الاعتماد"
                : e.pendingCount
                  ? `جارٍ حفظ ${e.pendingCount} وقائع…`
                  : "الوقائع محفوظة في مسودة؛ لا تظهر للولي"}
            </Copy>
          </>
        ) : null}
      </View>
      <FlatList
        ref={list}
        style={styles.flex}
        data={r.range}
        extraData={[r.index, r.byAyah, e.busy]}
        keyExtractor={(a) => String(a.source_id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        initialNumToRender={5}
        maxToRenderPerBatch={6}
        windowSize={7}
        onScrollToIndexFailed={(info) => {
          list.current?.scrollToOffset({
            offset: Math.max(1, info.averageItemLength * info.index),
            animated: true,
          });
          if (retryTimer.current) clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(
            () =>
              list.current?.scrollToIndex({
                index: info.index,
                animated: true,
                viewPosition: 0.15,
              }),
            250,
          );
        }}
        renderItem={({ item, index }) => {
          const count = r.byAyah.get(item.source_id);
          const previous = r.range[index - 1];
          return (
            <AyahRow
              ayah={item}
              selected={index === r.index}
              warnings={count?.warning ?? 0}
              errors={count?.error ?? 0}
              showPage={!previous || previous.page !== item.page}
              surahName={
                e.catalog?.surahs.find((s) => s.number === item.surah_number)
                  ?.name ?? ""
              }
              bismillah={
                item.number === 1 && item.surah_number !== 9
                  ? (e.catalog?.edition.bismillah ?? "")
                  : ""
              }
              disabled={e.busy}
              onSelect={() => r.select(index)}
              onWarning={() => r.mark(index, "warning")}
              onError={() => r.mark(index, "error")}
            />
          );
        }}
      />
      <View
        style={[styles.actions, landscape ? styles.landscapeActions : null]}
      >
        <View style={[styles.row, landscape ? styles.flex : null]}>
          <View style={styles.flex}>
            <Button
              label="تراجع عن آخر ضغطة"
              tone="secondary"
              compact
              icon="rotate-ccw"
              disabled={!r.lastEvent || e.busy}
              onPress={undo}
            />
          </View>
          <View style={styles.flex}>
            <Button
              label="الآية التالية"
              tone="secondary"
              compact
              icon="arrow-left"
              disabled={r.index >= r.range.length - 1}
              onPress={next}
            />
          </View>
        </View>
        <View style={landscape ? styles.flex : undefined}>
          <Button
            label={
              landscape ? "المراجعة والتجويد" : "مراجعة الحفظ وإدخال التجويد"
            }
            icon="check-circle"
            disabled={e.pendingCount > 0 || e.busy}
            onPress={onReview}
          />
        </View>
        {!landscape && showArchiveBack ? (
          <Pressable
            onPress={onArchive}
            disabled={e.pendingCount > 0}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.archive,
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Copy color={t.colors.subtle}>
              {e.correction
                ? "العودة إلى تفاصيل التصحيح"
                : "العودة للأرشيف · المسودة محفوظة"}
            </Copy>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});
interface AyahRowProps {
  ayah: QuranAyah;
  selected: boolean;
  warnings: number;
  errors: number;
  showPage: boolean;
  surahName: string;
  bismillah: string;
  disabled: boolean;
  onSelect: () => void;
  onWarning: () => void;
  onError: () => void;
}
const AyahRow = memo(function AyahRow({
  ayah,
  selected,
  warnings,
  errors,
  showPage,
  surahName,
  bismillah,
  disabled,
  onSelect,
  onWarning,
  onError,
}: AyahRowProps) {
  return (
    <View style={styles.ayahGroup}>
      {showPage ? (
        <View style={styles.pageHeader}>
          <Feather name="book-open" color={t.colors.brown} size={18} />
          <Copy bold color={t.colors.brown}>
            صفحة {ayah.page} · {surahName}
          </Copy>
        </View>
      ) : null}
      <View style={[styles.ayahCard, selected ? styles.activeAyah : null]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`تحديد سورة ${ayah.surah_number} آية ${ayah.number}`}
          onPress={onSelect}
          style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
        >
          <View style={styles.meta}>
            <Copy
              bold
              size={14}
              color={selected ? t.colors.primary : t.colors.subtle}
            >
              {selected ? "الآية الحالية" : surahName} · آية {ayah.number}
            </Copy>
            <Copy size={13} color={t.colors.subtle}>
              جزء {ayah.juz} · حزب {ayah.hizb}
            </Copy>
          </View>
          {bismillah ? (
            <Text style={[styles.quran, styles.bismillah]}>{bismillah}</Text>
          ) : null}
          <Text style={styles.quran}>{ayah.text}</Text>
        </Pressable>
        <View style={styles.row}>
          <MarkButton
            label={`تنبيه · ${warnings}`}
            deduction="−0.25"
            tone="warning"
            onPress={onWarning}
            disabled={disabled}
          />
          <MarkButton
            label={`خطأ · ${errors}`}
            deduction="−0.50"
            tone="error"
            onPress={onError}
            disabled={disabled}
          />
        </View>
      </View>
    </View>
  );
});
interface MarkButtonProps {
  label: string;
  deduction: string;
  tone: "warning" | "error";
  onPress: () => void;
  disabled: boolean;
}
const MarkButton = memo(function MarkButton({
  label,
  deduction,
  tone,
  onPress,
  disabled,
}: MarkButtonProps) {
  const color = tone === "warning" ? t.colors.primary : t.colors.danger;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} خصم ${deduction}`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.mark,
        {
          backgroundColor:
            tone === "warning" ? t.colors.primarySoft : t.colors.dangerSoft,
          opacity: disabled ? 0.5 : pressed ? 0.65 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
      ]}
    >
      <Copy bold color={color}>
        {label}
      </Copy>
      <Copy color={color} size={14} style={styles.ltr}>
        {deduction}
      </Copy>
    </Pressable>
  );
});
const styles = StyleSheet.create({
  flex: { flex: 1 },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.background,
  },
  compactOverview: { padding: t.spacing.sm },
  landscapeActions: { flexDirection: "row-reverse", alignItems: "center" },
  overview: {
    padding: t.spacing.md,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
    gap: t.spacing.sm,
    marginBottom: t.spacing.sm,
  },
  row: {
    flexDirection: "row-reverse",
    gap: t.spacing.sm,
    alignItems: "center",
  },
  score: { alignItems: "center" },
  track: {
    height: 6,
    backgroundColor: t.colors.muted,
    borderRadius: t.radius.pill,
    overflow: "hidden",
  },
  progress: {
    height: 6,
    alignSelf: "flex-end",
    backgroundColor: t.colors.primary,
  },
  list: { paddingBottom: t.spacing.md },
  ayahGroup: { gap: t.spacing.sm, marginBottom: t.spacing.md },
  pageHeader: {
    flexDirection: "row-reverse",
    gap: t.spacing.sm,
    alignItems: "center",
    paddingVertical: t.spacing.sm,
  },
  ayahCard: {
    borderRadius: t.radius.md,
    borderWidth: 1,
    borderColor: t.colors.border,
    padding: t.spacing.md,
    backgroundColor: t.colors.surface,
    gap: t.spacing.md,
  },
  activeAyah: {
    borderColor: t.colors.primary,
    borderWidth: 2,
    backgroundColor: t.colors.background,
  },
  meta: { gap: t.spacing.xs, marginBottom: t.spacing.sm },
  quran: {
    fontFamily: mushafSource.fontFamily,
    fontSize: 29,
    lineHeight: 54,
    textAlign: "right",
    writingDirection: "rtl",
    color: t.colors.text,
    includeFontPadding: false,
    fontWeight: "400",
  },
  bismillah: { fontSize: 25, textAlign: "center", marginBottom: t.spacing.sm },
  mark: {
    flex: 1,
    minHeight: 56,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: t.radius.sm,
    padding: t.spacing.sm,
  },
  ltr: { writingDirection: "ltr" },
  actions: {
    gap: t.spacing.sm,
    paddingTop: t.spacing.sm,
    paddingBottom: t.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
  archive: { minHeight: 44, alignItems: "center", justifyContent: "center" },
});
