import { useCallback, useEffect, useRef } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { useRouter } from "expo-router";
import { useQuran } from "@/hooks/useQuran";
import { emitToast } from "@/shared/feedback";
import {
  dispatchPushNotifications,
  registerPushToken,
} from "@/infrastructure/push/pushService";
import { setNotificationRead } from "@/features/notifications/services/notificationService";

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
}

export function PushNotificationsBootstrap() {
  const q = useQuran();
  const router = useRouter();
  const handledResponse = useRef<string | null>(null);
  const userId = q.membership?.user_id;
  const isGuardian = q.membership?.role === "guardian";
  const refresh = q.refresh;
  const platform = Platform.OS;

  useEffect(() => {
    if (!userId || (platform !== "android" && platform !== "ios")) return;
    let active = true;
    void dispatchPushNotifications().catch((error: unknown) => {
      console.warn(
        "Could not retry pending push notifications",
        error instanceof Error ? error.message : "unknown error",
      );
    });

    if (!isGuardian) return;
    void (async () => {
      if (!Device.isDevice) {
        emitToast("تفعيل الإشعارات الفورية يتطلب هاتفًا فعليًا", "error");
        return;
      }
      const projectId =
        Constants.easConfig?.projectId ??
        Constants.expoConfig?.extra?.eas?.projectId;
      if (!projectId) {
        emitToast(
          "إشعارات الهاتف غير مهيأة بعد؛ أكمل ربط المشروع بحساب EAS.",
          "error",
        );
        return;
      }
      if (platform === "android") {
        await Notifications.setNotificationChannelAsync("default", {
          name: "إشعارات المؤسسة",
          importance: AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          sound: "default",
        });
      }
      let permissions = await Notifications.getPermissionsAsync();
      if (!permissions.granted)
        permissions = await Notifications.requestPermissionsAsync();
      if (!permissions.granted) {
        emitToast("اسمح بالإشعارات من إعدادات الهاتف لتلقي التنبيهات.", "error");
        return;
      }
      const pushToken = await Notifications.getExpoPushTokenAsync({ projectId });
      if (!active) return;
      await registerPushToken(pushToken.data, platform);
      if (active) await dispatchPushNotifications();
    })().catch((error: unknown) => {
      if (active)
        emitToast(
          error instanceof Error
            ? `تعذر تفعيل الإشعارات: ${error.message}`
            : "تعذر تفعيل الإشعارات على هذا الهاتف",
          "error",
        );
    });
    return () => {
      active = false;
    };
  }, [isGuardian, platform, userId]);

  const openNotification = useCallback(
    async (response: Notifications.NotificationResponse) => {
      if (!isGuardian) {
        await Notifications.clearLastNotificationResponseAsync();
        return;
      }
      const identifier = response.notification.request.identifier;
      if (handledResponse.current === identifier) return;
      handledResponse.current = identifier;
      const data = response.notification.request.content.data ?? {};
      const notificationId =
        typeof data.notificationId === "string" ? data.notificationId : "";
      if (notificationId) {
        try {
          await setNotificationRead(notificationId, true);
          await refresh();
        } catch (error) {
          emitToast(
            error instanceof Error ? error.message : "تعذر تحديث حالة الإشعار",
            "error",
          );
        }
      }
      if (data.type === "evaluation") {
        router.push({ pathname: "/evaluation", params: { view: "archive" } });
      } else if (data.type === "attendance") {
        router.push("/(tabs)/attendance");
      } else {
        router.push("/notifications");
      }
      await Notifications.clearLastNotificationResponseAsync();
    },
    [isGuardian, refresh, router],
  );

  useEffect(() => {
    if (platform === "web") return;
    const received = Notifications.addNotificationReceivedListener(() => {
      void refresh();
    });
    const response = Notifications.addNotificationResponseReceivedListener(
      (item) => void openNotification(item),
    );
    if (userId) {
      void Notifications.getLastNotificationResponseAsync().then((item) => {
        if (item) void openNotification(item);
      });
    }
    return () => {
      received.remove();
      response.remove();
    };
  }, [openNotification, platform, refresh, userId]);

  return null;
}
