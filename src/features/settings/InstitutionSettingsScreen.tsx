import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Screen } from "@/components/layout/Screen";
import { Button, Card, Copy, Field } from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import {
  saveMembershipName,
  saveSettings,
} from "@/services/quranService";
import { theme as t } from "@/constants/theme";

const dayOptions = [
  { value: 6, label: "السبت" },
  { value: 0, label: "الأحد" },
  { value: 1, label: "الاثنين" },
  { value: 2, label: "الثلاثاء" },
  { value: 3, label: "الأربعاء" },
  { value: 4, label: "الخميس" },
  { value: 5, label: "الجمعة" },
];

export function InstitutionSettingsScreen() {
  const q = useQuran();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [time, setTime] = useState("");
  const [imamName, setImamName] = useState("");
  const [weeklyDays, setWeeklyDays] = useState<number[]>([6, 0]);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (q.institution) {
      setName(q.institution.name ?? "");
      setPhone(q.institution.phone || "28614006");
      setTime(q.institution.session_time ?? "");
      setWeeklyDays(
        q.institution.weekly_days?.length
          ? q.institution.weekly_days
          : [6, 0],
      );
    }
    setImamName(q.membership?.display_name ?? "");
  }, [q.institution, q.membership?.display_name]);
  /* eslint-enable react-hooks/set-state-in-effect */

  return (
    <Screen
      title="إعدادات المؤسسة"
      subtitle="الاسم، الاتصال، والدورات العامة"
      showBackButton
    >
      <Card>
        <Field
          label="اسم الإمام الظاهر في لوحة dashboard"
          value={imamName}
          onChangeText={setImamName}
        />
        <Field label="اسم المؤسسة" value={name} onChangeText={setName} />
        <Field
          label="رقم الاتصال الرسمي"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          style={styles.ltr}
        />
        <Field
          label="التوقيت الأسبوعي العام"
          value={time}
          onChangeText={setTime}
        />
        <Copy bold>أيام الحلقة الأسبوعية</Copy>
        <View style={styles.dayOptions}>
          {dayOptions.map((day) => {
            const active = weeklyDays.includes(day.value);
            return (
              <Pressable
                key={day.value}
                onPress={() => {
                  if (active) {
                    if (weeklyDays.length > 1)
                      setWeeklyDays((current) =>
                        current.filter((value) => value !== day.value),
                      );
                  } else {
                    setWeeklyDays((current) => [...current, day.value]);
                  }
                }}
                style={[styles.dayOption, active ? styles.dayOptionActive : null]}
              >
                <Copy color={active ? t.colors.surface : t.colors.brown}>
                  {day.label}
                </Copy>
              </Pressable>
            );
          })}
        </View>
        <Button
          label="حفظ الإعدادات"
          loading={q.busy}
          onPress={() =>
            void q.run(() =>
              Promise.all([
                saveSettings(q.institution!.id, {
                  name,
                  phone,
                  session_time: time,
                  weekly_days: weeklyDays,
                }),
                saveMembershipName(q.membership!.user_id, imamName),
              ]),
            )
          }
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ltr: { textAlign: "left", writingDirection: "ltr" },
  dayOptions: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  dayOption: {
    borderWidth: 1,
    borderColor: t.colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dayOptionActive: {
    backgroundColor: t.colors.primary,
    borderColor: t.colors.primary,
  },
});
