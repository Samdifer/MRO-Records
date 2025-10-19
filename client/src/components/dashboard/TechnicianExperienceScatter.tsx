import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Label, LabelList } from "recharts";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Loader2, X } from "lucide-react";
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
}

export function TechnicianExperienceScatter({ baseOfOperations }: TechnicianExperienceScatterProps) {
  const [selectedTechnician, setSelectedTechnician] = useState<string | null>(null);

  const { data, isLoading } = useQuery<TechnicianScatterData[]>({
    queryKey: ["/api/team-dashboard/technician-scatter", baseOfOperations],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (baseOfOperations !== "ALL") {
        params.set("baseOfOperations", baseOfOperations);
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

  const CustomLabel = (props: any) => {
    const { x, y, value } = props;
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
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Technician Experience Analysis
          </CardTitle>
          <CardDescription>
            Total years of experience vs. number of equipment entries (airframe + powerplant + avionics)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AnimatePresence mode="wait">
            <motion.div
              key={baseOfOperations}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {data && data.length > 0 ? (
                <ResponsiveContainer width="100%" height={400}>
                  <ScatterChart margin={{ top: 30, right: 20, bottom: 20, left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis 
                      type="number" 
                      dataKey="totalYears" 
                      name="Years of Experience"
                      stroke="hsl(var(--muted-foreground))"
                      tick={{ fill: 'hsl(var(--muted-foreground))' }}
                    >
                      <Label 
                        value="Total Years of Experience" 
                        position="bottom" 
                        fill="hsl(var(--foreground))"
                        offset={0}
                      />
                    </XAxis>
                    <YAxis 
                      type="number" 
                      dataKey="entryCount" 
                      name="Equipment Entries"
                      stroke="hsl(var(--muted-foreground))"
                      tick={{ fill: 'hsl(var(--muted-foreground))' }}
                      allowDecimals={false}
                    >
                      <Label 
                        value="Number of Equipment Experience Entries" 
                        angle={-90} 
                        position="left" 
                        fill="hsl(var(--foreground))"
                        offset={0}
                        style={{ textAnchor: 'middle' }}
                      />
                    </YAxis>
                    <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter 
                      data={data} 
                      className="cursor-pointer"
                      onClick={(data: TechnicianScatterData) => setSelectedTechnician(data.userId)}
                    >
                      {data.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={getColorByBase(entry.baseOfOperations)}
                        />
                      ))}
                      <LabelList dataKey="name" content={<CustomLabel />} />
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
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
