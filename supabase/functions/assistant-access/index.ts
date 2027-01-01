import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const reply = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  if (req.method !== "POST") return reply({ error: "طريقة غير مسموحة" }, 405);
  try {
    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );
    const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return reply({ error: "يجب تسجيل الدخول" }, 401);
    const { data: auth, error: authError } = await admin.auth.getUser(token);
    if (authError || !auth.user) return reply({ error: "انتهت صلاحية الجلسة" }, 401);
    const { data: actor, error: actorError } = await admin
      .from("q_memberships")
      .select("*")
      .eq("user_id", auth.user.id)
      .single();
    if (actorError || actor?.role !== "imam")
      return reply({ error: "هذه العملية للإمام الرئيسي فقط" }, 403);
    const body = await req.json();
    const action = typeof body.action === "string" ? body.action : "create";

    if (action === "create") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
      if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 8 || !displayName)
        return reply({ error: "أكمل البريد والاسم وكلمة سر من 8 أحرف على الأقل" }, 400);
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { display_name: displayName },
      });
      if (createError || !created.user)
        return reply({ error: "تعذر إنشاء الحساب. قد يكون البريد مستخدمًا." }, 400);
      const { error: membershipError } = await admin.from("q_memberships").insert({
        user_id: created.user.id,
        institution_id: actor.institution_id,
        role: "assistant",
        display_name: displayName,
        must_change_password: true,
      });
      if (membershipError) {
        await admin.auth.admin.deleteUser(created.user.id);
        throw membershipError;
      }
      const { error: permissionError } = await admin.from("q_assistant_permissions").insert({
        user_id: created.user.id,
        institution_id: actor.institution_id,
      });
      if (permissionError) throw permissionError;
      const { error: auditError } = await admin.from("q_audit").insert({
        institution_id: actor.institution_id,
        actor_id: auth.user.id,
        action: "إنشاء حساب إمام مساعد",
        entity_id: created.user.id,
      });
      if (auditError) throw auditError;
      return reply({ ok: true });
    }

    const userId = typeof body.userId === "string" ? body.userId : "";
    if (!userId) return reply({ error: "حساب الإمام المساعد مطلوب" }, 400);
    const { data: target, error: targetError } = await admin
      .from("q_memberships")
      .select("user_id, institution_id, role")
      .eq("user_id", userId)
      .single();
    if (targetError || !target ||
      target.role !== "assistant" ||
      target.institution_id !== actor.institution_id)
      return reply({ error: "حساب الإمام المساعد غير متاح" }, 404);

    if (action === "update") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const password = typeof body.password === "string" ? body.password : "";
      const displayName = typeof body.displayName === "string" ? body.displayName.trim() : "";
      if (!displayName || !/^\S+@\S+\.\S+$/.test(email))
        return reply({ error: "أكمل الاسم والبريد الإلكتروني" }, 400);
      if (password && password.length < 8)
        return reply({ error: "كلمة السر يجب أن تحتوي على 8 أحرف على الأقل" }, 400);

      const attributes: { email: string; email_confirm: boolean; password?: string; user_metadata: { display_name: string }; } =
        { email, email_confirm: true, user_metadata: { display_name: displayName } };
      if (password) attributes.password = password;
      const { error: updateAuthError } = await admin.auth.admin.updateUserById(userId, attributes);
      if (updateAuthError)
        return reply({ error: "تعذر تعديل بيانات الدخول. قد يكون البريد مستخدمًا." }, 400);
      const membershipUpdate: { display_name: string; must_change_password?: boolean } =
        { display_name: displayName };
      if (password) membershipUpdate.must_change_password = true;
      const { error: updateMembershipError } = await admin
        .from("q_memberships")
        .update(membershipUpdate)
        .eq("user_id", userId);
      if (updateMembershipError) throw updateMembershipError;
      await admin.from("q_audit").insert({
        institution_id: actor.institution_id,
        actor_id: auth.user.id,
        action: "تعديل حساب إمام مساعد",
        entity_id: userId,
      });
      return reply({ ok: true });
    }

    if (action === "delete") {
      await admin.from("q_audit").insert({
        institution_id: actor.institution_id,
        actor_id: auth.user.id,
        action: "حذف حساب إمام مساعد",
        entity_id: userId,
      });
      const { error: membershipDeleteError } = await admin
        .from("q_memberships")
        .delete()
        .eq("user_id", userId);
      if (membershipDeleteError) throw membershipDeleteError;
      const { error: deleteAuthError } = await admin.auth.admin.deleteUser(userId);
      if (deleteAuthError) throw deleteAuthError;
      return reply({ ok: true });
    }

    return reply({ error: "الإجراء غير معروف" }, 400);
  } catch (error) {
    console.error("assistant-access failed", error instanceof Error ? error.message : "database failure");
    return reply({ error: "تعذرت العملية؛ لم يتم تأكيد التعديل بشكل مكتمل." }, 500);
  }
});
