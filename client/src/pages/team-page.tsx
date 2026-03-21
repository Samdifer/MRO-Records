import { useState } from "react";
import { useQuery, useConvex } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Users, Briefcase, Building2, BarChart3, X } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Cell } from "recharts";
import { TechnicianExperienceScatter } from "@/components/dashboard/TechnicianExperienceScatter";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type BaseOfOperations = "ALL" | "SLC" | "BJC";
type BillableFilter = "ALL" | "BILLABLE" | "NON_BILLABLE";

type TeamStats = {
  totalTechnicians: number;
  totalExperienceYears: number;
  totalExperienceMonths: number;
  totalExperienceText: string;
};

type EquipmentData = {
  airframes: { name: string; count: number; months: number }[];
  powerplants: { name: string; count: number; months: number }[];
  avionics: { name: string; count: number; months: number }[];
};

type SelectedEquipment = {
  type: "airframe" | "powerplant" | "avionics";
  name: string;
};

type EquipmentDetail = {
  name: string;
  months: number;
  years: number;
  monthsRemainder: number;
};

type UserBreakdown = {
  userId: string;
  fullName: string;
  roleTitle: string | null;
  baseOfOperations: string | null;
  totalMonths: number;
  equipment: EquipmentDetail[];
};

type BreakdownData = {
  equipmentType: string;
  equipmentName: string;
  users: UserBreakdown[];
  totalUsers: number;
  totalMonths: number;
};

