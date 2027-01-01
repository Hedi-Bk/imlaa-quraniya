import { useState, useEffect } from "react";
import {
  View,
  Pressable,
  StyleSheet,
  Linking,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter, type Href } from "expo-router";
import { Screen } from "@/components/layout/Screen";
import { Copy, Button, Card, Field, Section } from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import {
  saveSettings,
  saveMembershipName,
  signOut,
  phoneNumber,
  changePassword,
} from "@/services/quranService";
import { emitToast, useAlert } from "@/shared/feedback";
import { unregisterPushToken } from "@/infrastructure/push/pushService";
import { theme as t } from "@/constants/theme";
import { AssistantManagement } from "@/features/assistants/AssistantManagement";
export function MoreScreen() {
  const q = useQuran();
  const router = useRouter();
  const { showAlert } = useAlert();
  const admin = q.membership?.role === "imam";
  const guardian = q.membership?.role === "guardian";
  const canContactInstitution =
    q.membership?.role === "assistant" || guardian;
  const [settings, setSettings] = useState(false);
  const showSettings = settings;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [assistantsOpen, setAssistantsOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [time, setTime] = useState("");
  const [imamName, setImamName] = useState("");
  const [weeklyDays, setWeeklyDays] = useState<number[]>([6, 0]);
  const dayOptions = [
    { value: 6, label: "السبت" },
    { value: 0, label: "الأحد" },
    { value: 1, label: "الاثنين" },
    { value: 2, label: "الثلاثاء" },
    { value: 3, label: "الأربعاء" },
    { value: 4, label: "الخميس" },
    { value: 5, label: "الجمعة" },
  ];
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (q.institution) {
      setName(q.institution.name ?? "");
      setPhone(q.institution.phone || "28614006");
      setTime(q.institution.session_time ?? "");
      setWeeklyDays(q.institution.weekly_days?.length ? q.institution.weekly_days : [6, 0]);
    }
    setImamName(q.membership?.display_name ?? "");
  }, [q.institution, q.membership, settings]);
  /* eslint-enable react-hooks/set-state-in-effect */
  async function contact(whatsapp: boolean) {
    try {
      const p = phoneNumber(q.institution?.phone ?? "28614006");
      await Linking.openURL(
        whatsapp ? `https://wa.me/216${p}` : `tel:+216${p}`,
      );
    } catch {
      showAlert("تعذر فتح التطبيق", "تحقق من رقم الاتصال أو استخدمه مباشرة.");
    }
  }
  return (
    <Screen
      title="المزيد"
      subtitle="المؤسسة، التواصل وإعدادات الحساب"
      showHeaderActions={false}
      showBackButton
    >
      <Card>
        <View style={styles.identity}>
          <View style={styles.mark}>
            <Image
              source={require("@/assets/images/logo_estiqama.jpeg")}
              style={styles.logo}
              contentFit="contain"
            />
          </View>
          <View style={styles.flex}>
            <Copy bold size={22}>
              {q.institution?.name || "جامع الاستقامة بمساكن"}
            </Copy>
            <Copy color={t.colors.subtle} size={14}>
              مساكن · تونس
            </Copy>
          </View>
        </View>
      </Card>
      <Section title="أقسام المؤسسة" />
      <View style={styles.menu}>
        <MenuRow
          icon="award"
          title="المسابقات القرآنية"
          hint="الصيفية والشتوية"
          onPress={() => router.push("/competitions")}
        />
        {guardian ? (
          <MenuRow
            icon="bell"
            title="الإشعارات"
            hint={`${q.notices.length} إشعارات داخل التطبيق`}
            onPress={() => router.push("/notifications")}
          />
        ) : null}
        {admin ? (
          <MenuRow
            icon="settings"
            title="إعدادات المؤسسة"
            hint="الاسم، الاتصال، والدورات العامة"
            onPress={() => {
              setSettings((v) => !v);
            }}
          />
        ) : null}
        {admin ? (
          <MenuRow
            icon="user-check"
            title="إدارة الأئمة المساعدين"
            hint="الحسابات والصلاحيات والحلقات"
            onPress={() => {
              setSettings(false);
              setAssistantsOpen((value) => !value);
            }}
          />
        ) : null}
      </View>
      {admin && assistantsOpen ? <AssistantManagement /> : null}
      {admin && showSettings ? (
        <>
          <Section title="إعدادات المؤسسة" />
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
        </>
      ) : null}
      {canContactInstitution ? (
        <>
          <Section title="تواصل مع المؤسسة" />
          <Card>
            <Copy bold size={25} style={styles.number}>
              +216 {q.institution?.phone || "28614006"}
            </Copy>
            <Button
              label="واتساب المؤسسة"
              icon="message-circle"
              tone="success"
              onPress={() => void contact(true)}
            />
            <Button
              label="اتصال هاتفي"
              icon="phone"
              tone="secondary"
              onPress={() => void contact(false)}
            />
          </Card>
        </>
      ) : null}
      {q.membership?.role === "guardian" ? (
        <>
          <Section title="أمان الحساب" />
          <Card>
            <Field
              label="كلمة سر جديدة"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              hint="8 أحرف على الأقل."
              style={styles.ltr}
            />
            <Button
              label="حفظ كلمة السر"
              icon="lock"
              loading={q.busy}
              disabled={password.length < 8}
              onPress={() =>
                void q.run(async () => {
                  await changePassword(password);
                  setPassword("");
                })
              }
            />
          </Card>
        </>
      ) : null}
      <Button
        label="تسجيل الخروج"
        icon="log-out"
        tone="secondary"
        loading={q.busy}
        onPress={() =>
          void (async () => {
            let pushCleanupError: string | null = null;
            try {
              pushCleanupError = await unregisterPushToken();
            } catch (error) {
              pushCleanupError =
                error instanceof Error ? error.message : "تعذر إلغاء التسجيل";
            }
            const ok = await q.run(signOut, { refresh: false });
            if (ok) {
              if (pushCleanupError)
                emitToast(
                  "تم تسجيل الخروج، لكن تعذر إلغاء تسجيل إشعارات هذا الهاتف.",
                  "error",
                );
              router.replace("/welcome" as Href);
            }
          })()
        }
      />
    </Screen>
  );
}
function MenuRow({
  icon,
  title,
  hint,
  onPress,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, { opacity: pressed ? 0.65 : 1 }]}
    >
      <View style={styles.menuIcon}>
        <Feather name={icon} color={t.colors.primary} size={23} />
      </View>
      <View style={styles.flex}>
        <Copy bold size={19}>
          {title}
        </Copy>
        <Copy size={13} color={t.colors.subtle}>
          {hint}
        </Copy>
      </View>
      <Feather name="chevron-left" color={t.colors.subtle} size={19} />
    </Pressable>
  );
}
const styles = StyleSheet.create({
  identity: { flexDirection: "row-reverse", gap: 14, alignItems: "center" },
  mark: {
    width: 60,
    height: 60,
    borderRadius: 20,
    overflow: "hidden",
    backgroundColor: t.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: { width: "100%", height: "100%" },
  flex: { flex: 1 },
  menu: {
    backgroundColor: t.colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: t.colors.border,
    overflow: "hidden",
  },
  menuRow: {
    minHeight: 88,
    padding: 16,
    gap: 12,
    alignItems: "center",
    flexDirection: "row-reverse",
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
  },
  menuIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: t.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  ltr: { textAlign: "left", writingDirection: "ltr" },
  dayOptions: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  dayOption: {
    borderWidth: 1,
    borderColor: t.colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  dayOptionActive: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
  number: { textAlign: "center", writingDirection: "ltr" },
  spacer: { height: 10 },
  groupRow: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  surahToggle: {
    minHeight: 64,
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
    backgroundColor: t.colors.primarySoft,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  surahGrid: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  surah: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: t.colors.muted,
  },
  surahActive: { backgroundColor: t.colors.primary },
});
