import { useContext } from "react";
import { EvaluationContext } from "@/features/evaluations/context/EvaluationContext";
export function useEvaluations() {
  const value = useContext(EvaluationContext);
  if (!value) throw new Error("EvaluationProvider is required");
  return value;
}
