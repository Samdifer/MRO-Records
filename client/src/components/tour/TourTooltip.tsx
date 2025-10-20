import { useEffect, useState, useRef } from "react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { X } from "lucide-react";

type Position = "top" | "bottom" | "left" | "right";

type TourTooltipProps = {
  title: string;
  description: string;
  targetElement: string; // CSS selector
  position?: Position;
  currentStep: number;
  totalSteps: number;
  onNext: () => void;
  onSkip: () => void;
  onBack?: () => void;
  isActive: boolean;
};

export function TourTooltip({
  title,
  description,
  targetElement,
  position = "bottom",
  currentStep,
  totalSteps,
  onNext,
  onSkip,
  onBack,
  isActive,
}: TourTooltipProps) {
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({});
  const [arrowStyle, setArrowStyle] = useState<React.CSSProperties>({});
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isActive) return;

    const calculatePosition = () => {
      const target = document.querySelector(targetElement);
      if (!target || !tooltipRef.current) return;

      const targetRect = target.getBoundingClientRect();
      const tooltipRect = tooltipRef.current.getBoundingClientRect();
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;

      let top = 0;
      let left = 0;
      let arrowTop = "";
      let arrowLeft = "";
      let arrowRight = "";
      let arrowBottom = "";
      let arrowTransform = "";

      const offset = 16; // Gap between target and tooltip

      switch (position) {
        case "bottom":
          top = targetRect.bottom + scrollTop + offset;
          left = targetRect.left + scrollLeft + (targetRect.width / 2) - (tooltipRect.width / 2);
          arrowTop = "-8px";
          arrowLeft = "50%";
          arrowTransform = "translateX(-50%) rotate(45deg)";
          break;
        case "top":
          top = targetRect.top + scrollTop - tooltipRect.height - offset;
          left = targetRect.left + scrollLeft + (targetRect.width / 2) - (tooltipRect.width / 2);
          arrowBottom = "-8px";
          arrowLeft = "50%";
          arrowTransform = "translateX(-50%) rotate(45deg)";
          break;
        case "left":
          top = targetRect.top + scrollTop + (targetRect.height / 2) - (tooltipRect.height / 2);
          left = targetRect.left + scrollLeft - tooltipRect.width - offset;
          arrowRight = "-8px";
          arrowTop = "50%";
          arrowTransform = "translateY(-50%) rotate(45deg)";
          break;
        case "right":
          top = targetRect.top + scrollTop + (targetRect.height / 2) - (tooltipRect.height / 2);
          left = targetRect.right + scrollLeft + offset;
          arrowLeft = "-8px";
          arrowTop = "50%";
          arrowTransform = "translateY(-50%) rotate(45deg)";
          break;
      }

      // Keep tooltip within viewport
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;
      
      if (left < 10) left = 10;
      if (left + tooltipRect.width > viewportWidth - 10) {
        left = viewportWidth - tooltipRect.width - 10;
      }
      if (top < scrollTop + 10) top = scrollTop + 10;
      if (top + tooltipRect.height > scrollTop + viewportHeight - 10) {
        top = scrollTop + viewportHeight - tooltipRect.height - 10;
      }

      setTooltipStyle({
        position: "absolute",
        top: `${top}px`,
        left: `${left}px`,
        zIndex: 9999,
      });

      setArrowStyle({
        position: "absolute",
        top: arrowTop,
        left: arrowLeft,
        right: arrowRight,
        bottom: arrowBottom,
        transform: arrowTransform,
        width: "16px",
        height: "16px",
        backgroundColor: "hsl(var(--card))",
        border: "1px solid hsl(var(--border))",
        borderRight: "none",
        borderBottom: "none",
      });
    };

    calculatePosition();
    window.addEventListener("resize", calculatePosition);
    window.addEventListener("scroll", calculatePosition);

    return () => {
      window.removeEventListener("resize", calculatePosition);
      window.removeEventListener("scroll", calculatePosition);
    };
  }, [targetElement, position, isActive]);

  if (!isActive) return null;

  const progressPercentage = ((currentStep + 1) / totalSteps) * 100;

  return (
    <>
      <div
        ref={tooltipRef}
        style={tooltipStyle}
        data-testid="tour-tooltip"
      >
        <Card className="w-[380px] shadow-2xl">
          <div style={arrowStyle} />
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex-1">
                <CardTitle className="text-lg" data-testid="tour-tooltip-title">{title}</CardTitle>
                <div className="flex items-center justify-between text-xs text-muted-foreground mt-2">
                  <span data-testid="tour-tooltip-step">Step {currentStep + 1} of {totalSteps}</span>
                  <span>{Math.round(progressPercentage)}%</span>
                </div>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0"
                onClick={onSkip}
                data-testid="button-close-tooltip"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <Progress value={progressPercentage} className="h-1.5 mt-2" />
          </CardHeader>
          <CardContent className="pb-3">
            <CardDescription className="text-sm leading-relaxed" data-testid="tour-tooltip-description">
              {description}
            </CardDescription>
          </CardContent>
          <CardFooter className="flex justify-between gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={onSkip}
              data-testid="button-skip-tour-tooltip"
            >
              Skip Tour
            </Button>
            <div className="flex gap-2">
              {onBack && currentStep > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onBack}
                  data-testid="button-tooltip-back"
                >
                  Back
                </Button>
              )}
              <Button
                size="sm"
                onClick={onNext}
                data-testid="button-tooltip-next"
              >
                Next
              </Button>
            </div>
          </CardFooter>
        </Card>
      </div>
    </>
  );
}
