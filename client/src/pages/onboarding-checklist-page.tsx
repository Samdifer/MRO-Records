import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useParams, useLocation } from "wouter";
import { Loader2, CheckCircle2, XCircle, AlertCircle, ArrowLeft } from "lucide-react";
import { format } from "date-fns";

type ChecklistTab = {
  id: string;
  checklistType: "maintenance_pp" | "onboarding" | "repair_station";
  name: string;
  description: string;
  order: number;
};

type ChecklistSection = {
  id: string;
  tabId: string;
  name: string;
  description: string;
  order: number;
};

type ChecklistItem = {
  id: string;
  sectionId: string;
  itemCode: string;
  content: string;
  revisionNumber: string;
  date: string;
  rescinded: boolean;
  adminOnly: boolean;
  order: number;
};

type ChecklistItemWithCompletion = ChecklistItem & {
  completed: boolean;
  completedAt?: Date | null;
  completedByUserId?: string | null;
  recurrentTrainingDue?: Date | null;
};

type ChecklistSectionWithItems = ChecklistSection & {
  items: ChecklistItemWithCompletion[];
};

type ChecklistTabWithSections = ChecklistTab & {
  sections: ChecklistSectionWithItems[];
};

type ChecklistStats = {
  totalItems: number;
  completedItems: number;
  percentComplete: number;
};

type User = {
  id: string;
  fullName: string;
  email: string;
  role: string;
};

