import { View, FlatList, Pressable, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { Screen } from "@/components/layout/Screen";
import { Card, Copy, Empty } from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import { dateLabel } from "@/services/quranService";
import { setNotificationRead } from "@/features/notifications/services/notificationService";
import { theme as t } from "@/constants/theme";
export function NotificationsScreen() {
  const q = useQuran();
  const router = useRouter();
  if (q.membership && q.membership.role !== "guardian") {
    return <Redirect href="/(tabs)" />;
  }
  const unreadCount = q.notices.filter((notice) => !notice.read_at).length;
  async function openNotice(notification: (typeof q.notices)[number]) {
    if (!notification.read_at) {
      await q.run(() => setNotificationRead(notification.id, true));
    }
    if (notification.category === "evaluation")
      router.push({ pathname: "/evaluation", params: { view: "archive" } });
    else if (notification.category === "attendance")
      router.push("/(tabs)/attendance");
  }
  return (
    <Screen
      showHeader={false}
      scroll={false}
    >
      <View style={styles.topBar}>
        <View style={styles.topTitle}>
          <Copy bold size={28}>الإشعارات</Copy>
          <Copy color={t.colors.subtle} size={14}>
            {unreadCount} إشعارات غير مقروءة
          </Copy>
        </View>
        <Pressable
          accessibilityLabel="العودة إلى الصفحة السابقة"
          accessibilityRole="button"
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/(tabs)")
          }
          style={({ pressed }) => [
            styles.backButton,
            { opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Feather name="arrow-right" size={20} color={t.colors.brown} />
        </Pressable>
      </View>
      <FlatList
        data={q.notices}
        keyExtractor={(n) => n.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.info}>
            <Feather name="info" color={t.colors.primary} size={19} />
            <Copy size={14} color={t.colors.subtle} style={styles.flex}>
              تظهر هنا إشعارات الحضور ونتائج التقييم. يتطلب التنبيه على الهاتف
              إذن الإشعارات وإعداد مشروع EAS وبيانات المنصة.
            </Copy>
          </View>
        }
        ListEmptyComponent={
          <Empty
            title="لا توجد إشعارات بعد"
            message="تظهر إشعارات أبنائك عند اعتماد الغياب أو نشر برنامج أو نتيجة تقييم."
            icon="bell"
          />
        }
        ItemSeparatorComponent={() => <View style={styles.spacer} />}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              item.read_at ? item.title : `${item.title} · تحديد كمقروء`
            }
            onPress={() => void openNotice(item)}
            style={({ pressed }) => [
              styles.noticePressable,
              { opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <Card>
              <View style={styles.noticeHeader}>
              <Copy bold size={21} style={styles.flex}>
                {item.title}
              </Copy>
              <View
                style={[
                  styles.readBadge,
                  item.read_at ? styles.read : styles.unread,
                ]}
              >
                <Copy
                  bold
                  size={12}
                  color={item.read_at ? t.colors.subtle : t.colors.primary}
                >
                  {item.read_at ? "مقروء" : "جديد"}
                </Copy>
              </View>
              </View>
              <Copy>{item.message}</Copy>
              <Copy size={13} color={t.colors.subtle}>
                {dateLabel(item.created_at)} · {item.created_at.slice(11, 16)} UTC
              </Copy>
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
  topBar: {
    minHeight: 58,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12,
  },
  topTitle: {
    flex: 1,
    alignItems: "flex-end",
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.surface,
  },
  noticePressable: { borderRadius: t.radius.md },
  info: {
    padding: 16,
    backgroundColor: t.colors.primarySoft,
    borderRadius: 18,
    flexDirection: "row-reverse",
    gap: 10,
    marginBottom: 20,
  },
  flex: { flex: 1 },
  noticeHeader: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 8,
  },
  readBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  unread: { backgroundColor: t.colors.primarySoft },
  read: { backgroundColor: t.colors.muted },
  spacer: { height: 12 },
});
