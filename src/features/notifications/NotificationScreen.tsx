import { View, FlatList, StyleSheet } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Screen } from "@/components/layout/Screen";
import { Button, Card, Copy, Empty } from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import { dateLabel } from "@/services/quranService";
import { theme as t } from "@/constants/theme";
export function NotificationsScreen() {
  const q = useQuran();
  const router = useRouter();
  return (
    <Screen
      title="الإشعارات"
      subtitle="أحداث فعلية من الحلقة إلى الأسرة"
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
              الإشعارات داخل التطبيق مفعّلة للغياب وبرامج الحفظ واعتماد نتائج
              التقييم وتصحيحها. الإشعارات الفورية خارج التطبيق لم تُفعّل بعد.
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
            <Copy bold size={21}>
              {item.title}
            </Copy>
            <Copy>{item.message}</Copy>
            {item.title === "نتيجة تقييم جديدة" ||
            item.title === "تعديل نتيجة تقييم" ? (
              <Button
                label="عرض تقييمات الأبناء"
                tone="secondary"
                onPress={() =>
                  router.push({
                    pathname: "/evaluation",
                    params: { view: "archive" },
                  })
                }
              />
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
  spacer: { height: 12 },
});
