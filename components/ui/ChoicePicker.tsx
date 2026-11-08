import { memo, useMemo, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { Button, Copy, Empty, Field } from "@/components/ui/Primitives";
import { theme as t } from "@/constants/theme";
interface Choice {
  value: string;
  label: string;
  hint?: string;
}
interface ChoicePickerProps {
  label: string;
  value: string;
  choices: Choice[];
  onChange: (value: string) => void;
  disabled?: boolean;
}
export const ChoicePicker = memo(function ChoicePicker({
  label,
  value,
  choices,
  onChange,
  disabled = false,
}: ChoicePickerProps) {
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState("");
  const selected = choices.find((c) => c.value === value);
  const filtered = useMemo(
    () =>
      choices.filter((c) =>
        `${c.label} ${c.hint ?? ""}`.includes(search.trim()),
      ),
    [choices, search],
  );
  return (
    <View style={styles.field}>
      <Copy bold>{label}</Copy>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => {
          setSearch("");
          setVisible(true);
        }}
        style={({ pressed }) => [
          styles.control,
          { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
        ]}
      >
        <Copy style={styles.flex}>{selected?.label ?? "اختر"}</Copy>
        <Feather name="chevron-down" size={20} color={t.colors.brown} />
      </Pressable>
      <Modal
        visible={visible}
        animationType="fade"
        transparent
        onRequestClose={() => setVisible(false)}
      >
        <View style={styles.overlay}>
          <SafeAreaView edges={["top", "bottom"]} style={styles.sheet}>
            <KeyboardAvoidingView
              style={styles.flex}
              behavior={Platform.OS === "ios" ? "padding" : "height"}
            >
              <View style={styles.header}>
                <Copy bold size={22}>
                  {label}
                </Copy>
                <Button
                  label="إغلاق"
                  compact
                  tone="secondary"
                  onPress={() => setVisible(false)}
                />
              </View>
              <Field
                label="بحث في القائمة"
                value={search}
                onChangeText={setSearch}
              />
              <FlatList
                style={styles.list}
                data={filtered}
                keyExtractor={(item) => item.value}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={
                  <Empty
                    title="لا توجد نتائج"
                    message="جرّب اسمًا أو رقمًا آخر."
                  />
                }
                renderItem={({ item }) => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: item.value === value }}
                    onPress={() => {
                      onChange(item.value);
                      setVisible(false);
                    }}
                    style={({ pressed }) => [
                      styles.option,
                      item.value === value ? styles.selected : null,
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <View style={styles.flex}>
                      <Copy bold>{item.label}</Copy>
                      {item.hint ? (
                        <Copy color={t.colors.subtle}>{item.hint}</Copy>
                      ) : null}
                    </View>
                    {item.value === value ? (
                      <Feather
                        name="check"
                        size={20}
                        color={t.colors.primary}
                      />
                    ) : null}
                  </Pressable>
                )}
              />
            </KeyboardAvoidingView>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
});
const styles = StyleSheet.create({
  field: { gap: t.spacing.sm },
  control: {
    minHeight: 52,
    padding: t.spacing.md,
    borderWidth: 1,
    borderColor: t.colors.border,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.surface,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: t.spacing.sm,
  },
  flex: { flex: 1 },
  overlay: {
    flex: 1,
    padding: t.spacing.md,
    justifyContent: "center",
    backgroundColor: t.colors.overlay,
  },
  sheet: {
    height: "85%",
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    padding: t.spacing.md,
    backgroundColor: t.colors.background,
    borderRadius: t.radius.md,
  },
  header: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    gap: t.spacing.sm,
    marginBottom: t.spacing.md,
  },
  list: { flex: 1, marginTop: t.spacing.md },
  option: {
    minHeight: 64,
    padding: t.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: t.colors.border,
    flexDirection: "row-reverse",
    alignItems: "center",
    gap: t.spacing.sm,
  },
  selected: { backgroundColor: t.colors.primarySoft },
});
