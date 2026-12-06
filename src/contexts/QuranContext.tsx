import {
  createContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import {
  client,
  emptySnapshot,
  loadSnapshot,
  type Snapshot,
  type Session,
} from "@/services/quranService";
import { emitToast } from "@/shared/feedback";
interface QuranContextValue extends Snapshot {
  session: Session | null;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
  busy: boolean;
  run: (
    operation: () => Promise<unknown>,
    options?: { refresh?: boolean },
  ) => Promise<boolean>;
}
export const QuranContext = createContext<QuranContextValue | undefined>(
  undefined,
);
export function QuranProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [snapshot, setSnapshot] = useState<Snapshot>(emptySnapshot);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const currentId = useRef<string | null>(null);
  const alive = useRef(true);
  const refresh = useCallback(async () => {
    const id = currentId.current;
    if (!id) return;
    const gen = ++generation.current;
    try {
      const result = await loadSnapshot(id);
      if (
        alive.current &&
        gen === generation.current &&
        id === currentId.current
      ) {
        setSnapshot(result);
        setError("");
      }
    } catch (e) {
      if (alive.current && gen === generation.current)
        setError(e instanceof Error ? e.message : "تعذر تحميل البيانات");
    } finally {
      if (alive.current && gen === generation.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    alive.current = true;
    const supabase = client();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      currentId.current = next?.user.id ?? null;
      setSession(next);
    });
    void supabase.auth.getSession().then(({ data, error: err }) => {
      if (!alive.current) return;
      if (err) setError("تعذر استعادة الجلسة");
      currentId.current = data.session?.user.id ?? null;
      setSession(data.session);
      if (!data.session) setLoading(false);
    });
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
        void refresh();
      } else supabase.auth.stopAutoRefresh();
    });
    return () => {
      alive.current = false;
      subscription.unsubscribe();
      app.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, [refresh]);
  useEffect(() => {
    generation.current++;
    setSnapshot(emptySnapshot);
    if (!session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void refresh();
    const timer = setInterval(() => void refresh(), 30000);
    return () => clearInterval(timer);
  }, [session?.user.id, refresh]);
  const run = useCallback(
    async (
      operation: () => Promise<unknown>,
      options: { refresh?: boolean } = {},
    ) => {
      setBusy(true);
      setError("");
      try {
        await operation();
        if (options.refresh !== false) await refresh();
        emitToast("تم حفظ التغييرات بنجاح");
        return true;
      } catch (e) {
        const message = e instanceof Error ? e.message : "تعذرت العملية";
        setError(message);
        emitToast(message, "error");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );
  return (
    <QuranContext.Provider
      value={{ ...snapshot, session, loading, error, refresh, busy, run }}
    >
      {children}
    </QuranContext.Provider>
  );
}
