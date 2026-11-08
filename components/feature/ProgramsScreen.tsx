import { useState } from "react";
import { View, FlatList, Pressable, StyleSheet } from "react-native";
import { Screen } from "@/components/layout/Screen";
import {
  Copy,
  Button,
  Card,
  Field,
  Empty,
  Section,
} from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import { publishProgram, today, dateLabel } from "@/services/quranService";
import { theme as t } from "@/constants/theme";
export function ProgramsScreen() {
  const q = useQuran();
  const [open, setOpen] = useState(false);
  const [gid, setGid] = useState("");
  const [date, setDate] = useState(today());
  const [material, setMaterial] = useState("");
  const [notes, setNotes] = useState("");
  const admin = q.membership?.role === "imam";
  return (
    <Screen
      title="برنامج الحفظ"
      subtitle="مواعيد واضحة وخطوات حفظ منتظمة"
      scroll={false}
    >
      <FlatList
        data={q.programs}
        keyExtractor={(p) => p.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Card>
              <Copy bold size={23}>
                حلقة نهاية الأسبوع
              </Copy>
              <Copy>
                {q.institution?.weekly_days
                  ?.map((day) =>
                    ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"][day],
                  )
                  .join(" و")}{" "}
                · {q.institution?.session_time}
              </Copy>
              <Copy color={t.colors.subtle}>
                دورة الحفظ:{" "}
                {dateLabel(q.institution?.summer_start ?? "2026-06-22")} إلى{" "}
                {dateLabel(q.institution?.summer_end ?? "2026-07-29")}
              </Copy>
              <Copy color={t.colors.subtle}>
                دورة التثبيت:{" "}
                {dateLabel(q.institution?.consolidation_start ?? "2026-08-01")}{" "}
                إلى{" "}
                {dateLabel(q.institution?.consolidation_end ?? "2026-08-29")}
              </Copy>
              <Copy color={t.colors.primary} size={14}>
                الدورات الصيفية: الاثنين والثلاثاء والأربعاء فقط. لا تُلغي
                الجدول الأسبوعي تلقائيًا.
              </Copy>
            </Card>
            {admin ? (
              <Button
                label={open ? "إغلاق نموذج النشر" : "نشر برنامج جديد"}
                icon={open ? "x" : "plus"}
                onPress={() => setOpen((v) => !v)}
              />
            ) : null}
            {admin && open ? (
              <Card>
                <Copy bold>الحلقة المستهدفة</Copy>
                <View style={styles.wrap}>
                  <FlatList
                    horizontal
                    data={q.groups}
                    keyExtractor={(g) => g.id}
                    contentContainerStyle={styles.chips}
                    showsHorizontalScrollIndicator={false}
                    renderItem={({ item }) => (
                      <Pressable
                        onPress={() => setGid(item.id)}
                        style={({ pressed }) => [
                          styles.chip,
                          (gid || q.groups[0]?.id) === item.id
                            ? styles.active
                            : null,
                          { opacity: pressed ? 0.6 : 1 },
                        ]}
                      >
                        <Copy
                          color={
                            (gid || q.groups[0]?.id) === item.id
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
                <Field
                  label="مادة الحفظ: السورة والآيات أو الصفحات"
                  value={material}
                  onChangeText={setMaterial}
                  placeholder="اكتب مادة الحفظ دون إدخال النص القرآني"
                />
                <Field
                  label="ملاحظات البرنامج"
                  value={notes}
                  onChangeText={setNotes}
                  multiline
                />
                <Button
                  label="نشر وإشعار الأولياء"
                  loading={q.busy}
                  onPress={() => {
                    void q.run(async () => {
                      await publishProgram(
                        gid || q.groups[0]?.id || "",
                        date,
                        material,
                        notes,
                      );
                      setOpen(false);
                      setMaterial("");
                      setNotes("");
                    });
                  }}
                />
              </Card>
            ) : null}
            <Section
              title="البرامج المنشورة"
              aside={`${q.programs.length} برامج`}
            />
          </View>
        }
        ListEmptyComponent={
          <Empty
            title="البرنامج لم يُنشر بعد"
            message="يظهر هنا فقط ما ينشره الإمام فعليًا للحلقة."
          />
        }
        ItemSeparatorComponent={() => <View style={styles.spacer} />}
        renderItem={({ item }) => (
          <Card>
            <View style={styles.top}>
              <Copy color={t.colors.primary} bold size={14}>
                {q.groups.find((g) => g.id === item.group_id)?.name}
              </Copy>
              <Copy color={t.colors.subtle} size={13}>
                {dateLabel(item.session_date)}
              </Copy>
            </View>
            <Copy bold size={23}>
              {item.material}
            </Copy>
            {item.notes ? (
              <Copy color={t.colors.subtle}>{item.notes}</Copy>
            ) : null}
            <Copy color={t.colors.success} size={13}>
              برنامج منشور
            </Copy>
          </Card>
        )}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
  header: { gap: 18, paddingBottom: 16 },
  wrap: { minHeight: 48 },
  chips: { gap: 8, alignItems: "center" },
  chip: {
    height: 44,
    borderRadius: 22,
    paddingHorizontal: 16,
    justifyContent: "center",
    backgroundColor: t.colors.muted,
  },
  active: { backgroundColor: t.colors.primary },
  ltr: { textAlign: "left", writingDirection: "ltr" },
  spacer: { height: 12 },
  top: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    gap: 8,
  },
});
