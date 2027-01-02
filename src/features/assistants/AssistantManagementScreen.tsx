import { Screen } from "@/components/layout/Screen";
import { AssistantManagement } from "@/features/assistants/AssistantManagement";
import { Redirect } from "expo-router";
import { useQuran } from "@/hooks/useQuran";

export function AssistantManagementScreen() {
  const q = useQuran();

  if (q.loading) return null;
  if (!q.membership || q.membership.role !== "imam") {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <Screen
      title="إدارة الأئمة المساعدين"
      subtitle="الحسابات والصلاحيات والحلقات"
      showBackButton
    >
      <AssistantManagement hideTitle />
    </Screen>
  );
}
