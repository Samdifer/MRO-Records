import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { Progress } from "@/components/ui/progress";

type TourModalProps = {
  open: boolean;
  title: string;
  description: string;
  currentStep: number;
  totalSteps: number;
  onNext: () => void;
  onSkip: (dontShowAgain: boolean) => void;
  onBack?: () => void;
  showSkipOption?: boolean;
  isFirstStep?: boolean;
  isLastStep?: boolean;
  onComplete?: () => void;
};

export function TourModal({
  open,
  title,
  description,
  currentStep,
  totalSteps,
  onNext,
  onSkip,
  onBack,
  showSkipOption = true,
  isFirstStep = false,
  isLastStep = false,
  onComplete,
}: TourModalProps) {
  const [dontShowAgain, setDontShowAgain] = useState(false);

  const handleSkip = () => {
    // On the last step, any dismissal should mark as completed
    if (isLastStep && onComplete) {
      onComplete();
    } else {
      onSkip(dontShowAgain);
    }
  };

  const progressPercentage = ((currentStep + 1) / totalSteps) * 100;

  return (
    <Dialog open={open} onOpenChange={(open) => !open && handleSkip()}>
      <DialogContent className="sm:max-w-[500px]" data-testid="tour-modal">
        <DialogHeader>
          <DialogTitle className="text-2xl" data-testid="tour-modal-title">{title}</DialogTitle>
          <div className="pt-2">
            <div className="flex items-center justify-between text-sm text-muted-foreground mb-2">
              <span data-testid="tour-step-indicator">Step {currentStep + 1} of {totalSteps}</span>
              <span>{Math.round(progressPercentage)}%</span>
            </div>
            <Progress value={progressPercentage} className="h-2" />
          </div>
        </DialogHeader>
        
        <DialogDescription className="text-base leading-relaxed py-4" data-testid="tour-modal-description">
          {description}
        </DialogDescription>

        {showSkipOption && isFirstStep && (
          <div className="flex items-center space-x-2 py-2">
            <Checkbox
              id="dont-show-again"
              checked={dontShowAgain}
              onCheckedChange={(checked) => setDontShowAgain(checked === true)}
              data-testid="checkbox-dont-show-again"
            />
            <Label
              htmlFor="dont-show-again"
              className="text-sm text-muted-foreground cursor-pointer"
            >
              Don't show this tour again
            </Label>
          </div>
        )}

        <DialogFooter className="flex flex-row justify-between sm:justify-between gap-2">
          <div className="flex gap-2">
            {showSkipOption && !isLastStep && (
              <Button
                variant="ghost"
                onClick={handleSkip}
                data-testid="button-skip-tour"
              >
                Skip Tour
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            {!isFirstStep && onBack && (
              <Button
                variant="outline"
                onClick={onBack}
                data-testid="button-tour-back"
              >
                Back
              </Button>
            )}
            <Button
              onClick={onNext}
              data-testid="button-tour-next"
            >
              {isLastStep ? "Get Started" : "Next"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
