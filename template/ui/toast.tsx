import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { Animated, StyleSheet, Text } from "react-native";
import { theme as t } from "@/constants/theme";

type ToastKind = "success" | "error";
type ToastPayload = { message: string; kind: ToastKind };
type ToastListener = (payload: ToastPayload) => void;
const listeners = new Set<ToastListener>();

export function emitToast(message: string, kind: ToastKind = "success") {
  listeners.forEach((listener) => listener({ message, kind }));
}

interface ToastContextValue {
  showToast: (message: string, kind?: ToastKind) => void;
}
const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const showToast = useCallback((message: string, kind: ToastKind = "success") => {
    setToast({ message, kind });
    opacity.stopAnimation();
    Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.delay(2200),
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start(() => setToast(null));
  }, [opacity]);

  useEffect(() => {
    const listener: ToastListener = (payload) =>
      showToast(payload.message, payload.kind);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.toast,
            { opacity, backgroundColor: toast.kind === "error" ? t.colors.danger : t.colors.success },
          ]}
        >
          <Text style={styles.text}>{toast.message}</Text>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used within ToastProvider");
  return value;
}

const styles = StyleSheet.create({
  toast: {
    position: "absolute",
    left: 18,
    right: 18,
    bottom: 92,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  text: {
    color: "#fff",
    fontSize: 16,
    textAlign: "center",
    fontFamily: t.fonts.bold,
  },
});
