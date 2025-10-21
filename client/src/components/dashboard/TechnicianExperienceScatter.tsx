import { useState, useEffect, useRef, useMemo, type WheelEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, ReferenceArea, LabelList } from "recharts";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Loader2, X, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface TechnicianScatterData {
  userId: string;
  name: string;
  employeeNumber: string | null;
  baseOfOperations: string | null;
  totalYears: number;
  entryCount: number;
}

interface TechnicianDetail {
  name: string;
  employeeNumber: string | null;
  baseOfOperations: string | null;
  workExperience: {
    companyName: string;
    positionTitle: string | null;
    duration: string;
    equipment: string[];
  }[];
}

interface TechnicianExperienceScatterProps {
  baseOfOperations: "ALL" | "SLC" | "BJC";
  billableFilter: "ALL" | "BILLABLE" | "NON_BILLABLE";
}

export function TechnicianExperienceScatter({ baseOfOperations, billableFilter }: TechnicianExperienceScatterProps) {
  const [selectedTechnician, setSelectedTechnician] = useState<string | null>(null);
  const [xDomain, setXDomain] = useState<[number | string, number | string]>(["auto", "auto"]);
  const [yDomain, setYDomain] = useState<[number | string, number | string]>(["auto", "auto"]);
  const [zoomArea, setZoomArea] = useState<{ x1: number; y1: number; x2?: number; y2?: number; startTime: number; isShiftKey: boolean; initialXDomain?: [number, number]; initialYDomain?: [number, number] } | null>(null);
  const [labelPositions, setLabelPositions] = useState<Map<string, { x: number; y: number; visible: boolean }>>(new Map());
  const [isShiftPressed, setIsShiftPressed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const { data, isLoading } = useQuery<TechnicianScatterData[]>({
    queryKey: ["/api/team-dashboard/technician-scatter", baseOfOperations, billableFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (baseOfOperations !== "ALL") {
        params.set("baseOfOperations", baseOfOperations);
      }
      if (billableFilter === "BILLABLE") {
        params.set("billable", "true");
      } else if (billableFilter === "NON_BILLABLE") {
        params.set("billable", "false");
      }
      const res = await fetch(`/api/team-dashboard/technician-scatter?${params}`);
      if (!res.ok) throw new Error("Failed to fetch technician scatter data");
      return res.json();
    },
    refetchOnMount: 'always',
    staleTime: 0,
  });

  const { data: technicianDetail, isLoading: detailLoading } = useQuery<TechnicianDetail | null>({
    queryKey: ["/api/team-dashboard/technician-detail", selectedTechnician],
    queryFn: async () => {
      if (!selectedTechnician) return null;
      const res = await fetch(`/api/team-dashboard/technician-detail/${selectedTechnician}`);
      if (!res.ok) throw new Error("Failed to fetch technician detail");
      return res.json();
    },
    enabled: !!selectedTechnician,
    refetchOnMount: 'always',
    staleTime: 0,
  });

  // Calculate domain bounds from data
  const dataBounds = useMemo(() => {
    if (!data || data.length === 0) return null;
    const xValues = data.map(d => d.totalYears);
    const yValues = data.map(d => d.entryCount);
    return {
      xMin: Math.min(...xValues),
      xMax: Math.max(...xValues),
      yMin: Math.min(...yValues),
      yMax: Math.max(...yValues),
    };
  }, [data]);

  // Domain-aware label collision detection - hide labels that are too close
  useEffect(() => {
    if (!data || data.length === 0) {
      setLabelPositions(new Map());
      return;
    }

    // Calculate current visible domain range
    const currentXMin = xDomain[0] === "auto" ? (dataBounds?.xMin || 0) : Number(xDomain[0]);
    const currentXMax = xDomain[1] === "auto" ? (dataBounds?.xMax || 0) : Number(xDomain[1]);
    const currentYMin = yDomain[0] === "auto" ? (dataBounds?.yMin || 0) : Number(yDomain[0]);
    const currentYMax = yDomain[1] === "auto" ? (dataBounds?.yMax || 0) : Number(yDomain[1]);
    
    const xRange = currentXMax - currentXMin;
    const yRange = currentYMax - currentYMin;
    
    // Dynamic threshold based on current zoom level
    // At default zoom, use ~5% of range; as you zoom in, threshold stays proportional
    const xThreshold = xRange * 0.08; // 8% of visible X range
    const yThreshold = yRange * 0.15; // 15% of visible Y range (labels are taller than wide)

    // Sort by entryCount descending to prioritize showing labels for high-value points
    const sortedData = [...data].sort((a, b) => b.entryCount - a.entryCount);
    const visibleLabels = new Map<string, { x: number; y: number; visible: boolean }>();

    sortedData.forEach((point) => {
      let shouldShow = true;
      
      // Check if this label would overlap with any already-visible label
      for (const existing of Array.from(visibleLabels.values())) {
        if (existing.visible) {
          const dx = Math.abs(point.totalYears - existing.x);
          const dy = Math.abs(point.entryCount - existing.y);
          if (dx < xThreshold && dy < yThreshold) {
            shouldShow = false;
            break;
          }
        }
      }
      
      visibleLabels.set(point.name, {
        x: point.totalYears,
        y: point.entryCount,
        visible: shouldShow
      });
    });

    setLabelPositions(visibleLabels);
  }, [data, xDomain, yDomain, dataBounds]); // Re-calculate when zoom changes

  // Track shift key state for box zoom vs pan
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setIsShiftPressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setIsShiftPressed(false);
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Reset zoom when filter changes
  useEffect(() => {
    handleResetZoom();
  }, [baseOfOperations, billableFilter]);

  const handleResetZoom = () => {
    setXDomain(["auto", "auto"]);
    setYDomain(["auto", "auto"]);
    setZoomArea(null);
  };

  const handleMouseDown = (e: any) => {
    if (e && e.xValue !== undefined && e.yValue !== undefined) {
      if (!dataBounds) return;
      
      // Store initial domain for pan calculations
      const initialXMin = xDomain[0] === "auto" ? dataBounds.xMin : Number(xDomain[0]);
      const initialXMax = xDomain[1] === "auto" ? dataBounds.xMax : Number(xDomain[1]);
      const initialYMin = yDomain[0] === "auto" ? dataBounds.yMin : Number(yDomain[0]);
      const initialYMax = yDomain[1] === "auto" ? dataBounds.yMax : Number(yDomain[1]);
      
      setZoomArea({ 
        x1: e.xValue, 
        y1: e.yValue, 
        startTime: Date.now(), 
        isShiftKey: isShiftPressed,
        initialXDomain: [initialXMin, initialXMax],
        initialYDomain: [initialYMin, initialYMax]
      });
      setIsDragging(true);
    }
  };

  const handleMouseMove = (e: any) => {
    if (zoomArea && e && e.xValue !== undefined && e.yValue !== undefined) {
      const newZoomArea = { ...zoomArea, x2: e.xValue, y2: e.yValue };
      setZoomArea(newZoomArea);
      
      // For pan mode (no shift), update viewport in real-time
      if (!zoomArea.isShiftKey && zoomArea.initialXDomain && zoomArea.initialYDomain) {
        const deltaX = zoomArea.x1 - e.xValue;
        const deltaY = zoomArea.y1 - e.yValue;
        
        const [initialXMin, initialXMax] = zoomArea.initialXDomain;
        const [initialYMin, initialYMax] = zoomArea.initialYDomain;
        
        setXDomain([initialXMin + deltaX, initialXMax + deltaX]);
        setYDomain([initialYMin + deltaY, initialYMax + deltaY]);
      }
    }
  };

  const handleMouseUp = (e: any) => {
    if (zoomArea && dataBounds) {
      const timeDiff = Date.now() - zoomArea.startTime;
      const isDrag = zoomArea.x2 !== undefined && zoomArea.y2 !== undefined;
      const hasMovement = isDrag && (
        Math.abs((zoomArea.x2 || zoomArea.x1) - zoomArea.x1) > 0.5 ||
        Math.abs((zoomArea.y2 || zoomArea.y1) - zoomArea.y1) > 0.5
      );
      
      if (isDrag && hasMovement && timeDiff > 100) {
        if (zoomArea.isShiftKey) {
          // Shift + drag: Box zoom
          const { x1, x2, y1, y2 } = zoomArea;
          const newXMin = Math.min(x1, x2 || x1);
          const newXMax = Math.max(x1, x2 || x1);
          const newYMin = Math.min(y1, y2 || y1);
          const newYMax = Math.max(y1, y2 || y1);
          
          // Ensure minimum range to prevent domain collapse
          if (newXMax - newXMin > 0.1 && newYMax - newYMin > 0.1) {
            setXDomain([newXMin, newXMax]);
            setYDomain([newYMin, newYMax]);
          }
        }
        // Pan is already applied during mousemove for real-time feedback
      } else if (!hasMovement && timeDiff < 200) {
        // This was a click, not a drag - check if clicking on a data point
        if (e && e.activePayload && e.activePayload[0] && e.activePayload[0].payload) {
          const clickedData = e.activePayload[0].payload as TechnicianScatterData;
          setSelectedTechnician(clickedData.userId);
        }
      }
    }
    setZoomArea(null);
    setIsDragging(false);
  };

  const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!dataBounds) return;

    const zoomFactor = e.deltaY > 0 ? 1.05 : 0.95;
    
    // Get current domain or use data bounds
    const currentXMin = xDomain[0] === "auto" ? dataBounds.xMin : Number(xDomain[0]);
    const currentXMax = xDomain[1] === "auto" ? dataBounds.xMax : Number(xDomain[1]);
    const currentYMin = yDomain[0] === "auto" ? dataBounds.yMin : Number(yDomain[0]);
    const currentYMax = yDomain[1] === "auto" ? dataBounds.yMax : Number(yDomain[1]);

    const xCenter = (currentXMin + currentXMax) / 2;
    const yCenter = (currentYMin + currentYMax) / 2;
    let xRange = (currentXMax - currentXMin) * zoomFactor;
    let yRange = (currentYMax - currentYMin) * zoomFactor;

    // Enforce minimum range to prevent domain collapse
    const minXRange = (dataBounds.xMax - dataBounds.xMin) * 0.05; // 5% of data range
    const minYRange = (dataBounds.yMax - dataBounds.yMin) * 0.05;
    xRange = Math.max(xRange, minXRange);
    yRange = Math.max(yRange, minYRange);

    // Enforce maximum range to prevent excessive zoom out
    const maxXRange = (dataBounds.xMax - dataBounds.xMin) * 3;
    const maxYRange = (dataBounds.yMax - dataBounds.yMin) * 3;
    xRange = Math.min(xRange, maxXRange);
    yRange = Math.min(yRange, maxYRange);

    setXDomain([xCenter - xRange / 2, xCenter + xRange / 2]);
    setYDomain([yCenter - yRange / 2, yCenter + yRange / 2]);
  };

  const handleZoomIn = () => {
    if (!dataBounds) return;
    const zoomFactor = 0.9;
    
    const currentXMin = xDomain[0] === "auto" ? dataBounds.xMin : Number(xDomain[0]);
    const currentXMax = xDomain[1] === "auto" ? dataBounds.xMax : Number(xDomain[1]);
    const currentYMin = yDomain[0] === "auto" ? dataBounds.yMin : Number(yDomain[0]);
    const currentYMax = yDomain[1] === "auto" ? dataBounds.yMax : Number(yDomain[1]);

    const xCenter = (currentXMin + currentXMax) / 2;
    const yCenter = (currentYMin + currentYMax) / 2;
    let xRange = (currentXMax - currentXMin) * zoomFactor;
    let yRange = (currentYMax - currentYMin) * zoomFactor;

    // Enforce minimum range
    const minXRange = (dataBounds.xMax - dataBounds.xMin) * 0.05;
    const minYRange = (dataBounds.yMax - dataBounds.yMin) * 0.05;
    xRange = Math.max(xRange, minXRange);
    yRange = Math.max(yRange, minYRange);

    setXDomain([xCenter - xRange / 2, xCenter + xRange / 2]);
    setYDomain([yCenter - yRange / 2, yCenter + yRange / 2]);
  };

  const handleZoomOut = () => {
    if (!dataBounds) return;
    const zoomFactor = 1.125;
    
    const currentXMin = xDomain[0] === "auto" ? dataBounds.xMin : Number(xDomain[0]);
    const currentXMax = xDomain[1] === "auto" ? dataBounds.xMax : Number(xDomain[1]);
    const currentYMin = yDomain[0] === "auto" ? dataBounds.yMin : Number(yDomain[0]);
    const currentYMax = yDomain[1] === "auto" ? dataBounds.yMax : Number(yDomain[1]);

    const xCenter = (currentXMin + currentXMax) / 2;
    const yCenter = (currentYMin + currentYMax) / 2;
    let xRange = (currentXMax - currentXMin) * zoomFactor;
    let yRange = (currentYMax - currentYMin) * zoomFactor;

    // Enforce maximum range
    const maxXRange = (dataBounds.xMax - dataBounds.xMin) * 3;
    const maxYRange = (dataBounds.yMax - dataBounds.yMin) * 3;
    xRange = Math.min(xRange, maxXRange);
    yRange = Math.min(yRange, maxYRange);

    setXDomain([xCenter - xRange / 2, xCenter + xRange / 2]);
    setYDomain([yCenter - yRange / 2, yCenter + yRange / 2]);
  };

  if (isLoading) {
    return (
      <Card data-testid="card-technician-scatter">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Technician Experience Analysis
          </CardTitle>
          <CardDescription>
            Individual technician experience vs. employment history
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const getColorByBase = (base: string | null) => {
    if (base === "BJC") return "#3b82f6"; // Blue
    if (base === "SLC") return "#ef4444"; // Red
    return "#9ca3af"; // Grey for unassigned
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload as TechnicianScatterData;
      return (
        <div className="bg-popover border rounded-lg p-3 shadow-lg">
          <p className="font-medium text-sm">{data.name}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {data.totalYears.toFixed(1)} years experience
          </p>
          <p className="text-xs text-muted-foreground">
            {data.entryCount} equipment {data.entryCount === 1 ? 'entry' : 'entries'}
          </p>
          {data.baseOfOperations && (
            <Badge variant="secondary" className="mt-2 text-xs">
              {data.baseOfOperations}
            </Badge>
          )}
        </div>
      );
    }
    return null;
  };

  const IntelligentLabel = (props: any) => {
    const { x, y, value } = props;
    const labelInfo = labelPositions.get(value);
    
    // Only show label if it's marked as visible
    if (!labelInfo || !labelInfo.visible) {
      return null;
    }

    return (
      <text 
        x={x} 
        y={y - 10} 
        textAnchor="middle" 
        fill="hsl(var(--foreground))" 
        fontSize={11}
        fontWeight={500}
      >
        {value}
      </text>
    );
  };

  return (
    <>
      <Card data-testid="card-technician-scatter">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Technician Experience Analysis
              </CardTitle>
              <CardDescription>
                Total years of experience vs. number of equipment entries (airframe + powerplant + avionics)
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                onClick={handleZoomIn}
                data-testid="button-zoom-in"
                title="Zoom In"
              >
                <ZoomIn className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={handleZoomOut}
                data-testid="button-zoom-out"
                title="Zoom Out"
              >
                <ZoomOut className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={handleResetZoom}
                data-testid="button-reset-zoom"
                title="Reset Zoom"
              >
                <RotateCcw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <AnimatePresence mode="wait">
            <motion.div
              key={`${baseOfOperations}-${billableFilter}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {data && data.length > 0 ? (
                <div 
                  onWheel={handleWheel}
                  className={isDragging ? (isShiftPressed ? "cursor-crosshair" : "cursor-grabbing") : "cursor-grab"}
                >
                  <ResponsiveContainer width="100%" height={400}>
                    <ScatterChart 
                      margin={{ top: 30, right: 20, bottom: 20, left: 20 }}
                      onMouseDown={handleMouseDown}
                      onMouseMove={handleMouseMove}
                      onMouseUp={handleMouseUp}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--muted-foreground))" strokeWidth={1.5} opacity={0.4} />
                      <XAxis 
                        type="number" 
                        dataKey="totalYears" 
                        name="Years of Experience"
                        stroke="hsl(var(--muted-foreground))"
                        tick={{ fill: 'hsl(var(--muted-foreground))' }}
                        allowDecimals={false}
                        tickFormatter={(value) => Math.round(value).toString()}
                        domain={xDomain}
                        allowDataOverflow
                        label={{ 
                          value: "Years of Experience", 
                          position: "insideBottom", 
                          offset: -10,
                          style: { fill: 'hsl(var(--foreground))', fontSize: '14px', fontWeight: 500 }
                        }}
                      />
                      <YAxis 
                        type="number" 
                        dataKey="entryCount" 
                        name="Equipment Entries"
                        stroke="hsl(var(--muted-foreground))"
                        tick={{ fill: 'hsl(var(--muted-foreground))' }}
                        allowDecimals={false}
                        tickFormatter={(value) => Math.round(value).toString()}
                        domain={yDomain}
                        allowDataOverflow
                        label={{ 
                          value: "Equipment Entries", 
                          angle: -90, 
                          position: "insideLeft",
                          style: { fill: 'hsl(var(--foreground))', fontSize: '14px', fontWeight: 500, textAnchor: 'middle' }
                        }}
                      />
                      <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3' }} />
                      {zoomArea && zoomArea.isShiftKey && zoomArea.x2 !== undefined && zoomArea.y2 !== undefined && (
                        <ReferenceArea
                          x1={zoomArea.x1}
                          x2={zoomArea.x2}
                          y1={zoomArea.y1}
                          y2={zoomArea.y2}
                          strokeOpacity={0.5}
                          fillOpacity={0.1}
                          fill="hsl(var(--primary))"
                          stroke="hsl(var(--primary))"
                        />
                      )}
                      <Scatter 
                        data={data}
                      >
                        {data.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={getColorByBase(entry.baseOfOperations)}
                          />
                        ))}
                        <LabelList dataKey="name" content={<IntelligentLabel />} />
                      </Scatter>
                    </ScatterChart>
                  </ResponsiveContainer>
                  <p className="text-xs text-muted-foreground text-center mt-2">
                    Drag to pan • Shift+drag to zoom • Scroll to zoom • Click dots for details
                  </p>
                </div>
              ) : (
                <div className="py-12 text-center text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No technician data available</p>
                </div>
              )}
              
              {/* Legend */}
              <div className="flex items-center justify-center gap-6 mt-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#3b82f6" }} />
                  <span className="text-sm text-muted-foreground">BJC</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#ef4444" }} />
                  <span className="text-sm text-muted-foreground">SLC</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#9ca3af" }} />
                  <span className="text-sm text-muted-foreground">Unassigned</span>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
        </CardContent>
      </Card>

      {/* Technician Detail Dialog */}
      <Dialog open={!!selectedTechnician} onOpenChange={(open) => !open && setSelectedTechnician(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto" data-testid="dialog-technician-detail">
          <DialogHeader>
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <DialogTitle className="text-xl" data-testid="text-technician-name">
                  {technicianDetail?.name || "Loading..."}
                </DialogTitle>
                <DialogDescription className="mt-1">
                  Technician work experience profile
                </DialogDescription>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedTechnician(null)}
                data-testid="button-close-dialog"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          {detailLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : technicianDetail ? (
            <div className="space-y-6">
              {/* Basic Info */}
              <div className="grid grid-cols-2 gap-4">
                {technicianDetail.employeeNumber && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Employee Number</p>
                    <p className="text-base mt-1" data-testid="text-employee-number">
                      {technicianDetail.employeeNumber}
                    </p>
                  </div>
                )}
                {technicianDetail.baseOfOperations && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Base of Operations</p>
                    <Badge 
                      variant="secondary" 
                      className="mt-1"
                      data-testid="badge-base-of-operations"
                    >
                      {technicianDetail.baseOfOperations}
                    </Badge>
                  </div>
                )}
              </div>

              {/* Work Experience */}
              <div>
                <h3 className="text-lg font-semibold mb-4">Work Experience History</h3>
                {technicianDetail.workExperience.length > 0 ? (
                  <div className="space-y-4">
                    {technicianDetail.workExperience.map((exp, index) => (
                      <Card key={index} data-testid={`card-experience-${index}`}>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base">
                            {exp.companyName}
                          </CardTitle>
                          {exp.positionTitle && (
                            <CardDescription>{exp.positionTitle}</CardDescription>
                          )}
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div>
                            <p className="text-sm font-medium text-muted-foreground">Duration</p>
                            <p className="text-sm mt-1" data-testid={`text-duration-${index}`}>
                              {exp.duration}
                            </p>
                          </div>
                          
                          {exp.equipment.length > 0 && (
                            <div>
                              <p className="text-sm font-medium text-muted-foreground mb-2">
                                Equipment Experience
                              </p>
                              <ul className="list-disc list-inside space-y-1" data-testid={`list-equipment-${index}`}>
                                {exp.equipment.map((equip, equipIndex) => (
                                  <li key={equipIndex} className="text-sm">
                                    {equip}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="py-12 text-center text-muted-foreground">
                    <p>No work experience entries found</p>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
