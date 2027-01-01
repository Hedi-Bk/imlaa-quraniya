import { useState, useMemo } from "react";
import {
  FlatList,
  View,
  Pressable,
  StyleSheet,
  Modal,
  ScrollView,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import Svg, { Circle } from "react-native-svg";
import { useQuran } from "@/hooks/useQuran";
import { Screen } from "@/components/layout/Screen";
import {
  Copy,
  Field,
  Button,
  Empty,
  Section,
  Card,
  ErrorBox,
} from "@/components/ui/Primitives";
import { StudentEditor } from "./StudentEditor";
import { theme as t } from "@/constants/theme";
import type { MemorizedProgress, Student } from "@/services/quranService";
import { configure, saveStudent } from "@/services/quranService";
import { useAlert } from "@/shared/feedback";
export function StudentsScreen() {
  const q = useQuran();
  const { showAlert } = useAlert();
  const [search, setSearch] = useState("");
  const [archived, setArchived] = useState(false);
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  const [selected, setSelected] = useState<Student | null>(null);
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState<Student | null>(null);
  const [progress, setProgress] = useState<MemorizedProgress | null>(null);
  const [progressStudent, setProgressStudent] = useState<Student | null>(null);
  const [setupOpen, setSetupOpen] = useState(false);
  const [institutionName, setInstitutionName] = useState("");
  const [setupError, setSetupError] = useState("");
  const admin = q.membership?.role === "imam";
  const guardian = q.membership?.role === "guardian";
  const needsSetup = Boolean(q.session && !q.membership);
  const rows = useMemo(
    () =>
      q.students.filter(
        (s) =>
          (!admin || s.archived === archived) &&
          (!groupFilter || s.group_id === groupFilter) &&
          `${s.full_name} ${s.guardian_phone} ${q.groups.find((g) => g.id === s.group_id)?.name ?? ""}`.includes(
            search,
          ),
      ),
    [q.students, q.groups, search, archived, admin, groupFilter],
  );
  const activeRows = q.students.filter((student) => !student.archived);
  const visibleGroupCount = new Set(
    activeRows.map((student) => student.group_id),
  ).size;
  async function setupInstitution() {
    if (!institutionName.trim()) {
      setSetupError("أدخل اسم الإمام الرئيسي قبل المتابعة.");
      return;
    }
    setSetupError("");
    const ok = await q.run(() => configure(institutionName));
    if (ok) {
      setSetupOpen(false);
      setInstitutionName("");
    }
  }
  function archiveStudent(student: Student) {
    showAlert(
      "أرشفة التلميذ",
      `سيختفي ${student.full_name} من قائمة التلاميذ النشطين مع الاحتفاظ بسجله.`,
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "أرشفة",
          style: "destructive",
          onPress: () => {
            void q.run(() =>
              saveStudent(
                {
                  full_name: student.full_name,
                  guardian_name: student.guardian_name,
                  guardian_phone: student.guardian_phone,
                  age: student.age,
                  group_id: student.group_id,
                  institution_id: student.institution_id,
                  archived: true,
                },
                student.id,
              ),
            );
          },
        },
      ],
    );
  }
  return (
    <Screen
      title={admin || needsSetup ? "التلاميذ" : "أبنائي"}
      subtitle={guardian ? undefined : "كل تلميذ، رحلة تستحق المتابعة"}
      scroll={false}
    >
      <FlatList
        data={rows}
        keyExtractor={(s) => s.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        refreshing={q.loading}
        onRefresh={() => void q.refresh()}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.summary}>
              <Feather name="users" size={32} color={t.colors.primary} />
              <View style={styles.flex}>
                <Copy size={25} bold>
                  {activeRows.length} تلميذًا
                </Copy>
                <Copy color={t.colors.subtle}>
                  في {visibleGroupCount} حلقات · بيانات المؤسسة الفعلية
                </Copy>
              </View>
            </View>
            {needsSetup ? (
              <Card>
                <Copy bold size={20}>
                  لم يتم ربط حسابك بمؤسسة بعد
                </Copy>
                <Copy color={t.colors.subtle}>
                  أكمل تهيئة المؤسسة بحساب الإمام الرئيسي لتظهر صلاحية إضافة
                  التلاميذ.
                </Copy>
                <Button
                  label="تهيئة المؤسسة"
                  icon="settings"
                  onPress={() => setSetupOpen(true)}
                />
              </Card>
            ) : null}
            {admin ? (
              <Button
                label="إضافة تلميذ"
                icon="plus"
                onPress={() => {
                  setSelected(null);
                  setOpen(true);
                }}
              />
            ) : null}
            {!guardian ? (
              <Field
                label="البحث"
                placeholder="الاسم، رقم الولي أو المجموعة"
                value={search}
                onChangeText={setSearch}
              />
            ) : null}
            {admin ? (
              <View style={styles.filters}>
                {[false, true].map((a) => (
                  <Pressable
                    key={String(a)}
                    onPress={() => setArchived(a)}
                    style={({ pressed }) => [
                      styles.filter,
                      archived === a ? styles.filterActive : null,
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Copy
                      color={archived === a ? t.colors.surface : t.colors.brown}
                    >
                      {a ? "المؤرشفون" : "النشطون"}
                    </Copy>
                  </Pressable>
                ))}
              </View>
            ) : null}
            {admin && q.groups.length ? (
              <View style={styles.filters}>
                <Pressable
                  onPress={() => setGroupFilter(null)}
                  style={[styles.filter, !groupFilter ? styles.filterActive : null]}
                >
                  <Copy color={!groupFilter ? t.colors.surface : t.colors.brown}>
                    كل الحلقات
                  </Copy>
                </Pressable>
                {q.groups.map((group) => (
                  <Pressable
                    key={group.id}
                    onPress={() => setGroupFilter(group.id)}
                    style={[styles.filter, groupFilter === group.id ? styles.filterActive : null]}
                  >
                    <Copy color={groupFilter === group.id ? t.colors.surface : t.colors.brown}>
                      {group.name}
                    </Copy>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Section
              title={archived ? "أرشيف التلاميذ" : "قائمة التلاميذ"}
              aside={`${rows.length} تلميذًا`}
            />
          </View>
        }
        ListEmptyComponent={
          <Empty
            icon="users"
            title={
              search
                ? "لا توجد نتائج"
                : needsSetup
                  ? "أكمل تهيئة المؤسسة أولًا"
                  : "لا يوجد تلاميذ بعد"
            }
            message={
              needsSetup
                ? "لا توجد عضوية مرتبطة بحسابك حاليًا."
                : admin
                ? "أضف أول تلميذ ثم أنشئ حساب وليه من ملف التلميذ."
                : "سيظهر أبناؤك بعد ربطهم بحسابك من الإمام."
            }
          />
        }
        ItemSeparatorComponent={() => <View style={styles.spacer} />}
        renderItem={({ item }) => (
          <View style={styles.student}>
            <View style={styles.avatar}>
              <Copy color={t.colors.primary} bold size={25}>
                {item.full_name.slice(0, 1)}
              </Copy>
            </View>
            <View style={styles.flex}>
              <Copy bold size={21}>
                {item.full_name}
              </Copy>
              <Copy size={14} color={t.colors.subtle}>
                {q.groups.find((g) => g.id === item.group_id)?.name} ·{" "}
                {item.age ? `${item.age} سنوات` : "العمر غير محدد"}
              </Copy>
              <Copy
                size={13}
                color={
                  q.links.some((l) => l.student_id === item.id)
                    ? t.colors.success
                    : t.colors.subtle
                }
              >
                {q.links.some((l) => l.student_id === item.id)
                  ? "حساب ولي مرتبط"
                  : "بانتظار ربط الولي"}
              </Copy>
            </View>
            {guardian ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`اختبار اقرا وارتقي ل${item.full_name}`}
                onPress={() => {
                  setProgressStudent(item);
                  setProgress(
                    q.memorizedProgress.find(
                      (studentProgress) => studentProgress.student_id === item.id,
                    ) ?? null,
                  );
                }}
                style={({ pressed }) => [
                  styles.progressScore,
                  { opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Copy bold size={14} color={t.colors.primary}>
                  اقرا وارتقي
                </Copy>
                <Copy bold size={22} color={t.colors.primary}>
                  {(
                    q.memorizedProgress.find(
                      (studentProgress) =>
                        studentProgress.student_id === item.id,
                    )?.scorePercentage ?? 0
                  ).toFixed(2)}%
                </Copy>
              </Pressable>
            ) : null}
            {admin ? (
              <View style={styles.actions}>
                <IconAction
                  icon="eye"
                  label="عرض معلومات التلميذ"
                  onPress={() => setDetails(item)}
                />
                <IconAction
                  icon="edit-2"
                  label="تعديل معلومات التلميذ"
                  onPress={() => {
                    setSelected(item);
                    setOpen(true);
                  }}
                />
                <IconAction
                  icon="trash-2"
                  label="أرشفة التلميذ"
                  danger
                  onPress={() => archiveStudent(item)}
                />
              </View>
            ) : null}
          </View>
        )}
      />
      {open ? (
        <StudentEditor
          key={selected?.id ?? "new"}
          student={selected}
          onClose={() => setOpen(false)}
        />
      ) : null}
      <Modal
        visible={!!progress}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setProgress(null);
          setProgressStudent(null);
        }}
      >
        <View style={styles.progressPage}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.progressContent}
          >
            <View style={styles.progressHeader}>
              <View style={styles.progressTitle}>
                <Copy bold size={24}>
                  اقرا وارتقي
                </Copy>
                <Copy color={t.colors.subtle}>
                  رحلة حفظ {progressStudent?.full_name ?? ""}
                </Copy>
              </View>
              <IconAction
                icon="x"
                label="إغلاق صفحة اقرا وارتقي"
                onPress={() => {
                  setProgress(null);
                  setProgressStudent(null);
                }}
              />
            </View>

            <View style={styles.scoreHero}>
              <View style={styles.scoreOrb}>
                <Svg width={220} height={220}>
                  <Circle
                    cx={110}
                    cy={110}
                    r={94}
                    stroke="#F5C66A"
                    strokeWidth={4}
                    fill="transparent"
                    opacity={0.55}
                  />
                  <Circle
                    cx={110}
                    cy={110}
                    r={88}
                    stroke="#FFE6C7"
                    strokeWidth={18}
                    fill="transparent"
                  />
                  <Circle
                    cx={110}
                    cy={110}
                    r={88}
                    stroke="#8F3510"
                    strokeWidth={22}
                    fill="transparent"
                    opacity={0.22}
                    strokeLinecap="round"
                    strokeDasharray={`${552.92} ${552.92}`}
                    strokeDashoffset={
                      552.92 *
                      (1 -
                        Math.min(
                          100,
                          Math.max(0, progress?.scorePercentage ?? 0),
                        ) /
                          100)
                    }
                    transform="rotate(-90 110 110)"
                  />
                  <Circle
                    cx={110}
                    cy={110}
                    r={88}
                    stroke="#E96A25"
                    strokeWidth={16}
                    fill="transparent"
                    strokeLinecap="round"
                    strokeDasharray={`${552.92} ${552.92}`}
                    strokeDashoffset={
                      552.92 *
                      (1 -
                        Math.min(
                          100,
                          Math.max(0, progress?.scorePercentage ?? 0),
                        ) /
                          100)
                    }
                    transform="rotate(-90 110 110)"
                  />
                </Svg>
                <View style={styles.scoreCenter}>
                  <Copy bold size={34} color={t.colors.primary}>
                    {progress?.scorePercentage.toFixed(0) ?? "0"}%
                  </Copy>
                  <Copy size={14} color={t.colors.subtle}>
                    من 100
                  </Copy>
                </View>
              </View>
              <Copy bold size={20} style={styles.centerText}>
                {progress?.memorizedVerses ?? 0} آية محفوظة
              </Copy>
              <Copy color={t.colors.subtle} style={styles.centerText}>
                من إجمالي {progress?.totalVerses ?? 0} آية
              </Copy>
            </View>

            <Card>
              <Copy bold size={18} style={styles.hadithTitle}>
                قال رسول الله صلى الله عليه وسلم
              </Copy>
              <Copy bold size={20} color={t.colors.brown} style={styles.hadith}>
                يُقالُ لصاحِبِ القرآنِ اقرأ وارتَقِ ورتِّل كما كنتَ ترتِّلُ في الدُّنيا فإنَّ منزلَكَ عندَ آخرِ آيةٍ تقرؤُها
              </Copy>
              <Copy size={14} color={t.colors.subtle} style={styles.hadithSource}>
                الراوي: عبدالله بن عمرو | أخرجه أبو داود (1464) واللفظ له،
                والترمذي (2914)، والنسائي في ((السنن الكبرى)) (8056)، وأحمد (6799)
              </Copy>
            </Card>

            <View style={styles.ascentSection}>
              <View style={styles.ascentHeading}>
                <Feather name="trending-up" size={25} color={t.colors.primary} />
                <View style={styles.flex}>
                  <Copy bold size={21}>مسار الصعود</Copy>
                  <Copy size={14} color={t.colors.subtle}>
                    السور المعتمدة التي ارتقى بها تلميذك
                  </Copy>
                </View>
              </View>
              {progress?.surahs.filter((surah) => surah.memorized).length ? (
                <View style={styles.ascentList}>
                  {progress.surahs
                    .filter((surah) => surah.memorized)
                    .sort((a, b) => b.number - a.number)
                    .map((surah, index) => (
                      <View
                        key={surah.number}
                        style={[
                          styles.ascentStep,
                          { marginRight: (index % 3) * 12 },
                        ]}
                      >
                        <View style={styles.stepMarker}>
                          <Feather
                            name="arrow-up"
                            size={18}
                            color={t.colors.surface}
                          />
                        </View>
                        <View style={styles.stepCard}>
                          <Copy bold size={18}>{surah.name}</Copy>
                          <Copy size={13} color={t.colors.subtle}>
                            سورة {surah.number} · {surah.versesCount} آية
                          </Copy>
                        </View>
                      </View>
                    ))}
                </View>
              ) : (
                <Card>
                  <Copy color={t.colors.subtle} style={styles.centerText}>
                    لم تُعتمد سور محفوظة بعد؛ ستكون رحلة الصعود هنا عند اعتماد التقدم.
                  </Copy>
                </Card>
              )}
            </View>

            <Button
              label="العودة إلى أبنائي"
              tone="secondary"
              onPress={() => {
                setProgress(null);
                setProgressStudent(null);
              }}
            />
          </ScrollView>
        </View>
      </Modal>
      <Modal
        visible={!!details}
        transparent
        animationType="fade"
        onRequestClose={() => setDetails(null)}
      >
        <View style={styles.modalBackdrop}>
          <Card>
            <View style={styles.detailsHeader}>
              <Copy bold size={22}>معلومات التلميذ</Copy>
              <IconAction
                icon="x"
                label="إغلاق معلومات التلميذ"
                onPress={() => setDetails(null)}
              />
            </View>
            <Copy bold size={25}>{details?.full_name}</Copy>
            <Copy>اسم الولي: {details?.guardian_name}</Copy>
            <Copy>هاتف الولي: {details?.guardian_phone}</Copy>
            <Copy>العمر: {details?.age ?? "غير محدد"}</Copy>
            <Copy>
              الحلقة: {q.groups.find((group) => group.id === details?.group_id)?.name ?? "غير محددة"}
            </Copy>
            <Copy color={t.colors.subtle}>
              الحالة: {details?.archived ? "مؤرشف" : "نشط"}
            </Copy>
            <Button label="إغلاق" tone="secondary" onPress={() => setDetails(null)} />
          </Card>
        </View>
      </Modal>
      <Modal
        visible={setupOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setSetupOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <Card>
            <Copy bold size={22}>
              تهيئة المؤسسة
            </Copy>
            <Copy color={t.colors.subtle}>
              سيُربط حسابك الحالي بدور الإمام الرئيسي.
            </Copy>
            <Field
              label="اسم الإمام الرئيسي"
              value={institutionName}
              onChangeText={setInstitutionName}
            />
            <ErrorBox message={setupError || q.error} />
            <Button
              label="حفظ وتهيئة المؤسسة"
              loading={q.busy}
              onPress={() => void setupInstitution()}
            />
            <Button
              label="إلغاء"
              tone="secondary"
              onPress={() => setSetupOpen(false)}
            />
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}
const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
  header: { gap: 18, paddingBottom: 14 },
  summary: {
    flexDirection: "row-reverse",
    gap: 16,
    padding: 20,
    borderRadius: 22,
    backgroundColor: t.colors.primarySoft,
    alignItems: "center",
  },
  flex: { flex: 1 },
  filters: { flexDirection: "row-reverse", gap: 8 },
  filter: {
    height: 44,
    paddingHorizontal: 22,
    borderRadius: 22,
    backgroundColor: t.colors.muted,
    justifyContent: "center",
  },
  filterActive: { backgroundColor: t.colors.primary },
  student: {
    padding: 18,
    borderRadius: 20,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 14,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: t.colors.primarySoft,
    justifyContent: "center",
    alignItems: "center",
  },
  progressScore: {
    minWidth: 82,
    minHeight: 64,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.primarySoft,
    paddingHorizontal: t.spacing.sm,
  },
  hadith: {
    textAlign: "center",
    width: "100%",
    writingDirection: "rtl",
    lineHeight: 34,
  },
  progressPage: {
    flex: 1,
    backgroundColor: t.colors.background,
  },
  progressContent: {
    gap: t.spacing.lg,
    padding: t.spacing.lg,
    paddingTop: 54,
    paddingBottom: 40,
  },
  progressHeader: {
    flexDirection: "row-reverse",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  progressTitle: {
    flex: 1,
    alignItems: "flex-end",
    gap: 4,
  },
  scoreHero: {
    alignItems: "center",
    gap: 8,
  },
  scoreOrb: {
    width: 220,
    height: 220,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  scoreCenter: {
    position: "absolute",
    width: 176,
    height: 176,
    borderRadius: 88,
    backgroundColor: t.colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  centerText: {
    width: "100%",
    textAlign: "center",
  },
  hadithTitle: {
    textAlign: "center",
    width: "100%",
    marginBottom: 10,
  },
  hadithSource: {
    textAlign: "center",
    width: "100%",
    writingDirection: "rtl",
    marginTop: 12,
  },
  ascentSection: {
    gap: t.spacing.md,
  },
  ascentHeading: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: t.spacing.sm,
  },
  ascentList: {
    borderRightWidth: 3,
    borderRightColor: t.colors.primarySoft,
    paddingRight: 16,
    gap: t.spacing.sm,
  },
  ascentStep: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: t.spacing.sm,
  },
  stepMarker: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.primary,
  },
  stepCard: {
    flex: 1,
    minHeight: 64,
    borderRadius: t.radius.sm,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    justifyContent: "center",
    alignItems: "flex-end",
    paddingHorizontal: t.spacing.md,
  },
  spacer: { height: 12 },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 18,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  actions: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  detailsHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconAction: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.muted,
  },
  iconActionDanger: {
    backgroundColor: t.colors.dangerSoft,
  },
});
function IconAction({
  icon,
  label,
  onPress,
  danger = false,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        styles.iconAction,
        danger ? styles.iconActionDanger : null,
        { opacity: pressed ? 0.55 : 1 },
      ]}
    >
      <Feather
        name={icon}
        size={18}
        color={danger ? t.colors.danger : t.colors.brown}
      />
    </Pressable>
  );
}
