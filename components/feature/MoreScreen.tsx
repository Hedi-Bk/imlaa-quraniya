import { useState, useEffect } from "react";
import {
  View,
  Pressable,
  StyleSheet,
  Linking,
  FlatList,
  LayoutAnimation,
  UIManager,
  Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen } from "@/components/layout/Screen";
import { Copy, Button, Card, Field, Section, ErrorBox } from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import {
  addGroup,
  saveSettings,
  saveMembershipName,
  signOut,
  phoneNumber,
  dateLabel,
  listSurahs,
  type SurahOption,
} from "@/services/quranService";
import { useAlert } from "@/template";
import { theme as t } from "@/constants/theme";
import { AssistantManagement } from "./AssistantManagement";
export function MoreScreen() {
  const q = useQuran();
  const router = useRouter();
  const params = useLocalSearchParams<{ section?: string }>();
  const { showAlert } = useAlert();
  const admin = q.membership?.role === "imam";
  const canContactInstitution =
    q.membership?.role === "assistant" || q.membership?.role === "guardian";
  const [settings, setSettings] = useState(false);
  const [groupsOpen, setGroupsOpen] = useState(false);
  const showSettings = settings || params.section === "settings";
  const showGroups = groupsOpen || params.section === "groups";
  const toggleSurahs = () => {
    if (Platform.OS === "android") {
      UIManager.setLayoutAnimationEnabledExperimental?.(true);
    }
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSurahsOpen((value) => !value);
  };
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [groupName, setGroupName] = useState("");
  const [surahs, setSurahs] = useState<SurahOption[]>([]);
  const [selectedSurahs, setSelectedSurahs] = useState<number[]>([]);
  const [surahsOpen, setSurahsOpen] = useState(false);
  const [surahError, setSurahError] = useState("");
  const [assistantsOpen, setAssistantsOpen] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [fixStart, setFixStart] = useState("");
  const [fixEnd, setFixEnd] = useState("");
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
      setStart(q.institution.summer_start ?? "");
      setEnd(q.institution.summer_end ?? "");
      setFixStart(q.institution.consolidation_start ?? "");
      setFixEnd(q.institution.consolidation_end ?? "");
      setTime(q.institution.session_time ?? "");
      setWeeklyDays(q.institution.weekly_days?.length ? q.institution.weekly_days : [6, 0]);
    }
    setImamName(q.membership?.display_name ?? "");
  }, [q.institution, q.membership, settings]);
  useEffect(() => {
    if (!showGroups) return;
    void listSurahs()
      .then(setSurahs)
      .catch((e) => setSurahError(e instanceof Error ? e.message : "تعذر تحميل السور"));
  }, [showGroups]);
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
    <Screen title="المزيد" subtitle="المؤسسة، التواصل وإعدادات الحساب">
      <Card>
        <View style={styles.identity}>
          <View style={styles.mark}>
            <Feather name="book-open" color={t.colors.primary} size={28} />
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
        <Copy color={t.colors.subtle}>
          الشعار الأصلي لم يُرفق بعد؛ الرمز الحالي ليس شعار المؤسسة.
        </Copy>
      </Card>
      <Section title="أقسام المؤسسة" />
      <View style={styles.menu}>
        <MenuRow
          icon="award"
          title="المسابقات القرآنية"
          hint="الصيفية والشتوية"
          onPress={() => router.push("/competitions")}
        />
        <MenuRow
          icon="bell"
          title="الإشعارات"
          hint={`${q.notices.length} إشعارات داخل التطبيق`}
          onPress={() => router.push("/notifications")}
        />
        <MenuRow
          icon="book"
          title="التقييم والمصحف المعتمد"
          hint="Quranpedia رقم 7 · الحفظ والتجويد مستقلان"
          onPress={() => router.push("/evaluation")}
        />
        {admin ? (
          <MenuRow
            icon="settings"
            title="إعدادات المؤسسة"
            hint="الاسم، الاتصال، والدورات العامة"
            onPress={() => {
              setGroupsOpen(false);
              setSettings((v) => !v);
            }}
          />
        ) : null}
        {admin ? (
          <MenuRow
            icon="grid"
            title="إعدادات الحلقة"
            hint="إنشاء الحلقات وتحديد السور المطلوبة"
            onPress={() => {
              setSettings(false);
              setGroupsOpen((v) => !v);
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
              setGroupsOpen(false);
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
            <Field
              label="بداية دورة الحفظ"
              value={start}
              onChangeText={setStart}
              style={styles.ltr}
            />
            <Field
              label="نهاية دورة الحفظ"
              value={end}
              onChangeText={setEnd}
              style={styles.ltr}
            />
            <Field
              label="بداية دورة التثبيت"
              value={fixStart}
              onChangeText={setFixStart}
              style={styles.ltr}
            />
            <Field
              label="نهاية دورة التثبيت"
              value={fixEnd}
              onChangeText={setFixEnd}
              style={styles.ltr}
            />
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
                      summer_start: start,
                      summer_end: end,
                      consolidation_start: fixStart,
                      consolidation_end: fixEnd,
                    }),
                    saveMembershipName(q.membership!.user_id, imamName),
                  ]),
                )
              }
            />
          </Card>
        </>
      ) : null}
      {admin && showGroups ? (
        <>
          <Section title="إعدادات الحلقة" />
          <Card>
            <Copy bold>إضافة حلقة جديدة</Copy>
            <Field
              label="اسم الحلقة"
              value={groupName}
              onChangeText={setGroupName}
            />
            <Pressable
              onPress={toggleSurahs}
              style={({ pressed }) => [
                styles.surahToggle,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <View style={styles.flex}>
                <Copy bold>السور التي ستتعلمها الحلقة</Copy>
                <Copy size={13} color={t.colors.subtle}>
                  {selectedSurahs.length
                    ? `${selectedSurahs.length} سور محددة`
                    : "اضغط لفتح قائمة السور"}
                </Copy>
              </View>
              <Feather
                name={surahsOpen ? "chevron-up" : "chevron-down"}
                size={21}
                color={t.colors.primary}
              />
            </Pressable>
            {surahsOpen ? (
              <>
                <ErrorBox message={surahError} />
                {!surahs.length && !surahError ? (
                  <Copy color={t.colors.subtle}>
                    لا توجد سور محمّلة بعد. استورد مصحف قالون المعتمد أولًا من
                    قسم التقييم.
                  </Copy>
                ) : null}
                <View style={styles.surahGrid}>
                  {surahs.map((surah) => {
                    const active = selectedSurahs.includes(surah.number);
                    return (
                      <Pressable
                        key={surah.number}
                        onPress={() =>
                          setSelectedSurahs((current) =>
                            active
                              ? current.filter((n) => n !== surah.number)
                              : [...current, surah.number],
                          )
                        }
                        style={[
                          styles.surah,
                          active ? styles.surahActive : null,
                        ]}
                      >
                        <Copy
                          color={active ? t.colors.surface : t.colors.brown}
                        >
                          {surah.number}. {surah.name}
                        </Copy>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}
            <Button
              label="إضافة الحلقة"
              tone="secondary"
              loading={q.busy}
              onPress={() => {
                void q.run(async () => {
                  await addGroup(q.institution!.id, groupName, selectedSurahs);
                  setGroupName("");
                  setSelectedSurahs([]);
                  setSurahsOpen(false);
                });
              }}
            />
          </Card>
          <Section title="الحلقات الحالية" aside={`${q.groups.length} حلقات`} />
          {q.groups.length ? (
            q.groups.map((group) => (
              <Card key={group.id}>
                <View style={styles.groupRow}>
                  <View style={styles.menuIcon}>
                    <Feather name="grid" color={t.colors.primary} size={21} />
                  </View>
                  <View style={styles.flex}>
                    <Copy bold size={19}>
                      {group.name}
                    </Copy>
                    <Copy size={13} color={t.colors.subtle}>
                      {q.students.filter(
                        (student) =>
                          student.group_id === group.id && !student.archived,
                      ).length}{" "}
                      تلاميذ نشطون
                    </Copy>
                  </View>
                </View>
              </Card>
            ))
          ) : (
            <Card>
              <Copy color={t.colors.subtle}>
                لا توجد حلقات بعد. أنشئ أول حلقة من الحقل أعلاه.
              </Copy>
            </Card>
          )}
          <Section title="آخر العمليات الإدارية" />
          <FlatList
            scrollEnabled={false}
            data={q.audit.slice(0, 15)}
            keyExtractor={(a) => a.id}
            ItemSeparatorComponent={() => <View style={styles.spacer} />}
            ListEmptyComponent={
              <Copy color={t.colors.subtle}>لا توجد عمليات مسجلة بعد.</Copy>
            }
            renderItem={({ item }) => (
              <Card>
                <Copy>
                  {item.action
                    .replace("q_students:INSERT", "إضافة تلميذ")
                    .replace("q_students:UPDATE", "تعديل بيانات تلميذ")
                    .replace("q_notes:INSERT", "إضافة ملاحظة")
                    .replace("q_competitions:INSERT", "نشر مسابقة")}
                </Copy>
                <Copy size={13} color={t.colors.subtle}>
                  {dateLabel(item.created_at)} ·{" "}
                  {q.membership?.user_id === item.actor_id
                    ? q.membership.display_name
                    : "مسؤول المؤسسة"}
                </Copy>
              </Card>
            )}
          />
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
      <Button
        label="تسجيل الخروج"
        icon="log-out"
        tone="secondary"
        loading={q.busy}
        onPress={() => void q.run(signOut)}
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
    backgroundColor: t.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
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
