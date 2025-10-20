import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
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
    completeTour,
  } = useProductTour();

  const [location] = useLocation();
  const navigationTimerRef = useRef<NodeJS.Timeout | null>(null);
  const processedStepRef = useRef<number | null>(null);

  // Handle navigation step auto-advance
  // MUST be before any conditional returns (Rules of Hooks)
  useEffect(() => {
    // Only process navigation steps
    if (!isActive || !currentStepData || currentStepData.type !== "navigation") {
      return;
    }

    // Prevent processing the same step multiple times
    if (processedStepRef.current === currentStep) {
      return;
    }

    // Check if we're on the correct page
    const targetPage = currentStepData.page;
    if (targetPage && location !== targetPage) {
      return;
    }

    // Mark this step as processed
    processedStepRef.current = currentStep;

    // Clear any existing timer
    if (navigationTimerRef.current) {
      clearTimeout(navigationTimerRef.current);
    }

    // Auto-advance after a brief moment to let the page transition complete
    navigationTimerRef.current = setTimeout(() => {
      nextStep();
    }, 300);

    // Cleanup function
    return () => {
      if (navigationTimerRef.current) {
        clearTimeout(navigationTimerRef.current);
        navigationTimerRef.current = null;
      }
    };
  }, [isActive, currentStep, currentStepData, location, nextStep]);

  // Reset processed step when step changes
  // MUST be before any conditional returns (Rules of Hooks)
  useEffect(() => {
    if (!currentStepData || currentStepData.type !== "navigation") {
      processedStepRef.current = null;
    }
  }, [currentStep, currentStepData]);

  // NOW we can do conditional returns after all hooks are called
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
        onComplete={completeTour}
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

  // Navigation steps automatically advance via useEffect above
  // We just show nothing while waiting for the navigation to complete
  if (currentStepData.type === "navigation") {
    return null;
  }

  return null;
}
