import { Badge } from "@/components/ui/badge";
import { 
  Circle, 
  CheckCircle2, 
  Clock, 
  Loader2, 
  XCircle 
} from "lucide-react";
import { cn } from "@/lib/utils";

type ProcessingStatus = "draft" | "submitted" | "queued" | "processing" | "completed" | "failed";

interface StatusBadgeProps {
  status: ProcessingStatus;
  className?: string;
}

const statusConfig: Record<ProcessingStatus, {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
}> = {
  draft: {
    label: "Draft",
    icon: Circle,
    colorClass: "bg-status-draft/10 text-status-draft border-status-draft/20",
  },
  submitted: {
    label: "Submitted",
    icon: CheckCircle2,
    colorClass: "bg-status-submitted/10 text-status-submitted border-status-submitted/20",
  },
  queued: {
    label: "Queued",
    icon: Clock,
    colorClass: "bg-status-queued/10 text-status-queued border-status-queued/20",
  },
  processing: {
    label: "Processing",
    icon: Loader2,
    colorClass: "bg-status-processing/10 text-status-processing border-status-processing/20",
  },
  completed: {
    label: "Completed",
    icon: CheckCircle2,
    colorClass: "bg-status-submitted/10 text-status-submitted border-status-submitted/20",
  },
  failed: {
    label: "Failed",
    icon: XCircle,
    colorClass: "bg-status-failed/10 text-status-failed border-status-failed/20",
  },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status];
  const Icon = config.icon;
  
  return (
    <Badge 
      variant="outline" 
      className={cn(
        "gap-1.5 font-medium rounded-full px-3 py-1",
        config.colorClass,
        className
      )}
      data-testid={`badge-status-${status}`}
    >
      <Icon className={cn(
        "h-3.5 w-3.5",
        status === "processing" && "animate-spin"
      )} />
      {config.label}
    </Badge>
  );
}
