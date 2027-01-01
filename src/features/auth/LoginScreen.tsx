import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Screen } from "@/components/layout/Screen";
import { Button, Copy, ErrorBox, Field } from "@/components/ui/Primitives";
import { useAuthFlow } from "@/features/auth/hooks/useAuthFlow";
import { useQuran } from "@/hooks/useQuran";
import { useAlert } from "@/shared/feedback";
import { theme as t } from "@/constants/theme";

export function LoginScreen() {
  const f = useAuthFlow();
  const q = useQuran();
  const router = useRouter();
  const { showAlert } = useAlert();
  const [visible, setVisible] = useState(false);
  const setupRequired =
    f.mode === "setup" && f.available && q.session && !q.membership;
  const submitLabel =
    f.mode !== "setup"
      ? "الدخول"
      : setupRequired
        ? "تهيئة المؤسسة وربط حساب الإمام"
        : f.verification
          ? "تأكيد وإعداد المؤسسة"
          : "إنشاء حساب الإمام";

  return (
    <Screen publicScreen showHeader={false} scroll={false}>
      <View style={styles.page}>
        <Image
          source={require("@/assets/images/mosque-hero.webp")}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          blurRadius={10}
        />
        <LinearGradient
          colors={[
            "rgba(45,25,14,0.35)",
            "rgba(45,25,14,0.62)",
            "rgba(45,25,14,0.82)",
          ]}
          style={StyleSheet.absoluteFill}
        />
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Image
            source={require("@/assets/images/logo_estiqama.jpeg")}
            style={styles.logo}
            contentFit="contain"
          />

          {q.session && !f.verification && !setupRequired ? (
            <View style={styles.panel}>
              <Copy color={t.colors.success} bold style={styles.center}>
                تم تسجيل الدخول بنجاح
              </Copy>
              <Button label="دخول التطبيق" onPress={() => router.replace("/")} />
            </View>
          ) : (
            <View style={styles.panel}>
              <View style={styles.modes}>
                <Pressable
                  onPress={() => f.setMode("guardian")}
                  style={({ pressed }) => [
                    styles.mode,
                    f.mode === "guardian" ? styles.selected : null,
                    { opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <Copy
                    bold
                    color={
                      f.mode === "guardian" ? t.colors.surface : t.colors.brown
                    }
                  >
                    حساب الولي
                  </Copy>
                </Pressable>
                <Pressable
                  onPress={() => f.setMode("imam")}
                  style={({ pressed }) => [
                    styles.mode,
                    f.mode === "imam" ? styles.selected : null,
                    { opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <Copy
                    bold
                    color={f.mode === "imam" ? t.colors.surface : t.colors.brown}
                  >
                    حساب الإمام
                  </Copy>
                </Pressable>
              </View>

              {f.mode === "setup" && !q.session ? (
                <Field
                  label="اسم الإمام الرئيسي"
                  value={f.name}
                  onChangeText={f.setName}
                />
              ) : null}

              {!setupRequired ? (
                <Field
                  label={
                    f.mode === "guardian"
                      ? "رقم هاتف الولي"
                      : "البريد الإلكتروني للإمام"
                  }
                  value={f.identifier}
                  onChangeText={f.setIdentifier}
                  keyboardType={
                    f.mode === "guardian" ? "phone-pad" : "email-address"
                  }
                  autoCapitalize="none"
                  style={styles.ltr}
                  placeholder={
                    f.mode === "guardian" ? "XXXXXXXX" : "imam@example.com"
                  }
                />
              ) : null}

              {f.verification ? (
                <Field
                  label="رمز تأكيد البريد الإلكتروني"
                  value={f.otp}
                  onChangeText={f.setOtp}
                  keyboardType="number-pad"
                  style={styles.ltr}
                  hint="الرمز مكوّن من 4 أرقام وصلاحيته 60 دقيقة."
                />
              ) : !setupRequired ? (
                <>
                  <Field
                    label="كلمة السر"
                    value={f.password}
                    onChangeText={f.setPassword}
                    secureTextEntry={!visible}
                  />
                  <Pressable
                    onPress={() => setVisible((value) => !value)}
                    style={({ pressed }) => [
                      styles.visibility,
                      { opacity: pressed ? 0.6 : 1 },
                    ]}
                  >
                    <Feather
                      name={visible ? "eye-off" : "eye"}
                      color={t.colors.subtle}
                      size={19}
                    />
                    <Copy size={14}>
                      {visible ? "إخفاء كلمة السر" : "إظهار كلمة السر"}
                    </Copy>
                  </Pressable>
                </>
              ) : null}

              <ErrorBox message={f.error} />
              {f.message ? (
                <Copy color={t.colors.success}>{f.message}</Copy>
              ) : null}
              <Button
                label={submitLabel}
                loading={f.pending}
                onPress={() => void f.submit()}
              />
              <Pressable
                onPress={() =>
                  showAlert(
                    "استعادة الوصول",
                    "يتحقق الإمام من هوية الولي ثم ينشئ كلمة سر مؤقتة. اتصل بالمؤسسة على 28614006.",
                    [
                      { text: "إغلاق", style: "cancel" },
                      {
                        text: "اتصال بالمؤسسة",
                        onPress: () => {
                          void Linking.openURL("tel:+21628614006").catch(() =>
                            showAlert(
                              "تعذر الاتصال",
                              "استخدم الرقم 28614006 مباشرة.",
                            ),
                          );
                        },
                      },
                    ],
                  )
                }
                style={({ pressed }) => [
                  styles.link,
                  { opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Copy color={t.colors.primary} bold>
                  نسيت كلمة السر؟
                </Copy>
              </Pressable>
            </View>
          )}

          {f.available && !setupRequired ? (
            <Button
              label={
                f.mode === "setup"
                  ? "العودة إلى تسجيل الدخول"
                  : "إعداد المؤسسة لأول مرة"
              }
              tone="secondary"
              icon="settings"
              onPress={() => f.setMode(f.mode === "setup" ? "imam" : "setup")}
            />
          ) : null}
        </ScrollView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    width: "100%",
  },
  content: {
    width: "100%",
    maxWidth: 520,
    minHeight: "100%",
    alignSelf: "center",
    justifyContent: "center",
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  logo: {
    width: 160,
    height: 160,
    alignSelf: "center",
    borderRadius: 80,
  },
  panel: {
    gap: 10,
    borderRadius: 24,
    padding: 18,
    backgroundColor: "rgba(255,255,255,0.94)",
  },
  modes: {
    flexDirection: "row-reverse",
    backgroundColor: t.colors.muted,
    padding: 4,
    borderRadius: 14,
    gap: 4,
  },
  mode: {
    flex: 1,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  selected: { backgroundColor: t.colors.brown },
  ltr: { textAlign: "left", writingDirection: "ltr" },
  visibility: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
  },
  link: { minHeight: 48, justifyContent: "center", alignItems: "center" },
  center: { textAlign: "center" },
});