export default function OnboardingChecklistPage() {
  const { userId } = useParams();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === "admin";

  // Fetch the target user's information
  const { data: targetUser, isLoading: userLoading } = useQuery<User>({
    queryKey: ["/api/users", userId],
    queryFn: async () => {
      const res = await fetch(`/api/users/${userId}`);
      if (!res.ok) throw new Error("Failed to fetch user");
      return res.json();
    },
    enabled: !!userId && isAdmin,
  });

  // Fetch checklist tabs with completions for the target user
  const { data: tabs = [], isLoading: tabsLoading } = useQuery<ChecklistTabWithSections[]>({
    queryKey: ["/api/checklists", "onboarding", userId],
    queryFn: async () => {
      const res = await fetch(`/api/checklists?checklistType=onboarding&userId=${userId}`);
      if (!res.ok) throw new Error("Failed to fetch checklists");
      return res.json();
    },
    enabled: !!userId,
  });

  // Fetch stats for the target user
  const { data: stats, isLoading: statsLoading } = useQuery<ChecklistStats>({
    queryKey: ["/api/checklists/onboarding/stats", userId],
    queryFn: async () => {
      const res = await fetch(`/api/checklists/onboarding/stats?userId=${userId}`);
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
    enabled: !!userId,
  });

  const toggleCompletionMutation = useMutation({
    mutationFn: async ({ itemId, completed }: { itemId: string; completed: boolean }) => {
      if (!isAdmin) {
        throw new Error("Only administrators can complete onboarding checklist items");
      }
      const res = await apiRequest("POST", "/api/checklists/completions", {
        itemId,
        completed,
        targetUserId: userId,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", "onboarding", userId] });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists/onboarding/stats", userId] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update completion status",
        variant: "destructive",
      });
    },
  });

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="py-8 px-4 md:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto">
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-24">
                <XCircle className="h-12 w-12 text-destructive mb-4" />
                <h2 className="text-xl font-medium mb-2">Access Denied</h2>
                <p className="text-muted-foreground text-center max-w-md">
                  Only administrators can view onboarding checklists.
                </p>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  if (userLoading || tabsLoading || statsLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="py-8 px-4 md:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loading-onboarding-checklist" />
          </div>
        </main>
      </div>
    );
  }

  const percentComplete = stats?.percentComplete || 0;
  const completedItems = stats?.completedItems || 0;
  const totalItems = stats?.totalItems || 0;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex items-center gap-4">
            <Button 
              variant="ghost" 
              size="icon"
              onClick={() => navigate("/admin")}
              data-testid="button-back-to-admin"
            >
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div className="flex-1 flex items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-medium mb-2" data-testid="heading-onboarding-checklist">
                  Onboarding Checklist
                </h1>
                <p className="text-muted-foreground">
                  Employee: <span className="font-medium" data-testid="text-employee-name">{targetUser?.fullName}</span>
                </p>
                <p className="text-sm text-muted-foreground">{targetUser?.email}</p>
              </div>
              <div className="text-right">
                {percentComplete === 100 ? (
                  <Badge className="bg-green-600 hover:bg-green-700 text-white gap-2" data-testid="badge-complete">
                    <CheckCircle2 className="h-4 w-4" />
                    Complete
                  </Badge>
                ) : percentComplete > 0 ? (
                  <Badge variant="secondary" className="gap-2" data-testid="badge-in-progress">
                    <AlertCircle className="h-4 w-4" />
                    In Progress
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-2" data-testid="badge-not-started">
                    <XCircle className="h-4 w-4" />
                    Not Started
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <Card className="bg-muted/30 border-muted">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <AlertCircle className="h-5 w-5 text-primary" />
                <p className="text-sm text-muted-foreground">
                  <strong>Admin Only:</strong> Only administrators can complete onboarding checklist items.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-lg">Overall Progress</CardTitle>
                  <CardDescription>
                    {completedItems} of {totalItems} items completed
                  </CardDescription>
                </div>
                <div className="text-2xl font-semibold" data-testid="text-progress-percentage">
                  {Math.round(percentComplete)}%
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Progress value={percentComplete} className="h-2" data-testid="progress-overall" />
            </CardContent>
          </Card>

          {tabs.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-24">
                <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
                <h2 className="text-xl font-medium mb-2">No Checklists Available</h2>
                <p className="text-muted-foreground text-center max-w-md">
                  There are no onboarding checklist items configured yet. Please contact a system administrator.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Tabs defaultValue={tabs[0]?.id} className="space-y-6">
              <TabsList className="inline-flex" data-testid="tabs-onboarding-checklist">
                {tabs.map((tab) => (
                  <TabsTrigger 
                    key={tab.id} 
                    value={tab.id}
                    data-testid={`tab-trigger-${tab.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    {tab.name}
                  </TabsTrigger>
                ))}
              </TabsList>

              {tabs.map((tab) => (
                <TabsContent key={tab.id} value={tab.id} className="space-y-6">
                  {tab.description && (
                    <Card className="bg-muted/50 border-muted">
                      <CardContent className="pt-6">
                        <p className="text-sm text-muted-foreground">{tab.description}</p>
                      </CardContent>
                    </Card>
                  )}

                  {tab.sections.map((section) => (
                    <Card key={section.id}>
                      <CardHeader>
                        <CardTitle className="text-xl" data-testid={`section-title-${section.name.toLowerCase().replace(/\s+/g, '-')}`}>
                          {section.name}
                        </CardTitle>
                        {section.description && (
                          <CardDescription>{section.description}</CardDescription>
                        )}
                      </CardHeader>
                      <CardContent>
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader>
                              <TableRow>
                                <TableHead className="w-24">Item</TableHead>
                                <TableHead className="min-w-[300px]">Content</TableHead>
                                <TableHead className="w-24">Revision</TableHead>
                                <TableHead className="w-32">Date</TableHead>
                                <TableHead className="w-24 text-center">Complete</TableHead>
                                <TableHead className="w-40">Date Completed</TableHead>
                                <TableHead className="w-40">Completed By</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {section.items.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                                    No items in this section
                                  </TableCell>
                                </TableRow>
                              ) : (
                                section.items.map((item) => (
                                  <TableRow key={item.id} data-testid={`row-item-${item.itemCode}`}>
                                    <TableCell className="font-medium">{item.itemCode}</TableCell>
                                    <TableCell>
                                      <div className="space-y-1">
                                        <div>{item.content}</div>
                                        {item.rescinded && (
                                          <Badge variant="destructive" className="text-xs">
                                            Rescinded
                                          </Badge>
                                        )}
                                      </div>
                                    </TableCell>
                                    <TableCell>{item.revisionNumber}</TableCell>
                                    <TableCell>
                                      {item.date ? format(new Date(item.date), "MM/dd/yyyy") : "-"}
                                    </TableCell>
                                    <TableCell className="text-center">
                                      <Checkbox
                                        checked={item.completed}
                                        disabled={!isAdmin || toggleCompletionMutation.isPending}
                                        onCheckedChange={(checked) => {
                                          toggleCompletionMutation.mutate({
                                            itemId: item.id,
                                            completed: checked as boolean,
                                          });
                                        }}
                                        data-testid={`checkbox-item-${item.itemCode}`}
                                      />
                                    </TableCell>
                                    <TableCell data-testid={`text-completed-date-${item.itemCode}`}>
                                      {item.completedAt 
                                        ? format(new Date(item.completedAt), "MM/dd/yyyy HH:mm")
                                        : "-"}
                                    </TableCell>
                                    <TableCell data-testid={`text-completed-by-${item.itemCode}`}>
                                      {item.completedByUserId || "-"}
                                    </TableCell>
                                  </TableRow>
                                ))
                              )}
                            </TableBody>
                          </Table>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </TabsContent>
              ))}
            </Tabs>
          )}
        </div>
      </main>
    </div>
  );
}
