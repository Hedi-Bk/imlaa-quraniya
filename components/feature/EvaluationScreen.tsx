import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAlert } from "@/template";
import { Screen } from "@/components/layout/Screen";
import { Button, Copy, ErrorBox } from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import { useEvaluations } from "@/hooks/useEvaluations";
import { MushafSourceCard } from "@/components/feature/evaluation/MushafSourceCard";
import { EvaluationSetup } from "@/components/feature/evaluation/EvaluationSetup";
import { EvaluationReader } from "@/components/feature/evaluation/EvaluationReader";
import { EvaluationReview } from "@/components/feature/evaluation/EvaluationReview";
import { EvaluationArchive } from "@/components/feature/evaluation/EvaluationArchive";
import type { EvaluationRecord } from "@/services/evaluationService";
import { theme as t } from "@/constants/theme";

type Workspace = "setup" | "archive" | "reader" | "review" | "detail";
export function EvaluationScreen() {
  const q = useQuran();
  const e = useEvaluations();
  const params = useLocalSearchParams<{ view?: string }>();
  const { showAlert } = useAlert();
  const insets = useSafeAreaInsets();
  const parent = q.membership?.role === "guardian";
  const [workspace, setWorkspace] = useState<Workspace>("setup");
  useEffect(() => {
    if (parent || params.view === "archive") setWorkspace("archive");
  }, [parent, params.view]);
  const archive = useCallback(() => {
    const close = () => {
      e.close();
      setWorkspace("archive");
    };
    if (e.correction)
      showAlert(
        "إلغاء التصحيح غير المعتمد؟",
        "النتيجة السابقة تبقى محفوظة؛ لن تُحفظ تغييرات التصحيح الحالية.",
        [
          { text: "متابعة التصحيح", style: "cancel" },
          { text: "إلغاء التصحيح", onPress: close },
        ],
      );
    else close();
  }, [e.close, e.correction, showAlert]);
  const open = useCallback(
    (record: EvaluationRecord) => {
      void e.open(record.id).then((ok) => {
        if (ok)
          setWorkspace(
            record.status === "draft" && e.canEdit(record)
              ? "reader"
              : "detail",
          );
      });
    },
    [e.open, e.canEdit],
  );
  const reading = workspace === "reader";
  const detail = workspace === "detail" || workspace === "review";
  return (
    <Screen
      title="تقييم القرآن الكريم"
      subtitle="قالون عن نافع · الحفظ والتجويد مستقلان"
      scroll={false}
      showHeader={false}
      safeEdges={["bottom", "left", "right"]}
    >
      <ErrorBox message={e.error} />
      {!reading && !detail ? (
        <View style={styles.tabs}>
          {!parent ? (
            <Tab
              label="تقييم جديد"
              selected={workspace === "setup"}
              onPress={() => setWorkspace("setup")}
            />
          ) : null}
          <Tab
            label={parent ? "نتائج أبنائي" : "الأرشيف"}
            selected={workspace === "archive"}
            onPress={() => setWorkspace("archive")}
          />
        </View>
      ) : null}
      {reading ? (
        <EvaluationReader
          onReview={() => setWorkspace("review")}
          onArchive={archive}
        />
      ) : detail ? (
        <EvaluationReview
          readOnly={workspace === "detail" && !e.correction}
          onRead={() => setWorkspace("reader")}
          onApproved={() => setWorkspace("detail")}
          onArchive={archive}
        />
      ) : workspace === "archive" ? (
        <EvaluationArchive onOpen={open} />
      ) : (
        <FlatList
          style={styles.flex}
          data={[]}
          renderItem={() => null}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            paddingBottom: insets.bottom + t.spacing.xl,
          }}
          ListHeaderComponent={
            <View style={styles.stack}>
              <MushafSourceCard />
              <EvaluationSetup onStarted={() => setWorkspace("reader")} />
              {e.records.some((r) => r.status === "draft") ? (
                <Button
                  label="استئناف مسودة سابقة من الأرشيف"
                  tone="secondary"
                  onPress={() => setWorkspace("archive")}
                />
              ) : null}
            </View>
          }
        />
      )}
    </Screen>
  );
}
interface TabProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}
function Tab({ label, selected, onPress }: TabProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tab,
        selected ? styles.active : null,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Copy
        bold
        color={selected ? t.colors.primary : t.colors.subtle}
        style={styles.center}
      >
        {label}
      </Copy>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: t.spacing.md },
  tabs: { flexDirection: "row-reverse", gap: t.spacing.md },
  tab: {
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
    borderBottomWidth: 2,
    borderBottomColor: t.colors.border,
  },
  active: { borderBottomColor: t.colors.primary },
  center: { textAlign: "center" },
});
