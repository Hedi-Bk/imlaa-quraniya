import { memo, useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/hooks/useEvaluations";
import { useEvaluationSetup } from "@/hooks/useEvaluationSetup";
import {
  Button,
  Card,
  Copy,
  Empty,
  ErrorBox,
} from "@/components/ui/Primitives";
import { Field } from "@/components/ui/Primitives";
import { ChoicePicker } from "@/components/ui/ChoicePicker";
import { theme as t } from "@/constants/theme";
interface EvaluationSetupProps {
  onStarted: () => void;
}
export const EvaluationSetup = memo(function EvaluationSetup({
  onStarted,
}: EvaluationSetupProps) {
  const q = useQuran();
  const e = useEvaluations();
  const f = useEvaluationSetup();
  const [settings, setSettings] = useState(false);
  const surahChoices = useMemo(
    () =>
      (e.catalog?.surahs ?? []).map((s) => ({
        value: String(s.number),
        label: `${s.number}. ${s.name}`,
        hint: `${s.ayah_count} آيات · ص ${s.first_page}–${s.last_page}`,
      })),
    [e.catalog],
  );
  const studentChoices = useMemo(
    () =>
      f.students.map((s) => ({
        value: s.id,
        label: s.full_name,
        hint: q.groups.find((g) => g.id === s.group_id)?.name,
      })),
    [f.students, q.groups],
  );
  const fractional = !Number.isInteger(
    Number(f.values.pageLength.replace(",", ".")),
  );
  const start = f.preview.range[0];
  const end = f.preview.range[f.preview.range.length - 1];
  if (!e.catalog || !e.fontReady)
    return (
      <Card>
        <Copy bold>سلامة النص أولًا</Copy>
        <Copy color={t.colors.subtle}>
          يُفعّل التقييم بعد اكتمال استيراد 114 سورة وتحميل خط قالون المحدد. لا
          يوجد نص تجريبي.
        </Copy>
      </Card>
    );
  if (!f.students.length)
    return (
      <Empty
        title="لا يوجد تلميذ متاح للتقييم"
        message={
          q.membership?.role === "assistant"
            ? "صلاحية التقييم مستقلة عن الحضور، ويمنحها الإمام الرئيسي لمجموعاتك."
            : "أضف تلميذًا نشطًا من قسم التلاميذ أولًا."
        }
        icon="users"
      />
    );
  return (
    <View style={styles.stack}>
      <Card>
        <Copy bold size={22}>
          إعداد تقييم جديد
        </Copy>
        <ChoicePicker
          label="التلميذ"
          value={f.studentId}
          choices={studentChoices}
          onChange={f.setStudentId}
        />
        <Field
          label="تاريخ التقييم"
          hint="YYYY-MM-DD"
          value={f.date}
          onChangeText={f.setDate}
          style={styles.ltr}
        />
        <View style={styles.segment}>
          <Mode
            label="بالسور والآيات"
            selected={f.values.mode === "ayahs"}
            onPress={() => f.update({ mode: "ayahs" })}
          />
          <Mode
            label="بالصفحات"
            selected={f.values.mode === "pages"}
            onPress={() => f.update({ mode: "pages" })}
          />
        </View>
        {f.values.mode === "ayahs" ? (
          <>
            <ChoicePicker
              label="سورة البداية"
              value={String(f.values.startSurah)}
              choices={surahChoices}
              onChange={(s) =>
                f.update({ startSurah: Number(s), startAyah: "1" })
              }
            />
            <Field
              label="آية البداية وفق ترقيم قالون"
              keyboardType="number-pad"
              value={f.values.startAyah}
              onChangeText={(v) => f.update({ startAyah: v })}
              style={styles.ltr}
            />
            <ChoicePicker
              label="سورة النهاية"
              value={String(f.values.endSurah)}
              choices={surahChoices}
              onChange={(s) =>
                f.update({
                  endSurah: Number(s),
                  endAyah: String(
                    e.catalog?.surahs.find((a) => a.number === Number(s))
                      ?.ayah_count ?? 1,
                  ),
                })
              }
            />
            <Field
              label="آية النهاية وفق ترقيم قالون"
              keyboardType="number-pad"
              value={f.values.endAyah}
              onChangeText={(v) => f.update({ endAyah: v })}
              style={styles.ltr}
            />
          </>
        ) : (
          <>
            <Field
              label={`صفحة البداية (1–${e.catalog.edition.page_count})`}
              keyboardType="number-pad"
              value={f.values.startPage}
              onChangeText={(v) => f.update({ startPage: v })}
              style={styles.ltr}
            />
            <Field
              label="عدد الصفحات المطلوب"
              keyboardType="decimal-pad"
              value={f.values.pageLength}
              onChangeText={(v) => f.update({ pageLength: v })}
              style={styles.ltr}
            />
            <View style={styles.rail}>
              <FlatList
                horizontal
                data={["1", "1.5", "2", "2.5", "3"]}
                keyExtractor={(v) => v}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: f.values.pageLength === item,
                    }}
                    onPress={() => f.update({ pageLength: item })}
                    style={({ pressed }) => [
                      styles.chip,
                      f.values.pageLength === item ? styles.selectedChip : null,
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Copy
                      bold
                      color={
                        f.values.pageLength === item
                          ? t.colors.surface
                          : t.colors.brown
                      }
                    >
                      {item}
                    </Copy>
                  </Pressable>
                )}
              />
            </View>
            {fractional ? (
              <>
                <Copy color={t.colors.primary}>
                  الـ API يحدد صفحات الآيات ولا يوفر مواضع الأسطر؛ حدد آية
                  النهاية بنفسك لضبط نصف الصفحة أو أي جزء، دون تقدير آلي غير
                  موثوق.
                </Copy>
                <ChoicePicker
                  label="سورة آية النهاية في الصفحة الأخيرة"
                  value={String(f.values.endSurah)}
                  choices={surahChoices}
                  onChange={(s) =>
                    f.update({ endSurah: Number(s), endAyah: "" })
                  }
                />
                <Field
                  label="رقم آية نهاية الجزء المطلوب"
                  keyboardType="number-pad"
                  value={f.values.endAyah}
                  onChangeText={(v) => f.update({ endAyah: v })}
                  style={styles.ltr}
                />
              </>
            ) : null}
          </>
        )}
        <ErrorBox message={f.error || f.preview.error} />
        {start && end ? (
          <View style={styles.preview}>
            <Copy bold color={t.colors.brown}>
              المقطع المحدد · {f.preview.range.length} آية
            </Copy>
            <Copy>
              سورة {start.surah_number}، آية {start.number} ← سورة{" "}
              {end.surah_number}، آية {end.number}
            </Copy>
            <Copy>
              الصفحات {start.page}–{end.page} من مصحف المصدر
            </Copy>
          </View>
        ) : null}
        <Copy color={t.colors.subtle}>
          درجة البداية {q.institution?.evaluation_initial_score ?? 20}/20؛ كل
          تنبيه −0.25، وكل خطأ −0.50. التجويد مستقل.
        </Copy>
        <Button
          label="بدء التقييم وحفظ المسودة"
          icon="play"
          loading={e.busy}
          disabled={!f.preview.range.length || !f.studentId}
          onPress={() =>
            void f.start().then((ok) => {
              if (ok) onStarted();
            })
          }
        />
      </Card>
      {q.membership?.role === "imam" ? (
        <Card>
          <Button
            label={
              settings
                ? "إغلاق إعداد درجة البداية"
                : "إعداد درجة البداية المعتمدة"
            }
            tone="secondary"
            icon="settings"
            onPress={() => setSettings((v) => !v)}
          />
          {settings ? (
            <>
              <Field
                label="درجة البداية الافتراضية (0–20)"
                value={f.initialScore}
                onChangeText={f.setInitialScore}
                keyboardType="decimal-pad"
                style={styles.ltr}
              />
              <Copy color={t.colors.subtle}>
                تُطبق على التقييمات الجديدة فقط؛ تبقى قاعدة كل تقييم سابق
                محفوظة.
              </Copy>
              <Button
                label="حفظ درجة البداية"
                tone="secondary"
                loading={q.busy}
                onPress={() => void f.saveInitialScore()}
              />
            </>
          ) : null}
        </Card>
      ) : null}
    </View>
  );
});
interface ModeProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}
function Mode({ label, selected, onPress }: ModeProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.mode,
        selected ? styles.selectedChip : null,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Copy
        bold
        size={15}
        color={selected ? t.colors.surface : t.colors.brown}
        style={styles.center}
      >
        {label}
      </Copy>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  stack: { gap: t.spacing.md },
  segment: {
    flexDirection: "row-reverse",
    padding: t.spacing.xs,
    backgroundColor: t.colors.muted,
    borderRadius: t.radius.sm,
    gap: t.spacing.xs,
  },
  mode: {
    flex: 1,
    minHeight: 48,
    borderRadius: t.radius.sm,
    paddingHorizontal: t.spacing.sm,
    justifyContent: "center",
  },
  selectedChip: { backgroundColor: t.colors.primary },
  center: { textAlign: "center" },
  ltr: { textAlign: "left", writingDirection: "ltr" },
  preview: {
    padding: t.spacing.md,
    backgroundColor: t.colors.primarySoft,
    borderRadius: t.radius.sm,
    gap: t.spacing.sm,
  },
  rail: { minHeight: 56 },
  chips: {
    gap: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    flexDirection: "row",
    alignItems: "center",
  },
  chip: {
    height: 48,
    minWidth: 56,
    paddingHorizontal: t.spacing.md,
    justifyContent: "center",
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.muted,
  },
});
