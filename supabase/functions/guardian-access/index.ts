import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";
Deno.serve(async (req) => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });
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
    const {
      data: { user },
      error: authError,
    } = await admin.auth.getUser(token);
    if (authError || !user) return reply({ error: "انتهت صلاحية الجلسة" }, 401);
    const { data: actor, error: actorError } = await admin
      .from("q_memberships")
      .select("*")
      .eq("user_id", user.id)
      .single();
    if (actorError || actor?.role !== "imam")
      return reply({ error: "هذه العملية للإمام الرئيسي فقط" }, 403);
    const { studentId, password, reset } = await req.json();
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    )
      return reply(
        { error: "كلمة السر المؤقتة يجب أن تحتوي على 8 أحرف على الأقل" },
        400,
      );
    const { data: student, error: studentError } = await admin
      .from("q_students")
      .select("*")
      .eq("id", studentId)
      .eq("institution_id", actor.institution_id)
      .single();
    if (studentError || !student)
      return reply({ error: "التلميذ غير متاح" }, 404);
    const phone = student.guardian_phone;
    if (!/^[2-9]\d{7}$/.test(phone))
      return reply({ error: "رقم الهاتف غير صحيح" }, 400);
    const { data: existing, error: lookupError } = await admin
      .from("q_memberships")
      .select("*")
      .eq("institution_id", actor.institution_id)
      .eq("phone", phone)
      .eq("role", "guardian")
      .maybeSingle();
    if (lookupError) throw lookupError;
    let guardianId = existing?.user_id;
    if (reset) {
      if (!guardianId) return reply({ error: "أنشئ حساب الولي أولًا" }, 400);
      const { data: link } = await admin
        .from("q_guardian_links")
        .select("*")
        .eq("student_id", student.id)
        .eq("guardian_id", guardianId)
        .maybeSingle();
      if (!link) return reply({ error: "الحساب غير مرتبط بهذا التلميذ" }, 403);
      const { error } = await admin.auth.admin.updateUserById(guardianId, {
        password,
      });
      if (error) throw error;
      const r = await admin
        .from("q_memberships")
        .update({ must_change_password: true })
        .eq("user_id", guardianId);
      if (r.error) throw r.error;
    } else {
      if (!guardianId) {
        const { data, error } = await admin.auth.admin.createUser({
          email: `${phone}@guardians.istiqama.app`,
          password,
          email_confirm: true,
          user_metadata: { username: student.guardian_name },
        });
        if (error || !data.user)
          return reply(
            {
              error:
                "تعذر إنشاء الحساب. قد يكون الرقم مستخدمًا؛ تحقق منه قبل إعادة المحاولة.",
            },
            400,
          );
        guardianId = data.user.id;
        const r = await admin.from("q_memberships").insert({
          user_id: guardianId,
          institution_id: actor.institution_id,
          role: "guardian",
          display_name: student.guardian_name,
          phone,
          must_change_password: true,
        });
        if (r.error) throw r.error;
      }
      const r = await admin
        .from("q_guardian_links")
        .upsert(
          { guardian_id: guardianId, student_id: student.id },
          { onConflict: "guardian_id,student_id" },
        );
      if (r.error) throw r.error;
    }
    const audit = await admin.from("q_audit").insert({
      institution_id: actor.institution_id,
      actor_id: user.id,
      action: reset ? "إعادة تعيين كلمة سر الولي" : "ربط حساب الولي",
      entity_id: student.id,
    });
    if (audit.error) throw audit.error;
    return reply({ ok: true, reused: !!existing && !reset });
  } catch (error) {
    console.error(
      "guardian-access operation failed",
      error instanceof Error ? error.message : "database failure",
    );
    return reply(
      { error: "تعذرت العملية؛ تحقق من الحساب والربط قبل المحاولة مجددًا." },
      500,
    );
  }
});
