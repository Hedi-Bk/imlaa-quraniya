import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "../_shared/cors.ts";

const sourceUrl = "https://api.quranpedia.net/v1/mushafs/7";
type SourceAyah = {
  id: number;
  number: number;
  surah: string;
  page_number: number;
  text: string;
  juz: number;
  hizb: number;
};
type SourceSurah = { id: number; name: string; ayahs: SourceAyah[] };
type SourceMushaf = {
  id: number;
  name: string;
  description: string;
  bismillah: string;
  font_file: string;
  surahs: SourceSurah[];
};
function requireValid(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.serve(async (req: Request) => {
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
    if (!token) return reply({ error: "يلزم تسجيل الدخول" }, 401);
    const {
      data: { user },
      error: authError,
    } = await admin.auth.getUser(token);
    if (authError || !user) return reply({ error: "انتهت صلاحية الجلسة" }, 401);
    const { data: actor, error: actorError } = await admin
      .from("q_memberships")
      .select("role,institution_id")
      .eq("user_id", user.id)
      .single();
    if (actorError || actor?.role !== "imam")
      return reply({ error: "استيراد المصحف للإمام الرئيسي فقط" }, 403);
    const { data: institution, error: institutionError } = await admin
      .from("q_institutions")
      .select("mushaf_edition_id")
      .eq("id", actor.institution_id)
      .single();
    if (institutionError) throw institutionError;
    if (institution?.mushaf_edition_id) {
      const { data: edition, error } = await admin
        .from("q_mushaf_editions")
        .select("id,ready")
        .eq("id", institution.mushaf_edition_id)
        .single();
      if (error) throw error;
      if (edition?.ready)
        return reply({ ok: true, editionId: edition.id, reused: true });
    }
    // The only Quran-text HTTP source. Never use Hafs/Tanzil mappings or alter Unicode text.
    console.log("import-qaloun: fetching canonical Quranpedia mushaf 7");
    const response = await fetch(sourceUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) throw new Error(`Quranpedia: HTTP ${response.status}`);
    const raw = await response.text();
    const m = JSON.parse(raw) as SourceMushaf;
    requireValid(m.id === 7 && typeof m.font_file === "string", "Quranpedia: إصدار أو خط غير مطابق للمصدر المحدد");
    const fontUrl = m.font_file;
    requireValid(
      typeof m.name === "string" &&
        typeof m.description === "string" &&
        typeof m.bismillah === "string",
      "Quranpedia: بيانات تعريف غير مكتملة",
    );
    requireValid(
      Array.isArray(m.surahs) && m.surahs.length === 114,
      "Quranpedia: يجب أن يضم المصدر 114 سورة",
    );
    const hashBuffer = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(raw),
    );
    const version = Array.from(new Uint8Array(hashBuffer), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    const ayahs: Record<string, unknown>[] = [];
    const surahs: Record<string, unknown>[] = [];
    const ids = new Set<number>();
    const pages = new Set<number>();
    let ordinal = 0;
    let lastPage = 1;
    let lastJuz = 0;
    for (let i = 0; i < m.surahs.length; i++) {
      const s = m.surahs[i];
      requireValid(
        s.id === i + 1 &&
          typeof s.name === "string" &&
          Array.isArray(s.ayahs) &&
          s.ayahs.length > 0,
        "Quranpedia: ترتيب السور غير صحيح",
      );
      for (let j = 0; j < s.ayahs.length; j++) {
        const a = s.ayahs[j];
        requireValid(
          Number.isInteger(a.id) &&
            !ids.has(a.id) &&
            a.number === j + 1 &&
            Number(a.surah) === s.id,
          "Quranpedia: معرف أو ترقيم آية غير صحيح",
        );
        requireValid(
          typeof a.text === "string" && a.text.trim().length > 0,
          "Quranpedia: نص آية مفقود",
        );
        requireValid(
          Number.isInteger(a.page_number) &&
            a.page_number >= lastPage &&
            a.page_number > 0,
          "Quranpedia: ترتيب الصفحات غير صحيح",
        );
        requireValid(
          Number.isInteger(a.juz) &&
            a.juz <= 30 &&
            a.juz >= 0 &&
            Number.isInteger(a.hizb) &&
            a.hizb >= 0 &&
            a.hizb <= 240,
          "Quranpedia: بيانات أجزاء أو أحزاب غير صحيحة",
        );
        ids.add(a.id);
        pages.add(a.page_number);
        lastPage = a.page_number;
        lastJuz = Math.max(lastJuz, a.juz);
        ayahs.push({
          edition_id: version,
          source_id: a.id,
          surah_number: s.id,
          number: a.number,
          ordinal: ++ordinal,
          page: a.page_number,
          juz: a.juz,
          hizb: a.hizb,
          text: a.text,
        });
      }
      surahs.push({
        edition_id: version,
        number: s.id,
        name: s.name,
        ayah_count: s.ayahs.length,
        first_page: s.ayahs[0].page_number,
        last_page: s.ayahs[s.ayahs.length - 1].page_number,
      });
    }
    requireValid(
      pages.has(1) &&
        pages.size === lastPage &&
        lastJuz === 30 &&
        m.surahs[0].ayahs[0].juz === 1,
      "Quranpedia: المصحف أو الصفحات غير مكتملة",
    );
    // Cache the exact source TTF, without conversion, so Expo Web does not depend on the source server's CORS.
    const fontResponse = await fetch(fontUrl, {
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    requireValid(
      fontResponse.ok,
      `Quranpedia: تعذر تنزيل خط قالون (${fontResponse.status})`,
    );
    const fontBuffer = await fontResponse.arrayBuffer();
    const signature = new Uint8Array(
      fontBuffer,
      0,
      Math.min(4, fontBuffer.byteLength),
    );
    const isTtf =
      signature[0] === 0 &&
      signature[1] === 1 &&
      signature[2] === 0 &&
      signature[3] === 0;
    const isWoff =
      signature[0] === 119 &&
      signature[1] === 79 &&
      signature[2] === 70 &&
      (signature[3] === 70 || signature[3] === 50);
    requireValid(
      fontBuffer.byteLength > 128 &&
        fontBuffer.byteLength <= 10485760 &&
        (isTtf || isWoff),
      "Quranpedia: ملف الخط ليس TTF/WOFF صالحًا",
    );
    const fontDigest = await crypto.subtle.digest("SHA-256", fontBuffer);
    const fontHash = Array.from(new Uint8Array(fontDigest), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("");
    const fontName = new URL(fontUrl).pathname.split("/").pop() || "qaloun-font";
    const fontPath = `qaloun/${fontHash}/${fontName}`;
    const fontUpload = await admin.storage
      .from("quran-fonts")
      .upload(fontPath, fontBuffer, {
        contentType: "font/ttf",
        cacheControl: "31536000",
        upsert: true,
      });
    if (fontUpload.error) throw fontUpload.error;
    const edition = {
      id: version,
      source_id: 7,
      source_url: sourceUrl,
      name: m.name,
      description: m.description,
      font_url: fontUrl,
      font_storage_path: fontPath,
      font_sha256: fontHash,
      bismillah: m.bismillah,
      page_count: lastPage,
      ayah_count: ordinal,
      surah_count: 114,
    };
    // Each request is comfortably below the database 1 MB limit; retries never replace existing canonical rows.
    const first = await admin
      .from("q_mushaf_editions")
      .upsert(edition, { onConflict: "id", ignoreDuplicates: true });
    if (first.error) throw first.error;
    const surahResult = await admin
      .from("q_quran_surahs")
      .upsert(surahs, {
        onConflict: "edition_id,number",
        ignoreDuplicates: true,
      });
    if (surahResult.error) throw surahResult.error;
    const batches: Record<string, unknown>[][] = [];
    let batch: Record<string, unknown>[] = [];
    let batchBytes = 2;
    for (const ayah of ayahs) {
      const bytes =
        new TextEncoder().encode(JSON.stringify(ayah)).byteLength + 1;
      requireValid(bytes < 600000, "Quranpedia: حجم سجل آية غير متوقع");
      if (batch.length >= 100 || batchBytes + bytes > 600000) {
        batches.push(batch);
        batch = [];
        batchBytes = 2;
      }
      batch.push(ayah);
      batchBytes += bytes;
    }
    if (batch.length) batches.push(batch);
    for (let i = 0; i < batches.length; i += 4) {
      const results = await Promise.all(
        batches
          .slice(i, i + 4)
          .map((batch) =>
            admin
              .from("q_quran_ayahs")
              .upsert(batch, {
                onConflict: "edition_id,source_id",
                ignoreDuplicates: true,
              }),
          ),
      );
      for (const result of results) if (result.error) throw result.error;
    }
    const final = await admin.rpc("q_finalize_mushaf", {
      mid: version,
      inst: actor.institution_id,
    });
    if (final.error) throw final.error;
    console.log(
      `import-qaloun: verified ${surahs.length} surahs, ${ordinal} ayahs, ${lastPage} pages`,
    );
    return reply({ ok: true, editionId: version, reused: false });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === "object" && error !== null && "message" in error
          ? String((error as { message: unknown }).message)
          : JSON.stringify(error);
    console.error("import-qaloun failed:", message);
    return reply(
      {
        error: message.startsWith("Quranpedia:")
          ? message
          : "لم يكتمل استيراد مصحف قالون. أعد المحاولة؛ لن تُعرض بيانات جزئية.",
      },
      500,
    );
  }
});
