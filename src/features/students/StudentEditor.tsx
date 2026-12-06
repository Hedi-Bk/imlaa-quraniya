import { useState } from "react";
import {
  Modal,
  View,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  FlatList,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useQuran } from "@/hooks/useQuran";
import {
  saveStudent,
  guardianAction,
  addNote,
  type Student,
  western,
  dateLabel,
} from "@/services/quranService";
import {
  Copy,
  Field,
  Button,
  Card,
  ErrorBox,
  Section,
} from "@/components/ui/Primitives";
import { theme as t } from "@/constants/theme";
import { emitToast, useAlert } from "@/shared/feedback";
interface Props {
  student: Student | null;
  onClose: () => void;
}
export function StudentEditor({ student, onClose }: Props) {
  const q = useQuran();
  const router = useRouter();
  const parent = q.membership?.role !== "imam";
  const [name, setName] = useState(student?.full_name ?? "");
  const [guardian, setGuardian] = useState(student?.guardian_name ?? "");
  const [phone, setPhone] = useState(student?.guardian_phone ?? "");
  const [age, setAge] = useState(student?.age?.toString() ?? "");
  const [group, setGroup] = useState(
    student?.group_id ?? q.groups[0]?.id ?? "",
  );
  const [password, setPassword] = useState("");
  const [note, setNote] = useState("");
  const [visible, setVisible] = useState(true);
  const [positive, setPositive] = useState(true);
  const { showAlert } = useAlert();
  const linked = student
    ? q.links.some((l) => l.student_id === student.id)
    : false;
  async function save(archived = student?.archived ?? false) {
    const ageNum = age ? Number(western(age)) : null;
    if (
      ageNum !== null &&
      (!Number.isInteger(ageNum) || ageNum < 3 || ageNum > 100)
    ) {
      showAlert("العمر غير صحيح", "أدخل عمرًا بين 3 و100.");
      return;
    }
    if (!q.institution) {
      showAlert(
        "المؤسسة غير مهيأة",
        "أكمل إعداد المؤسسة بحساب الإمام الرئيسي قبل إضافة تلميذ.",
      );
      return;
    }
    if (!group) {
      showAlert(
        "الحلقة مطلوبة",
        "أنشئ حلقة أولًا ثم اخترها للتلميذ قبل حفظ البيانات.",
        [
          { text: "إلغاء", style: "cancel" },
          {
            text: "إدارة الحلقات",
            onPress: () => {
              onClose();
              router.push("/groups" as import("expo-router").Href)
            },
          },
        ],
      );
      return;
    }
    const ok = await q.run(() =>
      saveStudent(
        {
          full_name: name.trim(),
          guardian_name: guardian.trim(),
          guardian_phone: phone,
          age: ageNum,
          group_id: group,
          institution_id: q.institution!.id,
          archived,
        },
        student?.id,
      ),
    );
    if (ok) onClose();
  }
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.flex}
        >
          <View style={styles.header}>
            <Copy bold size={22}>
              {parent
                ? "ملف التلميذ"
                : student
                  ? "تعديل التلميذ"
                  : "تلميذ جديد"}
            </Copy>
            <Pressable
              accessibilityLabel="إغلاق"
              onPress={onClose}
              style={({ pressed }) => [
                styles.close,
                { opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Feather name="x" size={24} color={t.colors.brown} />
            </Pressable>
          </View>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            <ErrorBox message={q.error} />
            {parent ? (
              <Card>
                <Copy bold size={27}>
                  {student?.full_name}
                </Copy>
                <Copy>
                  {q.groups.find((g) => g.id === student?.group_id)?.name}
                </Copy>
                <Copy color={t.colors.subtle}>
                  تاريخ التسجيل: {dateLabel(student?.registered_on ?? "")}
                </Copy>
                <Copy>العمر: {student?.age ?? "غير محدد"}</Copy>
                <Copy color={t.colors.subtle}>
                  لا تُعرض نتائج حفظ أو تقييم غير معتمدة.
                </Copy>
              </Card>
            ) : (
              <Card>
                <Field
                  label="الاسم الكامل للتلميذ"
                  value={name}
                  onChangeText={setName}
                />
                <Field
                  label="اسم الولي"
                  value={guardian}
                  onChangeText={setGuardian}
                />
                <Field
                  label="هاتف الولي"
                  value={phone}
                  onChangeText={setPhone}
                  keyboardType="phone-pad"
                  style={styles.ltr}
                />
                <Field
                  label="العمر (اختياري)"
                  value={age}
                  onChangeText={setAge}
                  keyboardType="number-pad"
                  style={styles.ltr}
                />
                <Copy bold>المجموعة / الحلقة</Copy>
                <View style={styles.chipWrap}>
                  {q.groups.length ? (
                    <FlatList
                      horizontal
                      data={q.groups}
                      keyExtractor={(g) => g.id}
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.chips}
                      renderItem={({ item }) => (
                        <Pressable
                          onPress={() => setGroup(item.id)}
                          style={({ pressed }) => [
                            styles.chip,
                            group === item.id ? styles.active : null,
                            { opacity: pressed ? 0.7 : 1 },
                          ]}
                        >
                          <Copy
                            color={
                              group === item.id
                                ? t.colors.surface
                                : t.colors.brown
                            }
                          >
                            {item.name}
                          </Copy>
                        </Pressable>
                      )}
                    />
                  ) : (
                    <Card>
                      <Copy color={t.colors.subtle}>
                        لا توجد حلقات بعد. أنشئ حلقة أولًا لإضافة التلميذ
                        إليها.
                      </Copy>
                      <Button
                        label="إدارة الحلقات"
                        tone="secondary"
                        icon="grid"
                        onPress={() => {
                          onClose();
                          router.push("/groups" as import("expo-router").Href)
                        }}
                      />
                    </Card>
                  )}
                </View>
                <Button
                  label="حفظ بيانات التلميذ"
                  loading={q.busy}
                  disabled={!q.groups.length}
                  onPress={() => void save()}
                />
              </Card>
            )}
            {student && !parent ? (
              <>
                <Section title="حساب الولي" />
                <Card>
                  <Copy
                    bold
                    color={linked ? t.colors.success : t.colors.subtle}
                  >
                    {linked ? "حساب ولي مرتبط" : "لم يُربط حساب ولي بعد"}
                  </Copy>
                  <Copy size={14}>
                    تحقق من هوية الولي ورقم الهاتف قبل إنشاء الحساب أو إعادة
                    تعيين كلمة السر. لا يُعرض أي سر قديم.
                  </Copy>
                  <Field
                    label="كلمة سر مؤقتة جديدة"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    hint="8 أحرف على الأقل؛ سلّمها للولي مباشرة ولا ترسلها في الملاحظات."
                  />
                  {!linked ? (
                    <Button
                      label="ربط الحساب الحالي"
                      tone="secondary"
                      loading={q.busy}
                      disabled={password.length < 8}
                      onPress={() => {
                        void (async () => {
                          let reused = false;
                          const ok = await q.run(async () => {
                            const result = await guardianAction(
                              student.id,
                              password,
                            );
                            reused = result.reused;
                          });
                          if (!ok) return;
                          setPassword("");
                          emitToast(
                            reused
                              ? "تم ربط حساب الولي الحالي بنجاح"
                              : "تم إنشاء حساب الولي وربطه بنجاح",
                          );
                          showAlert(
                            "تم ربط الحساب",
                            reused
                              ? "تم ربط الحساب الحالي دون تغيير كلمة سره."
                              : "سلّم كلمة السر المؤقتة للولي. سيُطلب تغييرها عند الدخول.",
                          );
                        })();
                      }}
                    />
                  ) : null}
                  {linked ? (
                    <Button
                      label="إعادة تعيين كلمة سر الولي"
                      tone="secondary"
                      disabled={q.busy || password.length < 8}
                      onPress={() =>
                        showAlert(
                          "تأكيد إعادة التعيين",
                          "هل تحققت من هوية الولي؟ كلمة السر المؤقتة ستستبدل الحالية.",
                          [
                            { text: "إلغاء", style: "cancel" },
                            {
                              text: "تأكيد",
                              onPress: () => {
                                void (async () => {
                                  const ok = await q.run(async () => {
                                    await guardianAction(
                                      student.id,
                                      password,
                                      true,
                                    );
                                  });
                                  if (!ok) return;
                                  setPassword("");
                                  emitToast("تمت إعادة تعيين كلمة سر الولي بنجاح");
                                  showAlert(
                                    "تمت إعادة التعيين",
                                    "سلّم كلمة السر الجديدة للولي.",
                                  );
                                })();
                              },
                            },
                          ],
                        )
                      }
                    />
                  ) : null}
                </Card>
                <Section title="ملاحظة تربوية" />
                <Card>
                  <Field
                    label="نص الملاحظة"
                    multiline
                    value={note}
                    onChangeText={setNote}
                  />
                  <Button
                    tone="secondary"
                    label={
                      positive ? "النوع: إيجابية" : "النوع: تحتاج إلى متابعة"
                    }
                    onPress={() => setPositive((v) => !v)}
                  />
                  <Button
                    tone="secondary"
                    label={visible ? "ظاهرة للولي" : "داخلية للإدارة فقط"}
                    onPress={() => setVisible((v) => !v)}
                  />
                  <Button
                    label="حفظ الملاحظة"
                    loading={q.busy}
                    onPress={() => {
                      void q.run(async () => {
                        await addNote(
                          student,
                          note,
                          positive ? "positive" : "followup",
                          visible,
                          q.session!.user.id,
                        );
                        setNote("");
                      });
                    }}
                  />
                </Card>
                <Button
                  label={
                    student.archived ? "إعادة تنشيط التلميذ" : "أرشفة التلميذ"
                  }
                  tone={student.archived ? "secondary" : "danger"}
                  onPress={() =>
                    showAlert(
                      "حالة التلميذ",
                      "تبقى سجلات الحضور والملاحظات السابقة محفوظة.",
                      [
                        { text: "إلغاء", style: "cancel" },
                        {
                          text: "تأكيد",
                          onPress: () => void save(!student.archived),
                        },
                      ],
                    )
                  }
                />
              </>
            ) : null}
            {student ? (
              <>
                <Section title="سجل الملاحظات" />
                <FlatList
                  scrollEnabled={false}
                  data={q.notes.filter((n) => n.student_id === student.id)}
                  keyExtractor={(n) => n.id}
                  ItemSeparatorComponent={() => <View style={styles.spacer} />}
                  ListEmptyComponent={
                    <Copy color={t.colors.subtle}>لا توجد ملاحظات متاحة.</Copy>
                  }
                  renderItem={({ item }) => (
                    <Card>
                      <Copy
                        color={
                          item.category === "positive"
                            ? t.colors.success
                            : t.colors.brown
                        }
                        bold
                      >
                        {item.category === "positive"
                          ? "ملاحظة إيجابية"
                          : "تحتاج إلى متابعة"}
                      </Copy>
                      <Copy>{item.body}</Copy>
                      <Copy color={t.colors.subtle} size={13}>
                        {dateLabel(item.created_at)} ·{" "}
                        {item.visible_to_guardian ? "ظاهرة للولي" : "داخلية"}
                      </Copy>
                    </Card>
                  )}
                />
              </>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: t.colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 24,
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
  },
  close: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.muted,
    borderRadius: 14,
  },
  content: {
    padding: 24,
    paddingTop: 0,
    gap: 20,
    maxWidth: 760,
    width: "100%",
    alignSelf: "center",
  },
  ltr: { textAlign: "left", writingDirection: "ltr" },
  chips: { gap: 8, alignItems: "center" },
  chipWrap: { minHeight: 48 },
  chip: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    justifyContent: "center",
    backgroundColor: t.colors.muted,
  },
  active: { backgroundColor: t.colors.primary },
  spacer: { height: 12 },
});
