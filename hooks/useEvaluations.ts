import { useContext } from "react";
import { EvaluationContext } from "@/contexts/EvaluationContext";
export function useEvaluations() {
  const value = useContext(EvaluationContext);
  if (!value) throw new Error("EvaluationProvider is required");
  return value;
}
