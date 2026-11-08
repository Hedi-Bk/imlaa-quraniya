import { type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { useQuran } from "@/hooks/useQuran";
import { Copy } from "@/components/ui/Primitives";
import { theme as t } from "@/constants/theme";

interface ScreenProps {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  publicScreen?: boolean;
  scroll?: boolean;
  showHeader?: boolean;
  safeEdges?: Edge[];
}

export function Screen({
  children,
  title,
  subtitle,
  publicScreen = false,
  scroll = true,
  showHeader = true,
  safeEdges,
}: ScreenProps) {
  const q = useQuran();
  const router = useRouter();

  if (!publicScreen && q.loading) {
    return (
      <SafeAreaView edges={safeEdges} style={styles.safe}>
        <View style={styles.loading}>
          <ActivityIndicator color={t.colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!publicScreen && !q.session) {
    return <Redirect href="/welcome" />;
  }

  const content = (
    <View style={[styles.content, !scroll && styles.fillContent]}>
      {showHeader ? (
        <View style={styles.header}>
          <View style={styles.heading}>
            {title ? (
              <Copy bold size={28}>
                {title}
              </Copy>
            ) : null}
            {subtitle ? <Copy color={t.colors.subtle}>{subtitle}</Copy> : null}
          </View>
          {!publicScreen ? (
            <Pressable
              accessibilityLabel="الإشعارات"
              accessibilityRole="button"
              onPress={() => router.push("/notifications")}
              style={styles.iconButton}
            >
              <Feather name="bell" size={20} color={t.colors.brown} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={safeEdges} style={styles.safe}>
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: t.colors.background,
  },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    width: "100%",
    maxWidth: 1100,
    alignSelf: "center",
    paddingHorizontal: 20,
    paddingBottom: 28,
  },
  fillContent: {
    flex: 1,
  },
  header: {
    minHeight: 76,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heading: {
    flex: 1,
    gap: 3,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.surface,
  },
});
