import { useProgress } from "@/lib/progress";
import { FloatingLoader } from "@/components/ui/floating-loader";
export function TopProgress() {
  const { task } = useProgress();
  return task ? <FloatingLoader label={task.label} progress={task} /> : null;
}
