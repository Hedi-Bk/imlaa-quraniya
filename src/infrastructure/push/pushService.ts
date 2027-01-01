import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import { getSupabaseClient } from "@/infrastructure/supabase";

export interface PushDispatchResult {
  sent: number;
  pending: number;
}

let registeredToken: string | null = null;
const PUSH_TOKEN_KEY = "registered-expo-push-token";

export async function registerPushToken(
  token: string,
  platform: "android" | "ios",
) {
  const { error } = await getSupabaseClient().rpc("q_register_push_token", {
    push_token: token,
    device_platform: platform,
  });
  if (error) throw new Error(error.message);
  await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token);
  registeredToken = token;
}

export async function unregisterPushToken() {
  if (Platform.OS === "web") return null;
  const token =
    registeredToken ?? (await SecureStore.getItemAsync(PUSH_TOKEN_KEY));
  if (!token) return null;
  const { error } = await getSupabaseClient().rpc("q_unregister_push_token", {
    push_token: token,
  });
  if (error) return error.message;
  await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY);
  registeredToken = null;
  return null;
}

export async function dispatchPushNotifications(
  notificationIds: string[] = [],
): Promise<PushDispatchResult> {
  const { data, error } = await getSupabaseClient().functions.invoke(
    "dispatch-push",
    { body: { notificationIds } },
  );
  if (error) throw new Error(error.message);
  if (!data?.ok || typeof data.sent !== "number" || typeof data.pending !== "number")
    throw new Error("لم يؤكد الخادم معالجة الإشعارات");
  return { sent: data.sent, pending: data.pending };
}
