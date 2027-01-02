import { useEffect, useState } from "react";
import { Platform, Pressable, StyleSheet, UIManager, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { Screen } from "@/components/layout/Screen";
import {
  Button,
  Card,
  Copy,
  ErrorBox,
  Field,
} from "@/components/ui/Primitives";
import { useQuran } from "@/hooks/useQuran";
import {
  addGroup,
  listSurahs,
  updateGroup,
  type Group,
  type SurahOption,
} from "@/services/quranService";
import { theme as t } from "@/constants/theme";

interface GroupEditorProps {
  group: Group | null;
  onBack: () => void;
}

export function GroupEditor({ group, onBack }: GroupEditorProps) {
  const q = useQuran();
  const [name, setName] = useState(group?.name ?? "");
  const [selectedSurahs, setSelectedSurahs] = useState<number[]>(
    group?.selected_surah_numbers ?? [],
  );
  const [surahs, setSurahs] = useState<SurahOption[]>([]);
  const [surahsOpen, setSurahsOpen] = useState(false);
  const [surahError, setSurahError] = useState("");

  useEffect(() => {
    void listSurahs()
      .then(setSurahs)
      .catch((error) =>
        setSurahError(
          error instanceof Error ? error.message : "تعذر تحميل السور",
        ),
      );
  }, []);

  function toggleSurah(number: number) {
    setSelectedSurahs((current) =>
      current.includes(number)
        ? current.filter((value) => value !== number)
        : [...current, number],
    );
  }

  function toggleSurahs() {
    if (Platform.OS === "android")
      UIManager.setLayoutAnimationEnabledExperimental?.(true);
    setSurahsOpen((value) => !value);
  }

  return (
    <Screen
      title={group ? "تعديل الحلقة" : "إضافة حلقة جديدة"}
      subtitle="حدد اسم الحلقة والسور التي ستتعلمها"
    >
      <Card>
        <View style={styles.editorTop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="العودة إلى الحلقات"
            onPress={onBack}
            style={({ pressed }) => [
              styles.backButton,
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Feather name="arrow-right" size={20} color={t.colors.brown} />
          </Pressable>
        </View>
        <Field label="اسم الحلقة" value={name} onChangeText={setName} />
        <Pressable onPress={toggleSurahs} style={styles.surahToggle}>
          <View style={styles.flex}>
            <Copy bold>السور التي ستتعلمها الحلقة</Copy>
            <Copy size={13} color={t.colors.subtle}>
              {selectedSurahs.length
                ? `${selectedSurahs.length} سور محددة`
                : "اضغط لفتح قائمة السور"}
            </Copy>
          </View>
          <Feather
            name={surahsOpen ? "chevron-up" : "chevron-down"}
            size={21}
            color={t.colors.primary}
          />
        </Pressable>
        {surahsOpen ? (
          <>
            <ErrorBox message={surahError} />
            {!surahs.length && !surahError ? (
              <Copy color={t.colors.subtle}>
                لا توجد سور محمّلة بعد. استورد مصحف قالون المعتمد أولًا من قسم
                التقييم.
              </Copy>
            ) : null}
            <View style={styles.surahGrid}>
              {surahs.map((surah) => (
                <Pressable
                  key={surah.number}
                  onPress={() => toggleSurah(surah.number)}
                  style={[
                    styles.surah,
                    selectedSurahs.includes(surah.number)
                      ? styles.surahActive
                      : null,
                  ]}
                >
                  <Copy
                    color={
                      selectedSurahs.includes(surah.number)
                        ? t.colors.surface
                        : t.colors.brown
                    }
                  >
                    {surah.number}. {surah.name}
                  </Copy>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}
        <Button
          label={group ? "حفظ تعديل الحلقة" : "إضافة الحلقة"}
          loading={q.busy}
          disabled={!name.trim() || (!group && !selectedSurahs.length)}
          onPress={() =>
            void q.run(async () => {
              if (group)
                await updateGroup(group.id, name, selectedSurahs);
              else
                await addGroup(q.institution!.id, name, selectedSurahs);
              onBack();
            })
          }
        />
        <Button label="إلغاء" tone="secondary" onPress={onBack} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  editorTop: {
    flexDirection: "row-reverse",
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: t.colors.background,
  },
  surahToggle: {
    minHeight: 64,
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
    backgroundColor: t.colors.primarySoft,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: 12,
  },
  surahGrid: {
    flexDirection: "row-reverse",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
  },
  surah: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: t.colors.muted,
  },
  surahActive: { backgroundColor: t.colors.primary },
});
