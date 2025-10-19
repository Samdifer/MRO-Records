import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Users, Briefcase, Building2, BarChart3 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Cell } from "recharts";

type BaseOfOperations = "ALL" | "SLC" | "BJC";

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

export default function TeamPage() {
  const [baseOfOperations, setBaseOfOperations] = useState<BaseOfOperations>("ALL");

  // Fetch team stats with filter
  const { data: stats, isLoading: statsLoading } = useQuery<TeamStats>({
    queryKey: ["/api/team-dashboard/stats", baseOfOperations],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (baseOfOperations !== "ALL") {
        params.set("baseOfOperations", baseOfOperations);
      }
      const res = await fetch(`/api/team-dashboard/stats?${params}`);
      if (!res.ok) throw new Error("Failed to fetch team stats");
      return res.json();
    },
  });

  // Fetch team equipment data with filter
  const { data: equipmentData, isLoading: equipmentLoading } = useQuery<EquipmentData>({
    queryKey: ["/api/team-dashboard/equipment-chart", baseOfOperations],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (baseOfOperations !== "ALL") {
        params.set("baseOfOperations", baseOfOperations);
      }
      const res = await fetch(`/api/team-dashboard/equipment-chart?${params}`);
      if (!res.ok) throw new Error("Failed to fetch equipment data");
      return res.json();
    },
  });

  const chartColors = ["#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981", "#06b6d4", "#6366f1"];

  const formatChartData = (data: { name: string; count: number; months: number }[] | undefined) => {
    if (!data) return [];
    return data.map(item => ({
      name: item.name,
      years: Math.round((item.months / 12) * 10) / 10,
    }));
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
                Aggregated equipment experience across all team members showing total years by make, series, and model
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
                          <Bar dataKey="years" radius={[0, 4, 4, 0]}>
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
                          <Bar dataKey="years" radius={[0, 4, 4, 0]}>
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
                          <Bar dataKey="years" radius={[0, 4, 4, 0]}>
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
        </div>
      </main>
    </div>
  );
}
