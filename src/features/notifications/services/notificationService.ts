import { getSupabaseClient } from "@/infrastructure/supabase";

export async function setNotificationRead(
  notificationId: string,
  isRead: boolean,
) {
  const { error } = await getSupabaseClient().rpc("q_set_notification_read", {
    notification_id: notificationId,
    is_read: isRead,
  });
  if (error) throw new Error(error.message);
}
