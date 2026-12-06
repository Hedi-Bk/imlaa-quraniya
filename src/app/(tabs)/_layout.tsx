import { Tabs } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuran } from "@/hooks/useQuran";
import { theme as t } from "@/constants/theme";
export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const q = useQuran();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.colors.primary,
        tabBarInactiveTintColor: t.colors.subtle,
        tabBarLabelStyle: { fontFamily: t.fonts.bold, fontSize: 12 },
        tabBarStyle: {
          height: Platform.select({
            ios: insets.bottom + 60,
            android: insets.bottom + 60,
            default: 70,
          }),
          paddingTop: 8,
          paddingBottom: Platform.select({
            ios: insets.bottom + 8,
            android: insets.bottom + 8,
            default: 8,
          }),
          paddingHorizontal: 16,
          backgroundColor: t.colors.surface,
          borderTopColor: t.colors.border,
          borderTopWidth: 1,
        },
        tabBarItemStyle: { borderRadius: 12 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "الرئيسية",
          tabBarIcon: ({ color, size }) => (
            <Feather name="home" size={size} color={typeof color === "string" ? color : t.colors.subtle} />
          ),
        }}
      />
      <Tabs.Screen
        name="students"
        options={{
          title: q.membership?.role === "guardian" ? "أبنائي" : "التلاميذ",
          tabBarIcon: ({ color, size }) => (
            <Feather name="users" size={size} color={typeof color === "string" ? color : t.colors.subtle} />
          ),
        }}
      />
      <Tabs.Screen
        name="attendance"
        options={{
          title: "الحضور",
          tabBarIcon: ({ color, size }) => (
            <Feather name="check-square" size={size} color={typeof color === "string" ? color : t.colors.subtle} />
          ),
        }}
      />
      <Tabs.Screen
        name="groups"
        options={{
          title: "الحلقات",
          tabBarIcon: ({ color, size }) => (
            <Feather name="grid" size={size} color={typeof color === "string" ? color : t.colors.subtle} />
          ),
        }}
      />
      <Tabs.Screen
        name="assessment"
        options={{
          title: "التقييم",
          tabBarIcon: ({ color, size }) => (
            <Feather name="book-open" size={size} color={typeof color === "string" ? color : t.colors.subtle} />
          ),
        }}
      />
    </Tabs>
  );
}
