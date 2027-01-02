import { Stack } from "expo-router";
import { AuthProvider } from "@/infrastructure/auth";
import { AlertProvider, ToastProvider } from "@/shared/feedback";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import {
  useFonts,
  Tajawal_400Regular,
  Tajawal_500Medium,
  Tajawal_700Bold,
} from "@expo-google-fonts/tajawal";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { QuranProvider } from "@/contexts/QuranContext";
import { EvaluationProvider } from "@/features/evaluations/context/EvaluationContext";
import { PushNotificationsBootstrap } from "@/infrastructure/push/PushNotificationsBootstrap";
import { theme as t } from "@/constants/theme";
export default function RootLayout() {
  const [loaded, error] = useFonts({
    Tajawal_400Regular,
    Tajawal_500Medium,
    Tajawal_700Bold,
  });
  return (
    <AlertProvider>
      <ToastProvider>
        <SafeAreaProvider>
        <AuthProvider>
          <QuranProvider>
            <EvaluationProvider>
              <StatusBar style="dark" />
              {!loaded && !error ? (
                <View style={styles.loading}>
                  <ActivityIndicator color={t.colors.primary} />
                </View>
              ) : (
                <>
                  <PushNotificationsBootstrap />
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      contentStyle: { backgroundColor: t.colors.background },
                    }}
                  >
                    <Stack.Screen name="index" />
                    <Stack.Screen name="welcome" />
                    <Stack.Screen name="login" />
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="more" />
                    <Stack.Screen
                      name="notifications"
                      options={{ headerShown: false }}
                    />
                    <Stack.Screen
                      name="competitions"
                      options={{
                        headerShown: true,
                        title: "المسابقات",
                        headerTintColor: t.colors.brown,
                        headerStyle: { backgroundColor: t.colors.background },
                        headerTitleStyle: { fontFamily: t.fonts.bold },
                      }}
                    />
                    <Stack.Screen
                      name="institution-settings"
                      options={{
                        headerShown: false,
                      }}
                    />
                    <Stack.Screen
                      name="assistant-management"
                      options={{
                        headerShown: false,
                      }}
                    />
                    <Stack.Screen
                      name="evaluation"
                      options={{
                        headerShown: true,
                        title: "تقييم القرآن الكريم",
                        headerTintColor: t.colors.brown,
                        headerStyle: { backgroundColor: t.colors.background },
                        headerTitleStyle: { fontFamily: t.fonts.bold },
                      }}
                    />
                  </Stack>
                </>
              )}
            </EvaluationProvider>
          </QuranProvider>
        </AuthProvider>
        </SafeAreaProvider>
      </ToastProvider>
    </AlertProvider>
  );
}
const styles = StyleSheet.create({
  loading: {
    flex: 1,
    backgroundColor: t.colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
});
