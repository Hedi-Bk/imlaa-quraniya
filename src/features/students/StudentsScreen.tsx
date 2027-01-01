import { useState, useMemo } from "react";
import { FlatList, View, Pressable, StyleSheet, Modal } from "react-native";
import { Feather } from "@expo/vector-icons";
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
import type { Student } from "@/services/quranService";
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