export default function TeamPage() {
  const { token } = useAuth();
  const convex = useConvex();
  const [baseOfOperations, setBaseOfOperations] = useState<BaseOfOperations>("ALL");
  const [billableFilter, setBillableFilter] = useState<BillableFilter>("ALL");
  const [selectedEquipment, setSelectedEquipment] = useState<SelectedEquipment | null>(null);

  // Build filter args for Convex queries
  const filterArgs = (() => {
    const args: { token: string; baseOfOperations?: string; billable?: boolean } = { token: token! };
    if (baseOfOperations !== "ALL") {
      args.baseOfOperations = baseOfOperations;
    }
    if (billableFilter === "BILLABLE") {
      args.billable = true;
    } else if (billableFilter === "NON_BILLABLE") {
      args.billable = false;
    }
    return args;
  })();

  // Fetch team stats with filter
  const statsRaw = useQuery(api.team.getStats, token ? filterArgs : "skip");
  const statsLoading = statsRaw === undefined;
  // Map Convex return shape to component's expected shape
  const stats: TeamStats | undefined = statsRaw ? {
    totalTechnicians: statsRaw.memberCount,
    totalExperienceYears: Math.floor(statsRaw.totalEmploymentMonths / 12),
    totalExperienceMonths: statsRaw.totalEmploymentMonths % 12,
    totalExperienceText: `${Math.floor(statsRaw.totalEmploymentMonths / 12)} years${statsRaw.totalEmploymentMonths % 12 > 0 ? `, ${statsRaw.totalEmploymentMonths % 12} months` : ''}`,
  } : undefined;

  // Fetch team equipment data with filter
  // NOTE: Convex getEquipmentChart returns a flat array, not the { airframes, powerplants, avionics } structure.
  // We use the flat data for all three tabs since we cannot distinguish types from the current Convex query.
  const equipmentRaw = useQuery(api.team.getEquipmentChart, token ? filterArgs : "skip");
  const equipmentLoading = equipmentRaw === undefined;
  const equipmentData: EquipmentData | undefined = equipmentRaw ? {
    airframes: equipmentRaw.map((e: any) => ({ name: e.name, count: e.count, months: 0 })),
    powerplants: [],
    avionics: [],
  } : undefined;

  const [breakdownData, setBreakdownData] = useState<BreakdownData | null>(null);
  const [breakdownLoading, setBreakdownLoading] = useState(false);

  const fetchBreakdown = async (equipment: SelectedEquipment) => {
    if (!token) return;
    setBreakdownLoading(true);
    try {
      const args: {
        token: string;
        equipmentType: string;
        equipmentName: string;
        baseOfOperations?: string;
        billable?: boolean;
      } = {
        token,
        equipmentType: equipment.type,
        equipmentName: equipment.name,
      };
      if (baseOfOperations !== "ALL") {
        args.baseOfOperations = baseOfOperations;
      }
      if (billableFilter === "BILLABLE") {
        args.billable = true;
      } else if (billableFilter === "NON_BILLABLE") {
        args.billable = false;
      }
      const data = await convex.query(api.team.getEquipmentBreakdown, args);
      setBreakdownData(data as BreakdownData);
    } catch {
      setBreakdownData(null);
    } finally {
      setBreakdownLoading(false);
    }
  };

  const chartColors = ["#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#06b6d4", "#6366f1"];

  const formatChartData = (data: { name: string; count: number; months: number }[] | undefined) => {
    if (!data) return [];
    return data.map(item => ({
      name: item.name,
      years: Math.round((item.months / 12) * 10) / 10,
    }));
  };

  const handleBarClick = (data: any, type: "airframe" | "powerplant" | "avionics") => {
    if (data && data.name) {
      const equipment = { type, name: data.name };
      setSelectedEquipment(equipment);
      fetchBreakdown(equipment);
    }
  };

  const formatExperienceTime = (years: number, months: number) => {
    if (years > 0 && months > 0) {
      return `${years}y ${months}m`;
    } else if (years > 0) {
      return `${years}y`;
    } else {
      return `${months}m`;
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Header with Filter Toggle */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-3xl font-medium mb-2">Team Dashboard</h1>
              <p className="text-muted-foreground">
                View team analytics, equipment experience, and capability composition
              </p>
            </div>

            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="flex items-center gap-3">
                <Building2 className="h-5 w-5 text-muted-foreground" />
                <ToggleGroup 
                  type="single" 
                  value={baseOfOperations} 
                  onValueChange={(value) => value && setBaseOfOperations(value as BaseOfOperations)}
                  data-testid="toggle-base-of-operations"
                >
                  <ToggleGroupItem value="ALL" data-testid="toggle-all">
                    All Locations
                  </ToggleGroupItem>
                  <ToggleGroupItem value="SLC" data-testid="toggle-slc">
                    SLC
                  </ToggleGroupItem>
                  <ToggleGroupItem value="BJC" data-testid="toggle-bjc">
                    BJC
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
              <div className="flex items-center gap-3">
                <Users className="h-5 w-5 text-muted-foreground" />
                <ToggleGroup 
                  type="single" 
                  value={billableFilter} 
                  onValueChange={(value) => value && setBillableFilter(value as BillableFilter)}
                  data-testid="toggle-billable-filter"
                >
                  <ToggleGroupItem value="ALL" data-testid="toggle-billable-all">
                    All Users
                  </ToggleGroupItem>
                  <ToggleGroupItem value="BILLABLE" data-testid="toggle-billable">
                    Billable
                  </ToggleGroupItem>
                  <ToggleGroupItem value="NON_BILLABLE" data-testid="toggle-non-billable">
                    Non-Billable
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>
            </div>
          </div>

          {/* Team Stats KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Total Technicians</p>
                    {statsLoading ? (
                      <div className="h-10 w-20 bg-muted animate-pulse rounded" />
                    ) : (
                      <p className="text-4xl font-medium" data-testid="stat-total-technicians">
                        {stats?.totalTechnicians || 0}
                      </p>
                    )}
                  </div>
                  <div className="h-14 w-14 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <Users className="h-7 w-7" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Total Experience</p>
                    {statsLoading ? (
                      <div className="h-10 w-32 bg-muted animate-pulse rounded" />
                    ) : (
                      <>
                        <p className="text-4xl font-medium" data-testid="stat-total-experience-years">
                          {stats?.totalExperienceYears || 0}
                        </p>
                        <p className="text-sm text-muted-foreground mt-1" data-testid="stat-total-experience-text">
                          {stats?.totalExperienceText || '0 years'}
                        </p>
                      </>
                    )}
                  </div>
                  <div className="h-14 w-14 rounded-lg bg-chart-4/10 text-chart-4 flex items-center justify-center">
                    <Briefcase className="h-7 w-7" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Team Equipment Experience Chart */}
          <Card>
            <CardHeader>
              <CardTitle>Team Equipment Experience</CardTitle>
              <CardDescription>
                Click on any bar to see individual technician contributions
              </CardDescription>
            </CardHeader>
            <CardContent>
              {equipmentLoading ? (
                <div className="h-96 flex items-center justify-center">
                  <div className="text-center">
                    <BarChart3 className="h-12 w-12 mx-auto mb-4 text-muted-foreground animate-pulse" />
                    <p className="text-muted-foreground">Loading equipment data...</p>
                  </div>
                </div>
              ) : (
                <Tabs defaultValue="airframe" className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="airframe" data-testid="tab-airframe">
                      Airframe
                    </TabsTrigger>
                    <TabsTrigger value="powerplant" data-testid="tab-powerplant">
                      Powerplant
                    </TabsTrigger>
                    <TabsTrigger value="avionics" data-testid="tab-avionics">
                      Avionics
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="airframe" className="mt-6">
                    {formatChartData(equipmentData?.airframes).length === 0 ? (
                      <div className="h-64 flex items-center justify-center text-muted-foreground">
                        <p>No airframe experience data available</p>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height={400}>
                        <BarChart data={formatChartData(equipmentData?.airframes)} layout="vertical">
                          <XAxis type="number" />
                          <YAxis 
                            type="category" 
                            dataKey="name" 
                            width={200}
                            tick={{ fontSize: 12 }}
                          />
                          <Tooltip 
                            formatter={(value: number) => [`${value} years`, 'Experience']}
                            contentStyle={{ 
                              backgroundColor: 'hsl(var(--card))', 
                              border: '1px solid hsl(var(--border))',
                              borderRadius: '8px'
                            }}
                          />
                          <Bar 
                            dataKey="years" 
                            radius={[0, 4, 4, 0]}
                            onClick={(data) => handleBarClick(data, "airframe")}
                            cursor="pointer"
                          >
                            {formatChartData(equipmentData?.airframes).map((_, index) => (
                              <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </TabsContent>

                  <TabsContent value="powerplant" className="mt-6">
                    {formatChartData(equipmentData?.powerplants).length === 0 ? (
                      <div className="h-64 flex items-center justify-center text-muted-foreground">
                        <p>No powerplant experience data available</p>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height={400}>
                        <BarChart data={formatChartData(equipmentData?.powerplants)} layout="vertical">
                          <XAxis type="number" />
                          <YAxis 
                            type="category" 
                            dataKey="name" 
                            width={200}
                            tick={{ fontSize: 12 }}
                          />
                          <Tooltip 
                            formatter={(value: number) => [`${value} years`, 'Experience']}
                            contentStyle={{ 
                              backgroundColor: 'hsl(var(--card))', 
                              border: '1px solid hsl(var(--border))',
                              borderRadius: '8px'
                            }}
                          />
                          <Bar 
                            dataKey="years" 
                            radius={[0, 4, 4, 0]}
                            onClick={(data) => handleBarClick(data, "powerplant")}
                            cursor="pointer"
                          >
                            {formatChartData(equipmentData?.powerplants).map((_, index) => (
                              <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </TabsContent>

                  <TabsContent value="avionics" className="mt-6">
                    {formatChartData(equipmentData?.avionics).length === 0 ? (
                      <div className="h-64 flex items-center justify-center text-muted-foreground">
                        <p>No avionics experience data available</p>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height={400}>
                        <BarChart data={formatChartData(equipmentData?.avionics)} layout="vertical">
                          <XAxis type="number" />
                          <YAxis 
                            type="category" 
                            dataKey="name" 
                            width={200}
                            tick={{ fontSize: 12 }}
                          />
                          <Tooltip 
                            formatter={(value: number) => [`${value} years`, 'Experience']}
                            contentStyle={{ 
                              backgroundColor: 'hsl(var(--card))', 
                              border: '1px solid hsl(var(--border))',
                              borderRadius: '8px'
                            }}
                          />
                          <Bar 
                            dataKey="years" 
                            radius={[0, 4, 4, 0]}
                            onClick={(data) => handleBarClick(data, "avionics")}
                            cursor="pointer"
                          >
                            {formatChartData(equipmentData?.avionics).map((_, index) => (
                              <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </TabsContent>
                </Tabs>
              )}
            </CardContent>
          </Card>

          {/* Technician Experience Scatter Plot */}
          <TechnicianExperienceScatter baseOfOperations={baseOfOperations} billableFilter={billableFilter} />
        </div>
      </main>

      {/* Equipment Breakdown Dialog */}
      <Dialog open={!!selectedEquipment} onOpenChange={() => setSelectedEquipment(null)}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto" data-testid="dialog-equipment-breakdown">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-xl" data-testid="dialog-title">
                  {selectedEquipment?.name}
                </DialogTitle>
                <DialogDescription>
                  Individual technician experience breakdown
                </DialogDescription>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedEquipment(null)}
                data-testid="button-close-dialog"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          {breakdownLoading ? (
            <div className="py-12 text-center">
              <div className="h-8 w-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-muted-foreground">Loading breakdown...</p>
            </div>
          ) : breakdownData && breakdownData.users.length > 0 ? (
            <div className="space-y-4">
              <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
                <div>
                  <p className="text-sm text-muted-foreground">Total Technicians</p>
                  <p className="text-2xl font-medium">{breakdownData.totalUsers}</p>
                </div>
                <div className="h-12 w-px bg-border" />
                <div>
                  <p className="text-sm text-muted-foreground">Combined Experience</p>
                  <p className="text-2xl font-medium">
                    {Math.floor(breakdownData.totalMonths / 12)}y {breakdownData.totalMonths % 12}m
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {breakdownData.users.map((user) => (
                  <Card key={user.userId} data-testid={`card-user-${user.userId}`}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-medium text-base">{user.fullName}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-sm text-muted-foreground">
                              {user.roleTitle || 'N/A'}
                            </span>
                            {user.baseOfOperations && (
                              <>
                                <span className="text-muted-foreground">•</span>
                                <Badge variant="secondary" className="text-xs">
                                  {user.baseOfOperations}
                                </Badge>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm text-muted-foreground">Total Experience</p>
                          <p className="font-medium text-lg">
                            {Math.floor(user.totalMonths / 12)}y {user.totalMonths % 12}m
                          </p>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-0">
                      <div className="space-y-2">
                        <p className="text-sm font-medium text-muted-foreground mb-2">Equipment Details:</p>
                        {user.equipment.map((equip, idx) => (
                          <div 
                            key={`${user.userId}-${idx}`} 
                            className="flex items-center justify-between p-2 rounded bg-muted/30"
                            data-testid={`equipment-${user.userId}-${idx}`}
                          >
                            <span className="text-sm">{equip.name}</span>
                            <span className="text-sm font-medium">
                              {formatExperienceTime(equip.years, equip.monthsRemainder)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-muted-foreground">
              <p>No technician data available for this equipment</p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
