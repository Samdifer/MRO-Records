import { useEffect, useRef, useState } from "react";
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
  const [showNavigationOverlay, setShowNavigationOverlay] = useState(false);

  // Handle navigation step auto-advance
  // MUST be before any conditional returns (Rules of Hooks)
  useEffect(() => {
    // Only process navigation steps
    if (!isActive || !currentStepData || currentStepData.type !== "navigation") {
      setShowNavigationOverlay(false);
      return;
    }

    // Check if we're on the correct page
    const targetPage = currentStepData.page;
    if (targetPage && location !== targetPage) {
      setShowNavigationOverlay(false);
      return;
    }

    // Use timer presence as guard - if timer already scheduled, don't schedule another
    if (navigationTimerRef.current) {
      return;
    }

    // Show overlay to block clicks during settle period
    setShowNavigationOverlay(true);

    // Auto-advance after a brief moment to let the page transition complete
    // Increased from 300ms to 500ms to ensure page fully settles
    navigationTimerRef.current = setTimeout(() => {
      setShowNavigationOverlay(false);
      nextStep();
      navigationTimerRef.current = null;
    }, 500);

    // Cleanup function - clears timer if dependencies change
    return () => {
      if (navigationTimerRef.current) {
        clearTimeout(navigationTimerRef.current);
        navigationTimerRef.current = null;
        setShowNavigationOverlay(false);
      }
    };
  }, [isActive, currentStep, currentStepData, location, nextStep]);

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
          onSkip={skipTour}
          onBack={!isFirstStep ? previousStep : undefined}
          isActive={isActive}
        />
      </>
    );
  }

  // Navigation steps show a brief overlay to prevent accidental clicks
  // Only show when overlay state is active
  if (showNavigationOverlay) {
    return (
      <div 
        className="fixed inset-0 z-[9999] flex items-center justify-center bg-background/10 backdrop-blur-[1px]"
        data-testid="tour-navigation-overlay"
      >
        <div className="bg-background/95 border shadow-lg rounded-lg px-6 py-4">
          <p className="text-sm font-medium text-foreground">
            {currentStepData.title}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Continuing tour...
          </p>
        </div>
      </div>
    );
  }

  return null;
}
