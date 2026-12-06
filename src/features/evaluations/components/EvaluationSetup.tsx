import { memo, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import { useEvaluationSetup } from "@/features/evaluations/hooks/useEvaluationSetup";
import {
  Button,
  Card,
  Copy,
  Empty,
  ErrorBox,
  Field,
} from "@/components/ui/Primitives";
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
  const studentChoices = useMemo(
    () =>
      f.students.map((s) => ({
        value: s.id,
        label: s.full_name,
        hint: q.groups.find((g) => g.id === s.group_id)?.name,
      })),
    [f.students, q.groups],
  );
  const allowedSurahChoices = useMemo(
    () =>
      (e.catalog?.surahs ?? []).filter((surah) =>
        f.allowedSurahs.includes(surah.number),
      ),
    [e.catalog, f.allowedSurahs],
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
        <Copy bold>السور المسموح بها في حلقة التلميذ</Copy>
        {!allowedSurahChoices.length ? (
          <Copy color={t.colors.danger}>
            لا توجد سور مبرمجة لهذه الحلقة. عدّل برنامج الحلقة أولًا.
          </Copy>
        ) : (
          <View style={styles.surahGrid}>
            {allowedSurahChoices.map((surah) => {
              const selected = f.selectedSurahs.includes(surah.number);
              return (
                <Pressable
                  key={surah.number}
                  onPress={() =>
                    f.setSelectedSurahs((current) =>
                      current.includes(surah.number)
                        ? current.filter((value) => value !== surah.number)
                        : [...current, surah.number],
                    )
                  }
                  style={[styles.surah, selected ? styles.selectedChip : null]}
                >
                  <Copy color={selected ? t.colors.surface : t.colors.brown}>
                    {surah.number}. {surah.name}
                  </Copy>
                </Pressable>
              );
            })}
          </View>
        )}
        <Copy color={t.colors.subtle}>
          اختر من 1 إلى {allowedSurahChoices.length} سور؛ لا يمكن تقييم سورة
          خارج برنامج الحلقة.
        </Copy>
        <Field
          label="تاريخ التقييم"
          hint="YYYY-MM-DD"
          value={f.date}
          onChangeText={f.setDate}
          style={styles.ltr}
        />
        <ErrorBox message={f.error || f.preview.error} />
        {start && end ? (
          <View style={styles.preview}>
            <Copy bold color={t.colors.brown}>
              المقطع المحدد · {f.selectedSurahs.length} سور ·{" "}
              {f.preview.range.length} آية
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
  surahGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: t.spacing.xs,
  },
  surah: {
    paddingVertical: t.spacing.sm,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.muted,
  },
});
