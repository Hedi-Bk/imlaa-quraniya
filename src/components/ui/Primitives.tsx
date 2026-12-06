import { memo, type ReactNode } from "react";
import {
  Text,
  View,
  Pressable,
  StyleSheet,
  TextInput,
  ActivityIndicator,
  type TextStyle,
  type StyleProp,
  type TextInputProps,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { theme as t } from "@/constants/theme";
interface CopyProps {
  children: ReactNode;
  style?: StyleProp<TextStyle>;
  bold?: boolean;
  size?: number;
  color?: string;
}
export const Copy = memo(function Copy({
  children,
  style,
  bold = false,
  size = 16,
  color = t.colors.text,
}: CopyProps) {
  return (
    <Text
      style={[
        styles.text,
        {
          fontSize: size,
          color,
          fontFamily: bold ? t.fonts.bold : t.fonts.regular,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
});
interface ButtonProps {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Feather.glyphMap;
  tone?: "primary" | "secondary" | "success" | "danger";
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
}
export const Button = memo(function Button({
  label,
  onPress,
  icon,
  tone = "primary",
  disabled = false,
  loading = false,
  compact = false,
}: ButtonProps) {
  const color = tone === "secondary" ? t.colors.brown : t.colors.surface;
  const bg =
    tone === "secondary"
      ? t.colors.muted
      : tone === "success"
        ? t.colors.success
        : tone === "danger"
          ? t.colors.danger
          : t.colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: bg,
          opacity: disabled || loading ? 0.5 : pressed ? 0.78 : 1,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
        compact ? styles.compact : null,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : icon ? (
        <Feather name={icon} size={19} color={color} />
      ) : null}
      <Copy bold color={color}>
        {label}
      </Copy>
    </Pressable>
  );
});
interface FieldProps extends TextInputProps {
  label: string;
  hint?: string;
}
export function Field({ label, hint, style, ...props }: FieldProps) {
  return (
    <View style={styles.field}>
      <Copy bold size={15}>
        {label}
      </Copy>
      <TextInput
        {...props}
        accessibilityLabel={label}
        placeholderTextColor={t.colors.subtle}
        style={[styles.input, style]}
      />
      {hint ? (
        <Copy size={13} color={t.colors.subtle}>
          {hint}
        </Copy>
      ) : null}
    </View>
  );
}
export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}
export function ErrorBox({ message }: { message: string }) {
  return message ? (
    <View accessibilityRole="alert" style={styles.error}>
      <Feather name="alert-circle" color={t.colors.danger} size={18} />
      <Copy color={t.colors.danger} style={styles.flex}>
        {message}
      </Copy>
    </View>
  ) : null;
}
interface EmptyProps {
  title: string;
  message: string;
  icon?: keyof typeof Feather.glyphMap;
}
export function Empty({ title, message, icon = "book-open" }: EmptyProps) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Feather name={icon} size={32} color={t.colors.primary} />
      </View>
      <Copy bold size={20} style={styles.center}>
        {title}
      </Copy>
      <Copy color={t.colors.subtle} style={styles.center}>
        {message}
      </Copy>
    </View>
  );
}
export function Section({ title, aside }: { title: string; aside?: string }) {
  return (
    <View style={styles.section}>
      <Copy bold size={20}>
        {title}
      </Copy>
      {aside ? (
        <Copy size={13} color={t.colors.subtle}>
          {aside}
        </Copy>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  text: {
    textAlign: "right",
    writingDirection: "rtl",
    lineHeight: 26,
    includeFontPadding: false,
  },
  button: {
    minHeight: 52,
    borderRadius: t.radius.sm,
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  compact: { minHeight: 48, paddingHorizontal: 14 },
  field: { gap: 8 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: t.colors.border,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.surface,
    fontFamily: t.fonts.regular,
    color: t.colors.text,
    fontSize: 17,
    paddingHorizontal: 16,
    paddingVertical: 12,
    textAlign: "right",
    includeFontPadding: false,
  },
  card: {
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
    borderRadius: t.radius.md,
    padding: 20,
    gap: 12,
  },
  error: {
    backgroundColor: t.colors.dangerSoft,
    borderRadius: 12,
    padding: 14,
    flexDirection: "row-reverse",
    gap: 10,
    alignItems: "center",
  },
  flex: { flex: 1 },
  empty: {
    alignItems: "center",
    paddingVertical: 36,
    gap: 12,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: t.colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  center: { textAlign: "center" },
  section: {
    flexDirection: "row-reverse",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
    marginBottom: 4,
  },
});
