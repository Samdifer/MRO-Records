import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../../../convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from "recharts";
import { motion, AnimatePresence } from "framer-motion";
import { Plane, Cog, Radio, Loader2 } from "lucide-react";

interface EquipmentData {
  airframes: { name: string; count: number; months: number }[];
  powerplants: { name: string; count: number; months: number }[];
  avionics: { name: string; count: number; months: number }[];
}

export function EquipmentExperienceChart() {
  const [activeTab, setActiveTab] = useState("airframes");
  const { token } = useAuth();

  const data = useQuery(api.dashboard.getEquipmentChart, token ? { token } : "skip");

  if (data === undefined) {
    return (
      <Card data-testid="card-equipment-chart">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            Equipment Experience Overview
          </CardTitle>
          <CardDescription>
            Aircraft, engines, and avionics you've worked on
          </CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const tabData = {
    airframes: {
      data: data?.airframes || [],
      icon: Plane,
      label: "Airframes",
      color: "hsl(var(--chart-1))",
    },
    powerplants: {
      data: data?.powerplants || [],
      icon: Cog,
      label: "Powerplants",
      color: "hsl(var(--chart-2))",
    },
    avionics: {
      data: data?.avionics || [],
      icon: Radio,
      label: "Avionics",
      color: "hsl(var(--chart-3))",
    },
  };

  const currentData = tabData[activeTab as keyof typeof tabData];
  const chartData = currentData.data.map(item => ({
    name: item.name,
    years: (item.months / 12).toFixed(1),
    months: item.months,
  }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      const years = Math.floor(data.months / 12);
      const months = data.months % 12;
      return (
        <div className="bg-popover border rounded-lg p-3 shadow-lg">
          <p className="font-medium text-sm mb-1">{data.name}</p>
          <p className="text-sm text-muted-foreground">
            {years > 0 && `${years} ${years === 1 ? 'year' : 'years'}`}
            {years > 0 && months > 0 && ', '}
            {months > 0 && `${months} ${months === 1 ? 'month' : 'months'}`}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <Card data-testid="card-equipment-chart">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Equipment Experience Overview
        </CardTitle>
        <CardDescription>
          Aircraft, engines, and avionics you've worked on
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3 mb-6" data-testid="tabs-equipment">
            {Object.entries(tabData).map(([key, tab]) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger 
                  key={key} 
                  value={key}
                  className="flex items-center gap-2"
                  data-testid={`tab-${key}`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>

          <AnimatePresence mode="wait">
            {Object.entries(tabData).map(([key, tab]) => (
              <TabsContent key={key} value={key} className="mt-0">
                {activeTab === key && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                  >
                    {chartData.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
                        <tab.icon className="h-12 w-12 mb-3 opacity-50" />
                        <p className="text-sm">No {tab.label.toLowerCase()} experience recorded yet</p>
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height={Math.max(300, chartData.length * 60)}>
                        <BarChart
                          data={chartData}
                          layout="vertical"
                          margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                          <XAxis type="number" label={{ value: 'Years', position: 'insideBottom', offset: -5 }} />
                          <YAxis 
                            dataKey="name" 
                            type="category" 
                            width={150}
                            tick={{ fontSize: 12 }}
                          />
                          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0, 0, 0, 0.1)' }} />
                          <Bar 
                            dataKey="years" 
                            radius={[0, 8, 8, 0]}
                            animationDuration={600}
                            animationBegin={0}
                          >
                            {chartData.map((entry, index) => (
                              <Cell 
                                key={`cell-${index}`} 
                                fill={tab.color}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </motion.div>
                )}
              </TabsContent>
            ))}
          </AnimatePresence>
        </Tabs>
      </CardContent>
    </Card>
  );
}
