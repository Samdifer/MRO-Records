import { createContext, useState, useContext, useCallback, ReactNode, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";

export type TourStep = {
  id: string;
  type: "modal" | "tooltip" | "navigation";
  page?: string; // Required page route for the step
  title: string;
  description: string;
  targetElement?: string; // CSS selector for highlighting
  position?: "top" | "bottom" | "left" | "right";
};

const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    type: "modal",
    title: "Welcome to Elevate MRO Training Center!",
    description: "This platform helps you manage your aviation maintenance work history and track your training progress. We'll use AI to process your resume and build your professional profile automatically. In just a few minutes, you'll have a comprehensive work history form ready for review.",
  },
  {
    id: "navigation",
    type: "tooltip",
    page: "/",
    title: "Top Navigation Bar",
    description: "This is your main navigation bar. Use it to access Record Tools (upload documents and manage work history), Dashboards (view your stats and team analytics), and Checklists (track your training progress).",
    targetElement: "[data-tour-id='navigation']",
    position: "bottom",
  },
  {
    id: "upload-navigate",
    type: "navigation",
    page: "/upload",
    title: "Upload Your Resume",
    description: "First, let's upload your resume. We'll navigate to the upload page now.",
  },
  {
    id: "upload-action",
    type: "tooltip",
    page: "/upload",
    title: "Upload Your Resume",
    description: "Drag and drop your resume here, or click 'Browse Files' to select it. We support PDF, Word (DOCX/DOC), RTF, and TXT formats. AI processing may take 2-5 minutes. You'll receive a notification when it's complete.",
    targetElement: "[data-tour-id='upload-section']",
    position: "bottom",
  },
  {
    id: "work-history-navigate",
    type: "navigation",
    page: "/forms",
    title: "Review Your Work History",
    description: "After your resume is processed, you'll review your work history here. Let's take a look.",
  },
  {
    id: "work-history-sections",
    type: "modal",
    page: "/forms",
    title: "Work History Form Sections",
    description: "Your work history form has three main sections: Personal Information (basic details like name and certifications), Employment History (your job timeline and responsibilities), and Aircraft Experience (detailed breakdown of airframe, powerplant, and avionics experience). The AI will populate these sections from your resume, but you should always review and add any missing details.",
  },
  {
    id: "dashboard-navigate",
    type: "navigation",
    page: "/dashboard",
    title: "View Your Dashboard",
    description: "Finally, let's see how your experience is visualized on the dashboard.",
  },
  {
    id: "complete",
    type: "modal",
    page: "/dashboard",
    title: "You're All Set!",
    description: "Remember: Upload resume → Review work history → Track progress on dashboard. Your work history auto-saves as you edit. Need help? Contact your administrator. Want to replay this tour? Find it in your user menu.",
  },
];

type ProductTourContextType = {
  isActive: boolean;
  currentStep: number;
  totalSteps: number;
  currentStepData: TourStep | null;
  startTour: () => void;
  nextStep: () => void;
  previousStep: () => void;
  skipTour: () => void;
  completeTour: () => void;
  goToStep: (stepIndex: number) => void;
};

const ProductTourContext = createContext<ProductTourContextType | null>(null);

