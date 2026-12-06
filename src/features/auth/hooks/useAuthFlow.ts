import { useState, useEffect } from "react";
import {
  setupAvailable,
  signIn,
  register,
  verify,
  configure,
} from "@/services/quranService";
import { useQuran } from "@/hooks/useQuran";
export function useAuthFlow() {
  const q = useQuran();
  const [mode, setMode] = useState<"guardian" | "imam" | "setup">("guardian");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [otp, setOtp] = useState("");
  const [verification, setVerification] = useState(false);
  const [available, setAvailable] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    void setupAvailable()
      .then((v) => {
        if (active) {
          setAvailable(v);
          if (v && q.session && !q.membership) setMode("setup");
        }
      })
      .catch((e) => {
        if (active) {
          setError(
            e instanceof Error
              ? e.message
              : "تعذر التحقق من حالة إعداد المؤسسة",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [q.session, q.membership]);
  async function submit() {
    setPending(true);
    setError("");
    try {
      if (mode === "setup") {
        if (!name.trim()) throw new Error("أدخل اسم الإمام الرئيسي");
        if (q.session) {
          await configure(name);
          await q.refresh();
          setMessage("تم إعداد المؤسسة وربط حساب الإمام.");
        } else if (verification) {
          await verify(identifier, otp);
          await configure(name);
          await q.refresh();
          setMessage("تم إنشاء حساب الإمام وتهيئة المؤسسة.");
        } else {
          const session = await register(identifier, password);
          if (session) {
            await configure(name);
            await q.refresh();
            setMessage("تم إعداد المؤسسة.");
          } else {
            setVerification(true);
            setMessage("أُرسل رمز تأكيد إلى بريدك الإلكتروني.");
          }
        }
      } else {
        await signIn(identifier, password, mode === "imam");
        await q.refresh();
        setMessage("تم تسجيل الدخول.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "تعذر الدخول");
    } finally {
      setPending(false);
    }
  }
  return {
    mode,
    setMode,
    identifier,
    setIdentifier,
    password,
    setPassword,
    name,
    setName,
    otp,
    setOtp,
    verification,
    available,
    pending,
    error,
    message,
    submit,
  };
}
