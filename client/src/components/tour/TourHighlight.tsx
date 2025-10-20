import { useEffect, useState } from "react";

type TourHighlightProps = {
  targetElement: string; // CSS selector
  isActive: boolean;
};

export function TourHighlight({ targetElement, isActive }: TourHighlightProps) {
  const [highlightStyle, setHighlightStyle] = useState<React.CSSProperties>({});

  useEffect(() => {
    if (!isActive) return;

    const calculateHighlight = () => {
      const target = document.querySelector(targetElement);
      if (!target) return;

      const rect = target.getBoundingClientRect();
      const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
      const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;

      setHighlightStyle({
        position: "absolute",
        top: `${rect.top + scrollTop - 4}px`,
        left: `${rect.left + scrollLeft - 4}px`,
        width: `${rect.width + 8}px`,
        height: `${rect.height + 8}px`,
        zIndex: 9998,
        pointerEvents: "none",
        border: "3px solid hsl(var(--primary))",
        borderRadius: "8px",
        boxShadow: "0 0 0 4px hsla(var(--primary), 0.1)",
        animation: "tour-pulse 2s ease-in-out infinite",
      });
    };

    calculateHighlight();
    window.addEventListener("resize", calculateHighlight);
    window.addEventListener("scroll", calculateHighlight);

    // Add keyframe animation
    const style = document.createElement("style");
    style.textContent = `
      @keyframes tour-pulse {
        0%, 100% {
          box-shadow: 0 0 0 4px hsla(var(--primary), 0.1);
        }
        50% {
          box-shadow: 0 0 0 8px hsla(var(--primary), 0.2);
        }
      }
    `;
    document.head.appendChild(style);

    return () => {
      window.removeEventListener("resize", calculateHighlight);
      window.removeEventListener("scroll", calculateHighlight);
      document.head.removeChild(style);
    };
  }, [targetElement, isActive]);

  if (!isActive) return null;

  return (
    <>
      {/* Dark overlay for the rest of the page */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: "rgba(0, 0, 0, 0.5)",
          zIndex: 9997,
          pointerEvents: "none",
        }}
        data-testid="tour-overlay"
      />
      {/* Highlight box */}
      <div style={highlightStyle} data-testid="tour-highlight" />
    </>
  );
}
