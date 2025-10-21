import { Dialog, DialogContent } from "@/components/ui/dialog";
import { CheckCircle2 } from "lucide-react";

interface ProcessingModalProps {
  isOpen: boolean;
  progress: number;
  status: "processing" | "completed" | "failed";
  errorMessage?: string;
  onClose?: () => void;
}

function getProcessingStep(progress: number): { title: string; description: string } {
  if (progress < 10) {
    return {
      title: "Initializing...",
      description: "Preparing to process your document",
    };
  } else if (progress < 30) {
    return {
      title: "Downloading Document",
      description: "Retrieving your file from secure storage",
    };
  } else if (progress < 50) {
    return {
      title: "Extracting Text",
      description: "Reading content from your resume",
    };
  } else if (progress < 70) {
    return {
      title: "AI Analysis",
      description: "OpenAI GPT-4 is analyzing your experience",
    };
  } else if (progress < 85) {
    return {
      title: "Validating Data",
      description: "Checking extracted information for accuracy",
    };
  } else if (progress < 100) {
    return {
      title: "Creating Form",
      description: "Building your work history form",
    };
  } else {
    return {
      title: "Complete!",
      description: "Your work history form is ready",
    };
  }
}

export function ProcessingModal({ isOpen, progress, status, errorMessage, onClose }: ProcessingModalProps) {
  const step = getProcessingStep(progress);
  const circumference = 2 * Math.PI * 54; // radius = 54
  const offset = circumference - (progress / 100) * circumference;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose?.()}>
      <DialogContent 
        className="sm:max-w-2xl"
        data-testid="dialog-processing-modal"
      >
        <div className="flex flex-col items-center gap-8 py-8">
          {status === "failed" ? (
            <>
              <div className="text-center">
                <h2 className="text-2xl font-semibold text-destructive mb-2" data-testid="text-error-title">
                  Processing Failed
                </h2>
                <p className="text-muted-foreground" data-testid="text-error-message">
                  {errorMessage || "An error occurred while processing your document"}
                </p>
              </div>
            </>
          ) : (
            <>
              {/* Header */}
              <div className="text-center">
                <h2 className="text-2xl font-semibold mb-2" data-testid="text-modal-title">
                  Processing Your Resume
                </h2>
                <p className="text-sm text-muted-foreground" data-testid="text-duration-message">
                  This will take approximately 2 minutes
                </p>
              </div>

              {/* Progress Circle and Content */}
              <div className="flex items-center gap-12">
                {/* Left Side - Progress Circle */}
                <div className="relative flex items-center justify-center" data-testid="container-progress-circle">
                  <svg 
                    className="transform -rotate-90"
                    width="180" 
                    height="180"
                  >
                    {/* Background circle */}
                    <circle
                      cx="90"
                      cy="90"
                      r="54"
                      stroke="currentColor"
                      strokeWidth="2"
                      fill="none"
                      className="text-muted"
                      opacity="0.2"
                    />
                    {/* Progress circle */}
                    <circle
                      cx="90"
                      cy="90"
                      r="54"
                      stroke="currentColor"
                      strokeWidth="2"
                      fill="none"
                      className="text-primary transition-all duration-500 ease-out"
                      strokeDasharray={circumference}
                      strokeDashoffset={offset}
                      strokeLinecap="round"
                    />
                    {/* Continuous loading animation circle - only show when processing */}
                    {status === "processing" && (
                      <circle
                        cx="90"
                        cy="90"
                        r="54"
                        stroke="currentColor"
                        strokeWidth="3"
                        fill="none"
                        className="text-primary"
                        strokeDasharray={`${circumference * 0.25} ${circumference * 0.75}`}
                        strokeLinecap="round"
                        opacity="0.6"
                        style={{
                          animation: 'spin-loading 2s linear infinite',
                        }}
                      />
                    )}
                  </svg>
                  <style>{`
                    @keyframes spin-loading {
                      0% {
                        stroke-dashoffset: 0;
                      }
                      100% {
                        stroke-dashoffset: -${circumference};
                      }
                    }
                  `}</style>
                  {/* Center content */}
                  <div className="absolute inset-0 flex items-center justify-center">
                    {status === "completed" ? (
                      <CheckCircle2 className="h-16 w-16 text-primary" data-testid="icon-success" />
                    ) : (
                      <div className="text-center">
                        <div className="text-3xl font-bold text-primary" data-testid="text-progress-percent">
                          {progress}%
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Side - Step Description */}
                <div className="flex-1 space-y-4">
                  <div>
                    <h3 className="text-xl font-semibold mb-1" data-testid="text-step-title">
                      {step.title}
                    </h3>
                    <p className="text-muted-foreground" data-testid="text-step-description">
                      {step.description}
                    </p>
                  </div>

                  {/* Processing Steps List */}
                  <div className="space-y-2 text-sm">
                    <ProcessingStepItem 
                      label="Download Document" 
                      completed={progress >= 30} 
                      active={progress >= 10 && progress < 30}
                    />
                    <ProcessingStepItem 
                      label="Extract Text" 
                      completed={progress >= 50} 
                      active={progress >= 30 && progress < 50}
                    />
                    <ProcessingStepItem 
                      label="AI Analysis (GPT-4)" 
                      completed={progress >= 70} 
                      active={progress >= 50 && progress < 70}
                    />
                    <ProcessingStepItem 
                      label="Validate Data" 
                      completed={progress >= 85} 
                      active={progress >= 70 && progress < 85}
                    />
                    <ProcessingStepItem 
                      label="Create Form" 
                      completed={progress >= 100} 
                      active={progress >= 85 && progress < 100}
                    />
                  </div>
                </div>
              </div>

              {status === "completed" && (
                <div className="text-center text-sm text-muted-foreground animate-in fade-in duration-500" data-testid="text-success-message">
                  Redirecting to your work history form...
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface ProcessingStepItemProps {
  label: string;
  completed: boolean;
  active: boolean;
}

function ProcessingStepItem({ label, completed, active }: ProcessingStepItemProps) {
  return (
    <div 
      className="flex items-center gap-2"
      data-testid={`step-${label.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <div className={`h-2 w-2 rounded-full transition-colors ${
        completed ? 'bg-primary' : active ? 'bg-primary/50 animate-pulse' : 'bg-muted'
      }`} />
      <span className={
        completed ? 'text-foreground' : active ? 'text-foreground/80' : 'text-muted-foreground'
      }>
        {label}
      </span>
      {completed && <CheckCircle2 className="h-4 w-4 text-primary ml-auto" />}
    </div>
  );
}
