import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { CheckSquare, Award } from "lucide-react";

export default function ChecklistsPage() {
  // Placeholder data - will be replaced with real data
  const tabs = [];
  const overallProgress = 0;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div>
            <h1 className="text-3xl font-medium mb-2">Training Checklists</h1>
            <p className="text-muted-foreground">
              Track your training progress and certification requirements
            </p>
          </div>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Overall Progress</CardTitle>
                  <CardDescription>Your training completion status</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Award className="h-8 w-8 text-chart-2" />
                  <span className="text-3xl font-medium">{overallProgress}%</span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Progress value={overallProgress} className="h-3" />
            </CardContent>
          </Card>

          {tabs.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center mb-4">
                  <CheckSquare className="h-10 w-10 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-medium mb-2">No checklist data available</h3>
                <p className="text-muted-foreground text-center max-w-md">
                  Training checklists will appear here once an administrator sets up the training structure
                </p>
              </CardContent>
            </Card>
          ) : (
            <Tabs defaultValue={tabs[0]?.id} className="w-full">
              <TabsList className="w-full justify-start border-b rounded-none h-auto p-0 bg-transparent">
                {tabs.map((tab: any) => (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
                    data-testid={`tab-${tab.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    {tab.name}
                  </TabsTrigger>
                ))}
              </TabsList>

              {tabs.map((tab: any) => (
                <TabsContent key={tab.id} value={tab.id} className="mt-6">
                  <Accordion type="multiple" className="space-y-4">
                    {tab.sections?.map((section: any) => (
                      <AccordionItem
                        key={section.id}
                        value={section.id}
                        className="border rounded-lg px-6"
                      >
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex items-center justify-between w-full pr-4">
                            <span className="font-medium">{section.name}</span>
                            <span className="text-sm text-muted-foreground">
                              {section.completedItems || 0}/{section.totalItems || 0} completed
                            </span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="pt-4 pb-6">
                          <div className="space-y-3">
                            {section.items?.map((item: any) => (
                              <div
                                key={item.id}
                                className="flex items-start gap-3 p-3 rounded-lg hover:bg-muted/50 transition-colors"
                              >
                                <Checkbox
                                  id={item.id}
                                  checked={item.completed}
                                  className="mt-0.5"
                                  data-testid={`checkbox-item-${item.id}`}
                                />
                                <label
                                  htmlFor={item.id}
                                  className="flex-1 cursor-pointer"
                                >
                                  <p className="font-medium text-sm">{item.name}</p>
                                  {item.description && (
                                    <p className="text-sm text-muted-foreground mt-1">
                                      {item.description}
                                    </p>
                                  )}
                                </label>
                              </div>
                            ))}
                          </div>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </TabsContent>
              ))}
            </Tabs>
          )}
        </div>
      </main>
    </div>
  );
}
