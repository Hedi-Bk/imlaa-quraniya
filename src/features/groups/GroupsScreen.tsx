import { useEffect, useMemo, useRef, useState } from "react";
import {
  LayoutAnimation,
  Platform,
  Pressable,
  type ScrollViewInstance,
  StyleSheet,
  UIManager,
  View,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { Screen } from "@/components/layout/Screen";
import {
  Copy,
  Button,
  Card,
  Field,
  Section,
  ErrorBox,
} from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import {
  addGroup,
  archiveGroup,
  listSurahs,
  type Group,
  type SurahOption,
  updateGroup,
} from "@/services/quranService";
import { theme as t } from "@/constants/theme";
import { useAlert } from "@/shared/feedback";

export function GroupsScreen() {
  const q = useQuran();
  const { showAlert } = useAlert();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const admin = q.membership?.role === "imam";
  const guardian = q.membership?.role === "guardian";
  const [search, setSearch] = useState("");
  const [studentFilter, setStudentFilter] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [selectedSurahs, setSelectedSurahs] = useState<number[]>([]);
  const [surahs, setSurahs] = useState<SurahOption[]>([]);
  const [surahsOpen, setSurahsOpen] = useState(false);
  const [surahError, setSurahError] = useState("");

  useEffect(() => {
    if (!admin) return;
    void listSurahs()
      .then(setSurahs)
      .catch((error) =>
        setSurahError(
          error instanceof Error ? error.message : "تعذر تحميل السور",
        ),
      );
  }, [admin]);

  function resetForm() {
    setEditing(null);
    setName("");
    setSelectedSurahs([]);
    setSurahsOpen(false);
  }

  function editGroup(group: Group) {
    setEditing(group.id);
    setName(group.name);
    setSelectedSurahs(group.selected_surah_numbers ?? []);
    setSurahsOpen(false);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }

  function confirmArchive(group: Group) {
    showAlert(
      "تأكيد أرشفة الحلقة",
      `هل تريد أرشفة «${group.name}»؟ ستختفي من القوائم، مع الاحتفاظ بسجلات الحضور والبرامج والتقييمات السابقة. لا يمكن أرشفة حلقة بها تلاميذ نشطون.`,
      [
        { text: "إلغاء", style: "cancel" },
        {
          text: "أرشفة الحلقة",
          style: "destructive",
          onPress: () => void q.run(() => archiveGroup(group.id)),
        },
      ],
    );
  }

  function toggleSurahs() {
    if (Platform.OS === "android")
      UIManager.setLayoutAnimationEnabledExperimental?.(true);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSurahsOpen((value) => !value);
  }

  function toggleSurah(number: number) {
    setSelectedSurahs((current) =>
      current.includes(number)
        ? current.filter((value) => value !== number)
        : [...current, number],
    );
  }
  const visibleGroups = useMemo(
    () =>
      q.groups.filter((group) => {
        const groupStudents = q.students.filter(
          (student) => student.group_id === group.id && !student.archived,
        );
        const matchesStudent =
          !studentFilter ||
          groupStudents.some((student) => student.id === studentFilter);
        return (
          matchesStudent &&
          group.name
            .toLocaleLowerCase()
            .includes(search.trim().toLocaleLowerCase())
        );
      }),
    [q.groups, q.students, search, studentFilter],
  );

  return (
    <Screen
      scrollRef={scrollRef}
      title="الحلقات"
      subtitle={
        admin
          ? "إنشاء الحلقات وتحديد السور والتلاميذ"
          : "حلقات أبنائك والتلاميذ المرتبطون بها"
      }
    >
      {admin ? (
        <>
          <Section title={editing ? "تعديل الحلقة" : "إضافة حلقة جديدة"} />
          <Card>
            <Field label="اسم الحلقة" value={name} onChangeText={setName} />
            <Pressable onPress={toggleSurahs} style={styles.surahToggle}>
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
                  {surahs.map((surah) => (
                    <Pressable
                      key={surah.number}
                      onPress={() => toggleSurah(surah.number)}
                      style={[
                        styles.surah,
                        selectedSurahs.includes(surah.number)
                          ? styles.surahActive
                          : null,
                      ]}
                    >
                      <Copy
                        color={
                          selectedSurahs.includes(surah.number)
                            ? t.colors.surface
                            : t.colors.brown
                        }
                      >
                        {surah.number}. {surah.name}
                      </Copy>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}
            <Button
              label={editing ? "حفظ تعديل الحلقة" : "إضافة الحلقة"}
              loading={q.busy}
              disabled={
                !name.trim() || (!editing && !selectedSurahs.length)
              }
              onPress={() =>
                void q.run(async () => {
                  if (editing) await updateGroup(editing, name, selectedSurahs);
                  else await addGroup(q.institution!.id, name, selectedSurahs);
                  resetForm();
                })
              }
            />
            {editing ? (
              <Button
                label="إلغاء التعديل"
                tone="secondary"
                onPress={resetForm}
              />
            ) : null}
          </Card>
        </>
      ) : null}
      {!guardian ? (
        <Field
          label="البحث في الحلقات"
          placeholder="اسم الحلقة"
          value={search}
          onChangeText={setSearch}
        />
      ) : null}
      {q.students.length ? (
        <View style={styles.filters}>
          <Pressable
            onPress={() => setStudentFilter(null)}
            style={[styles.filter, !studentFilter ? styles.filterActive : null]}
          >
            <Copy color={!studentFilter ? t.colors.surface : t.colors.brown}>
              كل الأبناء
            </Copy>
          </Pressable>
          {q.students
            .filter((student) => !student.archived)
            .map((student) => (
              <Pressable
                key={student.id}
                onPress={() => setStudentFilter(student.id)}
                style={[
                  styles.filter,
                  studentFilter === student.id ? styles.filterActive : null,
                ]}
              >
                <Copy
                  color={
                    studentFilter === student.id
                      ? t.colors.surface
                      : t.colors.brown
                  }
                >
                  {student.full_name}
                </Copy>
              </Pressable>
            ))}
        </View>
      ) : null}
      <Section title="الحلقات" aside={`${visibleGroups.length} حلقات`} />
      {visibleGroups.length ? (
        visibleGroups.map((group) => (
          <GroupCard
            key={group.id}
            group={group}
            studentCount={
              q.students.filter(
                (student) => student.group_id === group.id && !student.archived,
              ).length
            }
            studentNames={q.students
              .filter(
                (student) => student.group_id === group.id && !student.archived,
              )
              .map((student) => student.full_name)}
            admin={admin}
            busy={q.busy}
            onEdit={() => editGroup(group)}
            onArchive={() => confirmArchive(group)}
          />
        ))
      ) : (
        <Card>
          <Copy color={t.colors.subtle}>لا توجد حلقات بعد.</Copy>
        </Card>
      )}
    </Screen>
  );
}

function GroupCard({
  group,
  studentCount,
  studentNames,
  admin,
  busy,
  onEdit,
  onArchive,
}: {
  group: Group;
  studentCount: number;
  studentNames: string[];
  admin: boolean;
  busy: boolean;
  onEdit: () => void;
  onArchive: () => void;
}) {
  return (
    <Card>
      <View style={styles.groupRow}>
        <View style={styles.menuIcon}>
          <Feather name="grid" color={t.colors.primary} size={21} />
        </View>
        <View style={styles.flex}>
          <Copy bold size={19}>
            {group.name}
          </Copy>
          <Copy size={13} color={t.colors.subtle}>
            {studentCount} تلاميذ نشطون ·{" "}
            {group.selected_surah_numbers?.length ?? 0} سور
          </Copy>
          {studentNames.length ? (
            <Copy size={13} color={t.colors.subtle}>
              الأبناء: {studentNames.join("، ")}
            </Copy>
          ) : null}
        </View>
      </View>
      {admin ? (
        <View style={styles.actions}>
          <Button
            label="تعديل"
            icon="edit-2"
            tone="secondary"
            onPress={onEdit}
          />
          <Button
            label="حذف"
            icon="archive"
            tone="danger"
            loading={busy}
            onPress={onArchive}
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  groupRow: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  menuIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: t.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  actions: { flexDirection: "row-reverse", gap: 8, marginTop: 14 },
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
  surahGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  surah: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: t.colors.muted,
  },
  surahActive: { backgroundColor: t.colors.primary },
  filters: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 10,
  },
  filter: {
    minHeight: 42,
    paddingHorizontal: 14,
    borderRadius: 21,
    backgroundColor: t.colors.muted,
    justifyContent: "center",
    marginBottom: 10,
  },
  filterActive: { backgroundColor: t.colors.primary },
});