export function ProductTourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [location, setLocation] = useLocation();
  const [isActive, setIsActive] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  
  // Session-level guard to prevent tour from reopening after skip/close
  const skipSessionRef = useRef(false);

  const updateOnboardingMutation = useMutation({
    mutationFn: async (data: { onboardingCompleted?: boolean; skipOnboardingTour?: boolean }) => {
      const res = await apiRequest("PATCH", "/api/user/onboarding", data);
      return await res.json();
    },
    onMutate: async (data) => {
      // Optimistically update cache to prevent race condition
      const previousUser = queryClient.getQueryData(["/api/user"]);
      queryClient.setQueryData(["/api/user"], (old: any) => {
        if (!old) return old;
        return { ...old, ...data };
      });
      return { previousUser };
    },
    onSuccess: (updatedUser) => {
      // Update the user in the query cache with server response
      queryClient.setQueryData(["/api/user"], updatedUser);
    },
    onError: (_error, _variables, context) => {
      // Rollback on error
      if (context?.previousUser) {
        queryClient.setQueryData(["/api/user"], context.previousUser);
      }
      // Keep tour closed for this session despite error, and notify user
      toast({
        title: "Connection Error",
        description: "Could not save your tour preference. The tour will remain closed for now, but may appear again next time you log in.",
        variant: "destructive",
      });
    },
  });

  const currentStepData = TOUR_STEPS[currentStep] || null;

  const startTour = useCallback(() => {
    setIsActive(true);
    setCurrentStep(0);
    // Navigate to home page if not already there
    if (location !== "/") {
      setLocation("/");
    }
  }, [location, setLocation]);

  const nextStep = useCallback(() => {
    if (currentStep < TOUR_STEPS.length - 1) {
      const nextStepIndex = currentStep + 1;
      const nextStepData = TOUR_STEPS[nextStepIndex];
      
      setCurrentStep(nextStepIndex);
      
      // Navigate if the next step requires a different page
      if (nextStepData.page && location !== nextStepData.page) {
        setLocation(nextStepData.page);
      }
    } else {
      // Tour is complete
      completeTour();
    }
  }, [currentStep, location, setLocation]);

  const previousStep = useCallback(() => {
    if (currentStep > 0) {
      const prevStepIndex = currentStep - 1;
      const prevStepData = TOUR_STEPS[prevStepIndex];
      
      setCurrentStep(prevStepIndex);
      
      // Navigate if the previous step requires a different page
      if (prevStepData.page && location !== prevStepData.page) {
        setLocation(prevStepData.page);
      }
    }
  }, [currentStep, location, setLocation]);

  const skipTour = useCallback(() => {
    setIsActive(false);
    setCurrentStep(0);
    
    // Set session guard to prevent tour from reopening even if persist fails
    skipSessionRef.current = true;
    
    // Always persist skip preference to prevent auto-relaunch
    updateOnboardingMutation.mutate({ skipOnboardingTour: true });
  }, [updateOnboardingMutation]);

  const completeTour = useCallback(() => {
    setIsActive(false);
    setCurrentStep(0);
    
    // Set session guard to prevent tour from reopening even if persist fails
    skipSessionRef.current = true;
    
    updateOnboardingMutation.mutate({ onboardingCompleted: true });
  }, [updateOnboardingMutation]);

  const goToStep = useCallback((stepIndex: number) => {
    if (stepIndex >= 0 && stepIndex < TOUR_STEPS.length) {
      const stepData = TOUR_STEPS[stepIndex];
      setCurrentStep(stepIndex);
      
      // Navigate if the step requires a different page
      if (stepData.page && location !== stepData.page) {
        setLocation(stepData.page);
      }
    }
  }, [location, setLocation]);

  // Auto-trigger tour for new users
  useEffect(() => {
    // Session guard: if user has skipped/completed tour this session, don't auto-start
    if (skipSessionRef.current) {
      return;
    }
    
    // Prevent race condition: don't auto-start if mutation is in flight
    if (updateOnboardingMutation.isPending) {
      return;
    }
    
    if (user && !user.onboardingCompleted && !user.skipOnboardingTour && !isActive) {
      // Small delay to let the app settle after login
      const timer = setTimeout(() => {
        startTour();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [user, isActive, startTour, updateOnboardingMutation.isPending]);

  // Listen for manual tour start from menu
  useEffect(() => {
    const handleStartTour = () => {
      startTour();
    };

    window.addEventListener('start-product-tour', handleStartTour);
    return () => window.removeEventListener('start-product-tour', handleStartTour);
  }, [startTour]);

  return (
    <ProductTourContext.Provider
      value={{
        isActive,
        currentStep,
        totalSteps: TOUR_STEPS.length,
        currentStepData,
        startTour,
        nextStep,
        previousStep,
        skipTour,
        completeTour,
        goToStep,
      }}
    >
      {children}
    </ProductTourContext.Provider>
  );
}

export function useProductTour() {
  const context = useContext(ProductTourContext);
  if (!context) {
    throw new Error("useProductTour must be used within a ProductTourProvider");
  }
  return context;
}
