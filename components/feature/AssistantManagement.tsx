import { useState } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { Button, Card, Copy, Field, Section } from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import {
  createAssistant,
  saveAssistantPermissions,
  type Assistant,
} from "@/services/quranService";
import { theme as t } from "@/constants/theme";

type PermissionKey = keyof Assistant["permissions"];
const permissionLabels: Record<PermissionKey, string> = {
  can_manage_students: "إدارة التلاميذ",
  can_manage_attendance: "تسجيل الحضور والغياب",
  can_manage_evaluations: "إجراء التقييمات",
  can_add_notes: "إضافة الملاحظات",
  can_track_memorization: "متابعة الحفظ",
  can_view_reports: "الاطلاع على التقارير",
};
const emptyPermissions: Assistant["permissions"] = {
  can_manage_students: false,
  can_manage_attendance: false,
  can_manage_evaluations: false,
  can_add_notes: false,
  can_track_memorization: false,
  can_view_reports: false,
};

export function AssistantManagement() {
  const q = useQuran();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [selected, setSelected] = useState<Assistant | null>(null);
  const [permissions, setPermissions] = useState(emptyPermissions);
  const [groupIds, setGroupIds] = useState<string[]>([]);

  function edit(assistant: Assistant) {
    setSelected(assistant);
    setPermissions({ ...assistant.permissions });
    setGroupIds([...assistant.group_ids]);
  }
  function togglePermission(key: PermissionKey) {
    setPermissions((current) => ({ ...current, [key]: !current[key] }));
  }
  function toggleGroup(id: string) {
    setGroupIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }
  return (
    <>
      <Section title="إدارة الأئمة المساعدين" />
      <Card>
        <Copy bold>إنشاء حساب إمام مساعد</Copy>
        <Field label="الاسم" value={displayName} onChangeText={setDisplayName} />
        <Field
          label="البريد الإلكتروني"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          style={styles.ltr}
        />
        <Field
          label="كلمة السر المؤقتة"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          style={styles.ltr}
        />
        <Button
          label="إنشاء الحساب"
          icon="user-plus"
          loading={q.busy}
          onPress={() =>
            void q.run(async () => {
              await createAssistant({ email, password, displayName });
              setEmail("");
              setPassword("");
              setDisplayName("");
            })
          }
        />
        <Copy size={13} color={t.colors.subtle}>
          الحساب يُنشأ على Supabase، ولا تُحفظ كلمة السر داخل التطبيق.
        </Copy>
      </Card>
      {q.assistants.map((assistant) => (
        <Card key={assistant.user_id}>
          <Pressable onPress={() => edit(assistant)}>
            <Copy bold size={19}>{assistant.display_name}</Copy>
            <Copy size={14} color={t.colors.subtle}>{assistant.phone || "حساب بالبريد الإلكتروني"}</Copy>
          </Pressable>
          {selected?.user_id === assistant.user_id ? (
            <>
              <Copy bold>الصلاحيات</Copy>
              {(Object.keys(permissionLabels) as PermissionKey[]).map((key) => (
                <View key={key} style={styles.row}>
                  <Copy style={styles.flex}>{permissionLabels[key]}</Copy>
                  <Switch
                    value={permissions[key]}
                    onValueChange={() => togglePermission(key)}
                    trackColor={{ false: t.colors.border, true: t.colors.primarySoft }}
                    thumbColor={permissions[key] ? t.colors.primary : t.colors.subtle}
                  />
                </View>
              ))}
              <Copy bold>الحلقات المسموح بها</Copy>
              <View style={styles.groups}>
                {q.groups.map((group) => {
                  const active = groupIds.includes(group.id);
                  return (
                    <Pressable
                      key={group.id}
                      onPress={() => toggleGroup(group.id)}
                      style={[styles.group, active ? styles.groupActive : null]}
                    >
                      <Copy color={active ? t.colors.surface : t.colors.brown}>{group.name}</Copy>
                    </Pressable>
                  );
                })}
              </View>
              <Button
                label="حفظ الصلاحيات"
                loading={q.busy}
                onPress={() =>
                  void q.run(() =>
                    saveAssistantPermissions(assistant.user_id, permissions, groupIds),
                  )
                }
              />
            </>
          ) : null}
        </Card>
      ))}
      {!q.assistants.length ? (
        <Card>
          <Copy color={t.colors.subtle}>لا توجد حسابات أئمة مساعدين بعد.</Copy>
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  ltr: { textAlign: "left", writingDirection: "ltr" },
  row: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  flex: { flex: 1 },
  groups: { flexDirection: "row-reverse", flexWrap: "wrap", gap: 8 },
  group: {
    borderWidth: 1,
    borderColor: t.colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  groupActive: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
});
