import { View, FlatList, Pressable, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Redirect, useRouter } from "expo-router";
import { Screen } from "@/components/layout/Screen";
import { Button, Card, Copy, Empty } from "@/components/ui/Primitives";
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
  async function toggleRead(notificationId: string, isRead: boolean) {
    await q.run(() => setNotificationRead(notificationId, isRead));
  }
  async function openNotice(notification: (typeof q.notices)[number]) {
    if (!notification.read_at)
      await q.run(() => setNotificationRead(notification.id, true));
    if (notification.category === "evaluation")
      router.push({ pathname: "/evaluation", params: { view: "archive" } });
    else if (notification.category === "attendance")
      router.push("/(tabs)/attendance");
  }
  return (
    <Screen
      title="الإشعارات"
      subtitle={`${unreadCount} إشعارات غير مقروءة`}
      scroll={false}
    >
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
            {item.category === "evaluation" ||
            item.category === "attendance" ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void openNotice(item)}
                style={styles.compactAction}
              >
                <Feather
                  name={item.category === "evaluation" ? "book-open" : "calendar"}
                  size={15}
                  color={t.colors.primary}
                />
                <Copy bold size={13} color={t.colors.primary}>
                  {item.category === "evaluation"
                    ? "عرض تقييمات الأبناء"
                    : "عرض سجل الحضور"}
                </Copy>
              </Pressable>
            ) : null}
            {item.recipient_id ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => void toggleRead(item.id, !item.read_at)}
                style={styles.compactAction}
              >
                <Feather
                  name={item.read_at ? "mail" : "eye"}
                  size={15}
                  color={t.colors.brown}
                />
                <Copy bold size={13} color={t.colors.brown}>
                  {item.read_at ? "تحديد كغير مقروء" : "تحديد كمقروء"}
                </Copy>
              </Pressable>
            ) : null}
            <Copy size={13} color={t.colors.subtle}>
              {dateLabel(item.created_at)} · {item.created_at.slice(11, 16)} UTC
            </Copy>
          </Card>
        )}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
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
  compactAction: {
    alignSelf: "flex-start",
    minHeight: 36,
    marginTop: 8,
    marginLeft: 8,
    paddingHorizontal: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: t.colors.border,
    backgroundColor: t.colors.surface,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 6,
  },
  spacer: { height: 12 },
});
