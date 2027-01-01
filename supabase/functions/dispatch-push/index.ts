import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

type PushToken = {
  expo_push_token: string;
};

type Notice = {
  id: string;
  recipient_id: string | null;
  created_by: string | null;
  title: string;
  message: string;
  data: Record<string, unknown>;
};

type PushTicket = {
  status?: string;
  message?: string;
  details?: { error?: string };
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (request) => {
  if (request.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  if (request.method !== "POST")
    return reply({ error: "طريقة غير مسموحة" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey)
    return reply({ error: "إعدادات خدمة الإشعارات غير مكتملة" }, 500);

  const authorization = request.headers.get("Authorization");
  const accessToken = authorization?.replace(/^Bearer\s+/i, "");
  if (!accessToken) return reply({ error: "يجب تسجيل الدخول" }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const {
    data: { user },
    error: authError,
  } = await admin.auth.getUser(accessToken);
  if (authError || !user) return reply({ error: "انتهت صلاحية الجلسة" }, 401);

  let requestedIds: string[] = [];
  try {
    const body = await request.json();
    if (
      body.notificationIds !== undefined &&
      (!Array.isArray(body.notificationIds) ||
        body.notificationIds.length > 500 ||
        body.notificationIds.some(
          (id: unknown) => typeof id !== "string" || !uuidPattern.test(id),
        ))
    )
      return reply({ error: "قائمة الإشعارات غير صالحة" }, 400);
    requestedIds = [...new Set(body.notificationIds ?? [])];
  } catch {
    return reply({ error: "بيانات الطلب غير صالحة" }, 400);
  }

  let noticeQuery = admin
    .from("q_notifications")
    .select("id,recipient_id,created_by,title,message,data")
    .not("recipient_id", "is", null);
  if (requestedIds.length) {
    noticeQuery = noticeQuery.in("id", requestedIds);
  } else {
    noticeQuery = noticeQuery
      .or(`recipient_id.eq.${user.id},created_by.eq.${user.id}`)
      .order("created_at", { ascending: false })
      .limit(500);
  }
  const { data: notices, error: noticeError } = await noticeQuery;
  if (noticeError) {
    console.error("Could not load push notifications", noticeError.message);
    return reply({ error: "تعذر تحميل الإشعارات المطلوب إرسالها" }, 500);
  }

  const noticeRows = (notices ?? []) as Notice[];
  if (
    requestedIds.length &&
    noticeRows.length !== requestedIds.length
  )
    return reply({ error: "بعض الإشعارات غير متاحة" }, 403);
  if (
    noticeRows.some(
      (notice) =>
        notice.recipient_id !== user.id && notice.created_by !== user.id,
    )
  )
    return reply({ error: "غير مصرح بإرسال هذه الإشعارات" }, 403);
  if (!noticeRows.length) return reply({ ok: true, sent: 0, pending: 0 });

  const noticeIds = noticeRows.map((notice) => notice.id);
  const { data: outboxRows, error: outboxError } = await admin
    .from("q_push_outbox")
    .select("notification_id,status,next_attempt_at")
    .in("notification_id", noticeIds)
    .in("status", ["pending", "no_token", "retry", "sending"]);
  if (outboxError) {
    console.error("Could not load push queue", outboxError.message);
    return reply({ error: "تعذر تحميل قائمة الإرسال" }, 500);
  }

  const now = Date.now();
  const dueIds = new Set(
    (outboxRows ?? [])
      .filter(
        (row) =>
          !row.next_attempt_at ||
          new Date(row.next_attempt_at).getTime() <= now,
      )
      .map((row) => row.notification_id as string),
  );
  const pendingNotices = noticeRows.filter((notice) =>
    dueIds.has(notice.id),
  );
  if (!pendingNotices.length)
    return reply({ ok: true, sent: 0, pending: noticeRows.length });

  const recipientIds = [
    ...new Set(
      pendingNotices
        .map((notice) => notice.recipient_id)
        .filter((id): id is string => !!id),
    ),
  ];
  const { data: tokenRows, error: tokenError } = await admin
    .from("q_push_tokens")
    .select("user_id,expo_push_token")
    .in("user_id", recipientIds);
  if (tokenError) {
    console.error("Could not load guardian push tokens", tokenError.message);
    return reply({ error: "تعذر تحميل أجهزة الأولياء" }, 500);
  }
  const tokensByUser = new Map<string, PushToken[]>();
  for (const token of tokenRows ?? []) {
    const rows = tokensByUser.get(token.user_id) ?? [];
    rows.push({ expo_push_token: token.expo_push_token });
    tokensByUser.set(token.user_id, rows);
  }

  let sent = 0;
  let pending = noticeRows.length - pendingNotices.length;
  const expoAccessToken = Deno.env.get("EXPO_ACCESS_TOKEN");

  for (const notice of pendingNotices) {
    const tokens = tokensByUser.get(notice.recipient_id ?? "") ?? [];
    if (tokens.length === 0) {
      const noTokens = await admin
        .from("q_push_outbox")
        .update({
          status: "no_token",
          last_error: "لا يوجد جهاز مسجل لهذا الولي",
          next_attempt_at: null,
        })
        .eq("notification_id", notice.id);
      if (noTokens.error) {
        console.error("Could not update unregistered push delivery", noTokens.error.message);
      }
      pending++;
      continue;
    }

    const { data: claimed, error: claimError } = await admin.rpc(
      "q_claim_push_delivery",
      { p_notification_id: notice.id },
    );
    if (claimError) {
      console.error("Could not claim push notification", claimError.message);
      pending++;
      continue;
    }
    if (!claimed) {
      pending++;
      continue;
    }

    const { data: delivery, error: deliveryError } = await admin
      .from("q_push_outbox")
      .select("attempts,sent_push_tokens")
      .eq("notification_id", notice.id)
      .single();
    if (deliveryError || !delivery) {
      console.error(
        "Could not read claimed push delivery",
        deliveryError?.message ?? "missing row",
      );
      pending++;
      continue;
    }

    const sentTokens = new Set<string>(delivery.sent_push_tokens ?? []);
    const unsentTokens = tokens
      .map((token) => token.expo_push_token)
      .filter((token) => !sentTokens.has(token));

    if (unsentTokens.length === 0) {
      const update = await admin
        .from("q_push_outbox")
        .update({
          status: "sent",
          last_error: null,
          next_attempt_at: null,
          sent_at: new Date().toISOString(),
        })
        .eq("notification_id", notice.id);
      if (update.error) {
        console.error("Could not update push delivery", update.error.message);
        pending++;
      } else {
        sent++;
      }
      continue;
    }

    const sentNow: string[] = [];
    const invalidTokens: string[] = [];
    const failures: string[] = [];
    for (let offset = 0; offset < unsentTokens.length; offset += 100) {
      const chunk = unsentTokens.slice(offset, offset + 100);
      try {
        const headers = new Headers({ "Content-Type": "application/json" });
        if (expoAccessToken)
          headers.set("Authorization", `Bearer ${expoAccessToken}`);
        const response = await fetch("https://exp.host/--/api/v2/push/send", {
          method: "POST",
          headers,
          body: JSON.stringify(
            chunk.map((to) => ({
              to,
              sound: "default",
              title: notice.title,
              body: notice.message,
              data: { ...notice.data, notificationId: notice.id },
              channelId: "default",
              priority: "high",
            })),
          ),
        });
        const result = await response.json();
        if (!response.ok || !Array.isArray(result.data)) {
          failures.push(
            typeof result.errors?.[0]?.message === "string"
              ? result.errors[0].message.slice(0, 300)
              : `Expo Push HTTP ${response.status}`,
          );
          continue;
        }

        (result.data as PushTicket[]).forEach((ticket, index) => {
          if (ticket.status === "ok") {
            sentNow.push(chunk[index]);
          } else {
            failures.push(
              (ticket.message ?? "Expo لم يقبل الإشعار").slice(0, 300),
            );
            if (ticket.details?.error === "DeviceNotRegistered")
              invalidTokens.push(chunk[index]);
          }
        });
      } catch (error) {
        failures.push(
          error instanceof Error ? error.message.slice(0, 300) : "فشل الاتصال بخدمة push",
        );
      }
    }

    if (invalidTokens.length) {
      const removed = await admin
        .from("q_push_tokens")
        .delete()
        .in("expo_push_token", invalidTokens);
      if (removed.error)
        console.error("Could not remove invalid push tokens", removed.error.message);
    }

    for (const token of sentNow) sentTokens.add(token);
    const allCurrentTokensSent =
      tokens.length > 0 &&
      tokens.every((token) => sentTokens.has(token.expo_push_token));
    const nextAttempt = new Date(
      Date.now() + Math.min(60, 2 ** Math.min(delivery.attempts, 6)) * 60_000,
    ).toISOString();
    const update = await admin
      .from("q_push_outbox")
      .update({
        status: allCurrentTokensSent
          ? "sent"
          : "retry",
        sent_push_tokens: [...sentTokens],
        last_error: failures.length ? failures.join("; ").slice(0, 1000) : null,
        next_attempt_at: allCurrentTokensSent ? null : nextAttempt,
        sent_at: allCurrentTokensSent ? new Date().toISOString() : null,
      })
      .eq("notification_id", notice.id);
    if (update.error) {
      console.error("Could not save push result", update.error.message);
      pending++;
    } else if (allCurrentTokensSent) {
      sent++;
    } else {
      pending++;
    }
  }

  return reply({ ok: true, sent, pending });
});
