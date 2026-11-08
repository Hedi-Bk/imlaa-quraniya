import { memo } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useEvaluations } from "@/hooks/useEvaluations";
import { useQuran } from "@/hooks/useQuran";
import { Button, Card, Copy } from "@/components/ui/Primitives";
import { theme as t } from "@/constants/theme";
interface MushafSourceCardProps {
  compact?: boolean;
}
export const MushafSourceCard = memo(function MushafSourceCard({
  compact = false,
}: MushafSourceCardProps) {
  const e = useEvaluations();
  const q = useQuran();
  const m = e.catalog?.edition;
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.icon}>
          <Feather name="book-open" size={24} color={t.colors.gold} />
        </View>
        <View style={styles.flex}>
          <Copy bold color={t.colors.surface} size={22}>
            مصحف قالون · Quranpedia
          </Copy>
          <Copy color={t.colors.surface}>المصحف 7 · ترقيم المصدر المعتمد</Copy>
        </View>
      </View>
      {m ? (
        <>
          <View style={styles.badges}>
            <Copy bold color={t.colors.surface}>
              {m.surah_count} سورة
            </Copy>
            <Copy bold color={t.colors.surface}>
              {m.page_count} صفحة
            </Copy>
            <Copy bold color={t.colors.surface}>
              {m.ayah_count} آية
            </Copy>
          </View>
          {!compact ? (
            <>
              <Copy color={t.colors.surface}>{m.description}</Copy>
              <Copy color={t.colors.surface} size={14}>
                إصدار محفوظ ببصمة SHA-256: {m.id.slice(0, 12)}
              </Copy>
            </>
          ) : null}
          <Copy color={t.colors.surface} size={14}>
            {e.fontReady
              ? "خط UthmanicQaloun_V21.ttf محمّل"
              : "لن تُعرض الآيات حتى يكتمل تحميل الخط المحدد"}
          </Copy>
        </>
      ) : (
        <Copy color={t.colors.surface}>
          يستورد الإمام النص الكامل وصفحاته من رابط Quranpedia المحدد؛ لا
          تُستخدم خريطة حفص أو مصدر بديل.
        </Copy>
      )}
      {e.catalogLoading || e.importing ? (
        <View style={styles.row}>
          <ActivityIndicator color={t.colors.gold} />
          <Copy color={t.colors.surface} style={styles.flex}>
            {e.importing
              ? "جارٍ الاستيراد والتحقق من اكتمال السور والصفحات…"
              : "جارٍ تحميل النص والخط…"}
          </Copy>
        </View>
      ) : !m && q.membership?.role === "imam" ? (
        <Button
          label="استيراد مصحف قالون المعتمد"
          icon="download"
          onPress={() => void e.importMushaf()}
        />
      ) : !m ? (
        <Copy color={t.colors.surface}>
          بانتظار استيراد المصحف واعتماده من الإمام الرئيسي.
        </Copy>
      ) : !e.fontReady ? (
        <Button
          label="إعادة تحميل النص والخط"
          tone="secondary"
          onPress={() => void e.reloadCatalog()}
        />
      ) : null}
    </View>
  );
});
const styles = StyleSheet.create({
  card: {
    padding: t.spacing.lg,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.brown,
    gap: t.spacing.md,
  },
  row: {
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: t.spacing.md,
  },
  flex: { flex: 1 },
  icon: {
    width: 48,
    height: 48,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.overlay,
    alignItems: "center",
    justifyContent: "center",
  },
  badges: { flexDirection: "row-reverse", flexWrap: "wrap", gap: t.spacing.lg },
});
