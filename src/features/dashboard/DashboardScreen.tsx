import { View, StyleSheet, Pressable, FlatList } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter, type Href } from "expo-router";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/features/evaluations/hooks/useEvaluations";
import { useViewport } from "@/hooks/useViewport";
import { useState } from "react";
import { Screen } from "@/components/layout/Screen";
import { Copy, Button, Card, Section, Empty } from "@/components/ui/Primitives";
import { theme as t } from "@/constants/theme";
import { dateLabel, upcomingDays } from "@/services/quranService";
export function DashboardScreen() {
  const q = useQuran();
  const evaluations = useEvaluations();
  const router = useRouter();
  const { wide } = useViewport();
  const parent = q.membership?.role === "guardian";
  const admin = q.membership?.role === "imam";
  const [childId, setChildId] = useState("");
  const child = q.students.find((s) => s.id === childId) ?? q.students[0];
  const days = upcomingDays(q.institution?.weekly_days ?? [6, 0]);
  const sessions = q.sessions.filter((s) => s.status === "approved");
  const childAttendance = q.attendance.filter(
    (a) =>
      a.student_id === child?.id && sessions.some((s) => s.id === a.session_id),
  );
  const present = childAttendance.filter((a) => !a.absent).length;
  const rate = childAttendance.length
    ? Math.round((present / childAttendance.length) * 100)
    : null;
  const approvedEvaluations = parent
    ? evaluations.records
        .filter(
          (record) =>
            record.status !== "draft" &&
            q.students.some((student) => student.id === record.student_id),
        )
        .slice(0, 5)
    : [];
  return (
    <Screen title="الرئيسية">
      <View style={styles.greeting}>
        <View>
          <Copy color={t.colors.subtle} size={14}>
            السلام عليكم ورحمة الله
          </Copy>
          <Copy bold size={26}>
            {q.membership?.display_name}
          </Copy>
        </View>
        <View style={styles.role}>
          <Copy size={12} color={t.colors.primary} bold>
            {parent
              ? "ولي تلميذ"
              : q.membership?.role === "assistant"
                ? "إمام مساعد"
                : "الإمام الرئيسي"}
          </Copy>
        </View>
      </View>
      <View style={styles.hero}>
        <Image
          source={require("@/assets/images/mosque-hero.webp")}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
        />
        <View style={styles.overlay} />
        <View style={styles.heroContent}>
          <View style={styles.badge}>
            <Feather name="book-open" size={17} color={t.colors.gold} />
            <Copy size={13} color={t.colors.surface}>
              {q.institution?.name ?? ""}
            </Copy>
          </View>
          <Copy color={t.colors.surface} bold size={28}>
            {parent ? "نرافق أبناءكم خطوة بخطوة" : "يوم جديد في رحاب القرآن"}
          </Copy>
          <Copy color={t.colors.surface}>
            {parent
              ? "الحضور والبرنامج والملاحظات المعتمدة."
              : "ابدأ بالحضور، وامنح كل تلميذ اهتمامه."}
          </Copy>
        </View>
      </View>
      {parent && q.students.length > 1 ? (
        <View style={styles.chips}>
          <FlatList
            horizontal
            data={q.students}
            keyExtractor={(s) => s.id}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipContent}
            renderItem={({ item }) => (
              <Pressable
                onPress={() => setChildId(item.id)}
                style={({ pressed }) => [
                  styles.chip,
                  item.id === child?.id ? styles.chipActive : null,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Copy
                  color={
                    item.id === child?.id ? t.colors.surface : t.colors.brown
                  }
                >
                  {item.full_name}
                </Copy>
              </Pressable>
            )}
          />
        </View>
      ) : null}
      {parent && !child ? (
        <Empty
          title="لم يُربط أي ابن بعد"
          message="يربط الإمام حسابك بأبنائك قبل ظهور سجلاتهم."
          icon="users"
        />
      ) : (
        <>
          <View style={styles.stats}>
            <Stat
              value={
                parent
                  ? String(present)
                  : String(q.students.filter((s) => !s.archived).length)
              }
              label={parent ? "حصة حضرها" : "تلميذ نشط"}
              icon={parent ? "check-circle" : "users"}
            />
            <Stat
              value={
                parent
                  ? rate === null
                    ? "—"
                    : `${rate}%`
                  : String(q.groups.length)
              }
              label={parent ? "نسبة الحضور" : "حلقات قرآنية"}
              icon={parent ? "pie-chart" : "grid"}
            />
            <Stat
              value={
                parent
                  ? String(childAttendance.length - present)
                  : String(sessions.length)
              }
              label={parent ? "مرات غياب" : "حصص معتمدة"}
              icon="calendar"
            />
          </View>
          {parent ? (
            <Button
              label="سجل حضور الأبناء"
              icon="check-square"
              onPress={() => router.push("/(tabs)/attendance")}
            />
          ) : null}
        </>
      )}
      <Section title="موعدنا في الحلقة" aside="البرنامج الأسبوعي" />
      <Card>
        <View style={styles.scheduleHead}>
          <Feather name="clock" color={t.colors.primary} size={22} />
          <Copy bold>{q.institution?.session_time}</Copy>
        </View>
        <View style={[styles.days, wide ? styles.daysWide : null]}>
          {days.map((d) => (
            <View key={d.date} style={styles.day}>
              <Copy bold size={21}>
                {d.day}
              </Copy>
              <Copy color={t.colors.subtle} size={14}>
                {dateLabel(d.date)}
              </Copy>
              <View style={styles.dayBadge}>
                <Copy color={t.colors.success} size={12}>
                  موعد الحلقة
                </Copy>
              </View>
            </View>
          ))}
        </View>
      </Card>
      {admin ? (
        <>
          <Section title="لوحة إدارة الإمام" aside="إدارة المؤسسة" />
          <Card>
            <Copy bold size={21}>
              إدارة الحلقة والتلاميذ
            </Copy>
            <Copy color={t.colors.subtle}>
              أضف تلميذًا جديدًا، راجع بيانات الأولياء، أو أنشئ حلقة من إعدادات
              المؤسسة.
            </Copy>
            <Button
              label="إضافة تلميذ"
              icon="user-plus"
              onPress={() => router.push("/(tabs)/students")}
            />
            <Button
              label="تسجيل حضور الحصة"
              icon="check-square"
              onPress={() => router.push("/(tabs)/attendance")}
            />
            <Button
              label="إدارة الحلقات"
              icon="grid"
              tone="secondary"
              onPress={() => router.push("/groups" as Href)}
            />
            <Button
              label="فتح التقييم والأرشيف"
              tone="secondary"
              icon="book-open"
              onPress={() => router.push("/evaluation")}
            />
          </Card>
        </>
      ) : null}
      {parent ? (
        <Card>
          <Copy bold size={22}>تقييمات الأبناء المعتمدة</Copy>
          {approvedEvaluations.length ? (
            <View style={styles.results}>
              {approvedEvaluations.map((record) => (
                <View key={record.id} style={styles.result}>
                  <View style={styles.resultHead}>
                    <Copy bold style={styles.flex}>
                      {q.students.find((s) => s.id === record.student_id)
                        ?.full_name ?? "تلميذ"}
                    </Copy>
                    <Copy size={13} color={t.colors.subtle}>
                      {dateLabel(record.session_date)}
                    </Copy>
                  </View>
                  <View style={styles.resultScores}>
                    <Copy color={t.colors.primary} bold>
                      الحفظ: {record.memorization_score ?? "—"}/20
                    </Copy>
                    <Copy color={t.colors.brown} bold>
                      التجويد: {record.tajweed_score ?? "—"}/20
                    </Copy>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Copy color={t.colors.subtle}>
              لا توجد نتائج معتمدة لأبنائك بعد.
            </Copy>
          )}
          <Button
            label="عرض كل النتائج المعتمدة"
            tone="secondary"
            icon="book-open"
            onPress={() => router.push("/evaluation")}
          />
        </Card>
      ) : q.membership?.role === "assistant" ? (
        <Card>
          <Copy bold size={22}>التقييم والأرشيف</Copy>
          <Button
            label="فتح التقييم والأرشيف"
            tone="secondary"
            icon="book-open"
            onPress={() => router.push("/evaluation")}
          />
        </Card>
      ) : null}
      <View style={styles.info}>
        <Feather name="shield" color={t.colors.subtle} size={17} />
        <Copy color={t.colors.subtle} size={13} style={styles.flex}>
          بيانات فعلية من المؤسسة؛ لا توجد نتائج أو تلاميذ تجريبيون. يتم تحديث
          البيانات كل 30 ثانية.
        </Copy>
      </View>
    </Screen>
  );
}
function Stat({
  value,
  label,
  icon,
}: {
  value: string;
  label: string;
  icon: keyof typeof Feather.glyphMap;
}) {
  return (
    <View style={styles.stat}>
      <Feather name={icon} size={21} color={t.colors.primary} />
      <Copy size={27} bold style={styles.center}>
        {value}
      </Copy>
      <Copy size={12} color={t.colors.subtle} style={styles.center}>
        {label}
      </Copy>
    </View>
  );
}
const styles = StyleSheet.create({
  greeting: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  role: {
    backgroundColor: t.colors.primarySoft,
    paddingHorizontal: 15,
    paddingVertical: 6,
    borderRadius: 20,
  },
  hero: {
    height: 215,
    marginTop: 19,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: t.colors.brown,
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: t.colors.overlay,
  },
  heroContent: { padding: 24, flex: 1, justifyContent: "flex-end", gap: 10 },
  badge: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-end",
  },
  stats: { flexDirection: "row-reverse", gap: 10 },
  stat: {
    flex: 1,
    backgroundColor: t.colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: t.colors.border,
    paddingVertical: 18,
    paddingHorizontal: 6,
    alignItems: "center",
    gap: 8,
  },
  center: { textAlign: "center" },
  scheduleHead: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  days: { flexDirection: "row-reverse", gap: 12 },
  daysWide: { gap: 24 },
  day: {
    flex: 1,
    padding: 16,
    backgroundColor: t.colors.background,
    borderRadius: 16,
    gap: 6,
  },
  dayBadge: {
    alignSelf: "flex-end",
    paddingHorizontal: 8,
    paddingVertical: 2,
    backgroundColor: t.colors.successSoft,
    borderRadius: 8,
  },
  programTop: { flexDirection: "row-reverse", gap: 14, alignItems: "center" },
  programIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: t.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  flex: { flex: 1 },
  info: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
    padding: 4,
  },
  chips: { minHeight: 48 },
  chipContent: { gap: 8, alignItems: "center" },
  chip: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: t.colors.muted,
    justifyContent: "center",
  },
  chipActive: { backgroundColor: t.colors.primary },
  results: { gap: 8 },
  result: {
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: t.colors.background,
  },
  resultHead: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  resultScores: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    gap: 8,
  },
});
