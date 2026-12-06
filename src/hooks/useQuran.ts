import { useContext } from "react";
import { QuranContext } from "@/contexts/QuranContext";
export function useQuran() {
  const value = useContext(QuranContext);
  if (!value) throw new Error("QuranProvider is required");
  return value;
}
