import { useProductTour } from "@/contexts/ProductTourContext";
import { TourModal } from "./TourModal";
import { TourTooltip } from "./TourTooltip";
import { TourHighlight } from "./TourHighlight";

export function ProductTour() {
  const {
    isActive,
    currentStep,
    totalSteps,
    currentStepData,
    nextStep,
    previousStep,
    skipTour,
  } = useProductTour();

  if (!isActive || !currentStepData) return null;

  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === totalSteps - 1;

  // Render modal steps
  if (currentStepData.type === "modal") {
    return (
      <TourModal
        open={isActive}
        title={currentStepData.title}
        description={currentStepData.description}
        currentStep={currentStep}
        totalSteps={totalSteps}
        onNext={nextStep}
        onSkip={skipTour}
        onBack={!isFirstStep ? previousStep : undefined}
        isFirstStep={isFirstStep}
        isLastStep={isLastStep}
      />
    );
  }

  // Render tooltip steps
  if (currentStepData.type === "tooltip" && currentStepData.targetElement) {
    return (
      <>
        <TourHighlight
          targetElement={currentStepData.targetElement}
          isActive={isActive}
        />
        <TourTooltip
          title={currentStepData.title}
          description={currentStepData.description}
          targetElement={currentStepData.targetElement}
          position={currentStepData.position}
          currentStep={currentStep}
          totalSteps={totalSteps}
          onNext={nextStep}
          onSkip={() => skipTour(false)}
          onBack={!isFirstStep ? previousStep : undefined}
          isActive={isActive}
        />
      </>
    );
  }

  // Navigation steps automatically advance when the page changes
  // The context handles navigation, so we just show nothing here
  if (currentStepData.type === "navigation") {
    // Auto-advance after a brief moment to let the page transition complete
    setTimeout(() => {
      nextStep();
    }, 300);
    return null;
  }

  return null;
}
