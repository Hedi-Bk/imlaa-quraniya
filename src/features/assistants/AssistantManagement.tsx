import { useState } from "react";
import { Pressable, StyleSheet, Switch, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Button, Card, Copy, Field, Section } from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import { useAlert } from "@/shared/feedback";
import {
  createAssistant,
  deleteAssistant,
  saveAssistantPermissions,
  updateAssistant,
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

export function AssistantManagement({
  hideTitle = false,
}: {
  hideTitle?: boolean;
} = {}) {
  const q = useQuran();
  const { showAlert } = useAlert();
  const [createOpen, setCreateOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [selected, setSelected] = useState<Assistant | null>(null);
  const [profileEditing, setProfileEditing] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profilePassword, setProfilePassword] = useState("");
  const [permissions, setPermissions] = useState(emptyPermissions);
  const [groupIds, setGroupIds] = useState<string[]>([]);

  function edit(assistant: Assistant) {
    setSelected(assistant);
    setProfileEditing(false);
    setProfileName(assistant.display_name);
    setProfileEmail(assistant.email ?? "");
    setProfilePassword("");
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
  const canCreate =
    displayName.trim().length > 0 &&
    /^\S+@\S+\.\S+$/.test(email.trim()) &&
    password.length >= 8;
  const canUpdateProfile =
    profileName.trim().length > 0 &&
    /^\S+@\S+\.\S+$/.test(profileEmail.trim()) &&
    (!profilePassword || profilePassword.length >= 8);

  if (createOpen) {
    return (
      <View style={styles.createPage}>
        <View style={styles.pageHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="العودة إلى الأئمة المساعدين"
            onPress={() => setCreateOpen(false)}
            style={({ pressed }) => [
              styles.backButton,
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Feather name="arrow-right" size={20} color={t.colors.brown} />
          </Pressable>
          <Copy bold size={22}>إنشاء إمام مساعد</Copy>
        </View>
        <Card>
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
            disabled={!canCreate}
            onPress={() =>
              void q.run(async () => {
                await createAssistant({ email, password, displayName });
                setEmail("");
                setPassword("");
                setDisplayName("");
                setCreateOpen(false);
              })
            }
          />
          <Copy size={13} color={t.colors.subtle}>
            الحساب يُنشأ على Supabase، ولا تُحفظ كلمة السر داخل التطبيق.
          </Copy>
        </Card>
      </View>
    );
  }

  return (
    <>
      <View style={styles.listHeader}>
        {!hideTitle ? <Section title="إدارة الأئمة المساعدين" /> : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="إنشاء إمام مساعد"
          onPress={() => setCreateOpen(true)}
          style={({ pressed }) => [
            styles.addButton,
            { opacity: pressed ? 0.72 : 1 },
          ]}
        >
          <Feather name="plus" size={18} color={t.colors.surface} />
          <Copy bold size={14} color={t.colors.surface}>
            إضافة مساعد
          </Copy>
        </Pressable>
      </View>
      {q.assistants.map((assistant) => (
        <Card key={assistant.user_id}>
          <View style={styles.assistantHeader}>
            <Pressable
              onPress={() => edit(assistant)}
              style={styles.assistantIdentity}
            >
              <View style={styles.avatar}>
                <Copy bold size={19} color={t.colors.primary}>
                  {assistant.display_name.trim().charAt(0) || "م"}
                </Copy>
              </View>
              <View style={styles.flex}>
                <Copy bold size={19}>{assistant.display_name}</Copy>
                <Copy size={13} color={t.colors.subtle}>
                  {assistant.email || assistant.phone || "حساب إمام مساعد"}
                </Copy>
              </View>
            </Pressable>
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="تعديل الحساب"
                onPress={() => {
                  edit(assistant);
                  setProfileEditing(true);
                }}
                style={styles.iconButton}
              >
                <Feather name="edit-3" size={18} color={t.colors.primary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="حذف الحساب"
                onPress={() =>
                  showAlert(
                    "حذف حساب الإمام المساعد؟",
                    `سيتم حذف حساب ${assistant.display_name} وصلاحياته نهائيًا.`,
                    [
                      { text: "إلغاء", style: "cancel" },
                      {
                        text: "حذف",
                        style: "destructive",
                        onPress: () =>
                          void q.run(async () => {
                            await deleteAssistant(assistant.user_id);
                            setSelected((current) =>
                              current?.user_id === assistant.user_id ? null : current,
                            );
                          }),
                      },
                    ],
                  )
                }
                style={styles.iconButtonDanger}
              >
                <Feather name="trash-2" size={18} color={t.colors.danger} />
              </Pressable>
            </View>
          </View>
          {selected?.user_id === assistant.user_id ? (
            <>
              {profileEditing ? (
                <View style={styles.profileEditor}>
                  <Copy bold>بيانات الحساب</Copy>
                  <Field
                    label="الاسم"
                    value={profileName}
                    onChangeText={setProfileName}
                  />
                  <Field
                    label="البريد الإلكتروني"
                    value={profileEmail}
                    onChangeText={setProfileEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    style={styles.ltr}
                  />
                  <Field
                    label="كلمة سر جديدة"
                    hint="اتركها فارغة للإبقاء على كلمة السر الحالية."
                    value={profilePassword}
                    onChangeText={setProfilePassword}
                    secureTextEntry
                    style={styles.ltr}
                  />
                  <Button
                    label="حفظ بيانات الحساب"
                    icon="save"
                    loading={q.busy}
                    disabled={!canUpdateProfile}
                    onPress={() =>
                      void q.run(async () => {
                        await updateAssistant(assistant.user_id, {
                          displayName: profileName,
                          email: profileEmail,
                          password: profilePassword,
                        });
                        setProfileEditing(false);
                      })
                    }
                  />
                </View>
              ) : null}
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
  createPage: { gap: 12 },
  pageHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.surface,
  },
  listHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: t.spacing.md,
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
  row: { flexDirection: "row-reverse", alignItems: "center", gap: 12 },
  flex: { flex: 1 },
  assistantHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
  },
  assistantIdentity: {
    flex: 1,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.primarySoft,
  },
  actions: {
    flexDirection: "row-reverse",
    gap: 8,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.primarySoft,
  },
  iconButtonDanger: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.dangerSoft,
  },
  profileEditor: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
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
