import { useState } from "react";
import { View, FlatList, StyleSheet } from "react-native";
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
import { saveCompetition, dateLabel, today } from "@/services/quranService";
import { theme as t } from "@/constants/theme";
export function CompetitionsScreen() {
  const q = useQuran();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [season, setSeason] = useState("summer");
  const [date, setDate] = useState(today());
  const [location, setLocation] = useState("جامع الاستقامة بمساكن");
  const [material, setMaterial] = useState("");
  const [conditions, setConditions] = useState("");
  const admin = q.membership?.role === "imam";
  return (
    <Screen
      title="المسابقات القرآنية"
      subtitle="اجتهاد وتنافس في الخير"
      scroll={false}
    >
      <FlatList
        data={q.competitions}
        keyExtractor={(c) => c.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.header}>
            <Card>
              <Copy bold size={25}>
                مواسم التنافس والإنجاز
              </Copy>
              <Copy color={t.colors.subtle}>
                المواد والمواعيد المنشورة من المؤسسة. لا تُعرض نتائج غير معتمدة.
              </Copy>
            </Card>
            {admin ? (
              <Button
                label={open ? "إغلاق النموذج" : "إنشاء مسابقة"}
                icon="award"
                onPress={() => setOpen((v) => !v)}
              />
            ) : null}
            {admin && open ? (
              <Card>
                <Field
                  label="اسم المسابقة"
                  value={title}
                  onChangeText={setTitle}
                />
                <Button
                  tone="secondary"
                  label={season === "summer" ? "الموسم: صيفي" : "الموسم: شتوي"}
                  onPress={() =>
                    setSeason((s) => (s === "summer" ? "winter" : "summer"))
                  }
                />
                <Field
                  label="تاريخ الاختبار YYYY-MM-DD"
                  value={date}
                  onChangeText={setDate}
                  style={styles.ltr}
                />
                <Field
                  label="مكان الاختبار"
                  value={location}
                  onChangeText={setLocation}
                />
                <Field
                  label="السور والأحزاب المطلوبة"
                  value={material}
                  onChangeText={setMaterial}
                  multiline
                />
                <Field
                  label="شروط النجاح"
                  value={conditions}
                  onChangeText={setConditions}
                  multiline
                />
                <Button
                  label="نشر المسابقة"
                  loading={q.busy}
                  onPress={() =>
                    void q.run(async () => {
                      await saveCompetition(
                        {
                          title,
                          season,
                          test_date: date,
                          location,
                          material,
                          conditions,
                        },
                        q.institution!.id,
                        q.session!.user.id,
                      );
                      setOpen(false);
                      setTitle("");
                      setMaterial("");
                    })
                  }
                />
              </Card>
            ) : null}
            <Section title="المسابقات المنشورة" />
          </View>
        }
        ListEmptyComponent={
          <Empty
            title="لا توجد مسابقات منشورة"
            message="ستظهر المواعيد والمواد بعد نشرها من الإمام."
            icon="award"
          />
        }
        ItemSeparatorComponent={() => <View style={styles.spacer} />}
        renderItem={({ item }) => (
          <Card>
            <Copy color={t.colors.primary} size={14} bold>
              {item.season === "summer"
                ? "المسابقة الصيفية"
                : "المسابقة الشتوية"}
            </Copy>
            <Copy bold size={25}>
              {item.title}
            </Copy>
            <Copy>المادة: {item.material}</Copy>
            <Copy>الموعد: {dateLabel(item.test_date)}</Copy>
            <Copy>المكان: {item.location}</Copy>
            {item.conditions ? (
              <Copy color={t.colors.subtle}>
                شروط النجاح: {item.conditions}
              </Copy>
            ) : null}
            <Copy color={t.colors.subtle} size={14}>
              إدارة النتائج والجوائز ليست مفعّلة بعد؛ لا توجد نتيجة منشورة هنا.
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
  ltr: { textAlign: "left", writingDirection: "ltr" },
  spacer: { height: 16 },
});
