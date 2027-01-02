import { useMemo, useState } from "react";
import {
  Pressable,
  StyleSheet,
  View,
  FlatList,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { Screen } from "@/components/layout/Screen";
import {
  Copy,
  Button,
  Card,
  Section,
} from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import {
  archiveGroup,
  type Group,
} from "@/services/quranService";
import { theme as t } from "@/constants/theme";
import { useAlert } from "@/shared/feedback";
import { GroupEditor } from "@/features/groups/GroupEditor";

export function GroupsScreen() {
  const q = useQuran();
  const { showAlert } = useAlert();
  const admin = q.membership?.role === "imam";
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  const [studentFilter, setStudentFilter] = useState<string | null>(null);
  const [editor, setEditor] = useState<Group | "new" | null>(null);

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

  const visibleGroups = useMemo(
    () =>
      q.groups.filter((group) => {
        const groupStudents = q.students.filter(
          (student) => student.group_id === group.id && !student.archived,
        );
        const matchesStudent =
          !studentFilter ||
          groupStudents.some((student) => student.id === studentFilter);
        const matchesGroup = !groupFilter || group.id === groupFilter;
        return (
          matchesGroup && matchesStudent
        );
      }),
    [q.groups, q.students, groupFilter, studentFilter],
  );

  if (editor) {
    return (
      <GroupEditor
        group={editor === "new" ? null : editor}
        onBack={() => setEditor(null)}
      />
    );
  }

  return (
    <Screen
      title="الحلقات"
      subtitle={
        admin
          ? "إنشاء الحلقات وتحديد السور والتلاميذ"
          : "حلقات أبنائك والتلاميذ المرتبطون بها"
      }
    >
      {admin ? (
        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="إضافة حلقة جديدة"
            onPress={() => setEditor("new")}
            style={({ pressed }) => [
              styles.addButton,
              { opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <Feather name="plus" size={18} color={t.colors.surface} />
            <Copy bold size={14} color={t.colors.surface}>
              إضافة حلقة جديدة
            </Copy>
          </Pressable>
        </View>
      ) : null}
      <View style={styles.filterContainer}>
        <Card>
          <View style={styles.filterHeader}>
            <Feather name="sliders" size={20} color={t.colors.primary} />
            <Copy bold size={18}>تصفية الحلقات</Copy>
          </View>
          {q.groups.length ? (
            <View style={styles.filterBlock}>
              <Copy bold color={t.colors.brown}>الحلقات</Copy>
              <FlatList
                horizontal
                data={[{ id: "all", name: "كل الحلقات" }, ...q.groups]}
                keyExtractor={(item) => item.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRail}
                renderItem={({ item }) => {
                  const active =
                    item.id === "all" ? !groupFilter : groupFilter === item.id;
                  return (
                    <Pressable
                      onPress={() =>
                        setGroupFilter(item.id === "all" ? null : item.id)
                      }
                      style={[
                        styles.filterChip,
                        active ? styles.filterActive : null,
                      ]}
                    >
                      <Copy bold color={active ? t.colors.surface : t.colors.brown}>
                        {item.name}
                      </Copy>
                    </Pressable>
                  );
                }}
              />
            </View>
          ) : null}
          {q.students.length ? (
            <View style={styles.filterBlock}>
              <Copy bold color={t.colors.brown}>اسم التلميذ</Copy>
              <FlatList
                horizontal
                data={[{ id: "all", full_name: "كل التلاميذ" }, ...q.students.filter((student) => !student.archived)]}
                keyExtractor={(item) => item.id}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterRail}
                renderItem={({ item }) => {
                  const active =
                    item.id === "all" ? !studentFilter : studentFilter === item.id;
                  return (
                    <Pressable
                      onPress={() =>
                        setStudentFilter(item.id === "all" ? null : item.id)
                      }
                      style={[
                        styles.filterChip,
                        active ? styles.filterActive : null,
                      ]}
                    >
                      <Copy bold color={active ? t.colors.surface : t.colors.brown}>
                        {item.full_name}
                      </Copy>
                    </Pressable>
                  );
                }}
              />
            </View>
          ) : null}
        </Card>
      </View>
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
            onEdit={() => setEditor(group)}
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
  topActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginBottom: t.spacing.sm,
  },
  addButton: {
    minHeight: 42,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 12,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primary,
  },
  filterContainer: {
    marginBottom: t.spacing.sm,
  },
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
  filterHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  filterBlock: {
    gap: 8,
  },
  filterRail: {
    flexDirection: "row-reverse",
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: t.colors.muted,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  filterActive: { backgroundColor: t.colors.primary },
});
