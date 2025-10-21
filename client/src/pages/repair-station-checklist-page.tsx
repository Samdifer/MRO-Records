import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { useLocation, useParams } from "wouter";
import { Button } from "@/components/ui/button";
import { ChevronLeft, Info } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";

interface ChecklistItem {
  id: string;
  itemCode: string | null;
  content: string | null;
  revisionNumber: string | null;
  date: string | null;
  rescinded: boolean | null;
  adminOnly: boolean | null;
  completedAt: string | null;
  recurrentTrainingDate: string | null;
  completedByUserId: string | null;
}

interface ChecklistSection {
  id: string;
  name: string | null;
  description: string | null;
  items: ChecklistItem[];
}

interface ChecklistTabWithSections {
  id: string;
  checklistType: string | null;
  name: string | null;
  description: string | null;
  sections: ChecklistSection[];
}

interface ChecklistStats {
  totalItems: number;
  completedItems: number;
  percentComplete: number;
}

interface TargetUserInfo {
  id: string;
  fullName: string | null;
  email: string;
}

export default function RepairStationChecklistPage() {
  const { userId: routeUserId } = useParams<{ userId?: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  // Fetch current user
  const { data: user } = useQuery<{ id: string; role: string }>({
    queryKey: ["/api/user"],
  });

  const isAdmin = user?.role === "admin";
  const isViewingOtherUser = !!routeUserId && routeUserId !== user?.id;
  const effectiveUserId = routeUserId || user?.id;

  // Fetch target user info (if viewing another user)
  const { data: targetUser, isLoading: targetUserLoading } = useQuery<TargetUserInfo>({
    queryKey: ["/api/admin/users", effectiveUserId],
    queryFn: async () => {
      const res = await fetch(`/api/admin/users/${effectiveUserId}`);
      if (!res.ok) throw new Error("Failed to fetch user info");
      return res.json();
    },
    enabled: !!effectiveUserId && isViewingOtherUser,
  });

  // Fetch checklist tabs with completions
  const { data: tabs = [], isLoading: tabsLoading } = useQuery<ChecklistTabWithSections[]>({
    queryKey: ["/api/checklists", "repair_station", effectiveUserId],
    queryFn: async () => {
      const url = isViewingOtherUser 
        ? `/api/checklists?checklistType=repair_station&userId=${effectiveUserId}`
        : `/api/checklists?checklistType=repair_station`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch checklists");
      return res.json();
    },
    enabled: !!effectiveUserId,
  });

  // Fetch stats
  const { data: stats, isLoading: statsLoading } = useQuery<ChecklistStats>({
    queryKey: ["/api/checklists/repair_station/stats", effectiveUserId],
    queryFn: async () => {
      const url = isViewingOtherUser
        ? `/api/checklists/repair_station/stats?userId=${effectiveUserId}`
        : `/api/checklists/repair_station/stats`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
    enabled: !!effectiveUserId,
  });

  const toggleCompletionMutation = useMutation({
    mutationFn: async ({ itemId, completed }: { itemId: string; completed: boolean }) => {
      const body = isViewingOtherUser
        ? { itemId, completed, targetUserId: effectiveUserId }
        : { itemId, completed };
      
      return await apiRequest("POST", "/api/checklists/completions", body);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", "repair_station"] });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists/repair_station/stats"] });
      toast({
        title: "Success",
        description: "Checklist item updated",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update checklist item",
        variant: "destructive",
      });
    },
  });

  const handleCheckboxChange = (itemId: string, currentlyCompleted: boolean) => {
    toggleCompletionMutation.mutate({
      itemId,
      completed: !currentlyCompleted,
    });
  };

  const getStatusBadge = (percentComplete: number) => {
    if (percentComplete === 0) {
      return <Badge variant="secondary" data-testid="badge-not-started">Not Started</Badge>;
    } else if (percentComplete === 100) {
      return <Badge variant="default" data-testid="badge-complete">Complete</Badge>;
    } else {
      return <Badge variant="outline" data-testid="badge-in-progress">In Progress</Badge>;
    }
  };

  if (tabsLoading || targetUserLoading || statsLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="py-8 px-4 md:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center justify-center py-12" data-testid="container-loading">
            <p>Loading...</p>
          </div>
        </main>
      </div>
    );
  }

  // Check if user needs admin access to view another user
  if (isViewingOtherUser && !isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="py-8 px-4 md:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto" data-testid="container-access-denied">
            <Card>
              <CardHeader>
                <CardTitle>Access Denied</CardTitle>
              </CardHeader>
              <CardContent>
                <p>You do not have permission to view this page.</p>
                <Button className="mt-4" onClick={() => setLocation("/")} data-testid="button-return-home">
                  Return Home
                </Button>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto" data-testid="container-repair-station-checklist">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-4">
            {isViewingOtherUser && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setLocation("/admin")}
                data-testid="button-back"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
            )}
            <div>
              <h1 className="text-3xl font-bold" data-testid="heading-page-title">
                Repair Station Documentation Review
              </h1>
              {isViewingOtherUser && targetUser && (
                <p className="text-muted-foreground mt-1" data-testid="text-employee-name">
                  Employee: {targetUser.fullName} ({targetUser.email})
                </p>
              )}
            </div>
          </div>
          {stats && getStatusBadge(stats.percentComplete)}
        </div>

        {isViewingOtherUser && (
          <Alert className="mb-4" data-testid="alert-admin-override">
            <Info className="h-4 w-4" />
            <AlertDescription>
              As an admin, you can override completions for this employee.
            </AlertDescription>
          </Alert>
        )}

        {!isViewingOtherUser && (
          <Alert className="mb-4" data-testid="alert-user-instructions">
            <Info className="h-4 w-4" />
            <AlertDescription>
              Review each item and check the box to confirm you have completed it. Administrators may also complete items on your behalf.
            </AlertDescription>
          </Alert>
        )}

        {stats && (
          <Card className="mb-6" data-testid="card-progress">
            <CardHeader>
              <CardTitle>Progress</CardTitle>
              <CardDescription>
                {stats.completedItems} of {stats.totalItems} items completed ({stats.percentComplete.toFixed(0)}%)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Progress value={stats.percentComplete} data-testid="progress-completion" />
            </CardContent>
          </Card>
        )}
      </div>

      <Tabs defaultValue={tabs[0]?.id} className="w-full" data-testid="tabs-checklist">
        <TabsList className="mb-4" data-testid="tabs-list">
          {tabs.map((tab) => (
            <TabsTrigger key={tab.id} value={tab.id} data-testid={`tab-${tab.id}`}>
              {tab.name}
            </TabsTrigger>
          ))}
        </TabsList>

        {tabs.map((tab) => (
          <TabsContent key={tab.id} value={tab.id} data-testid={`tab-content-${tab.id}`}>
            <Card>
              <CardHeader>
                <CardTitle>{tab.name}</CardTitle>
                {tab.description && <CardDescription>{tab.description}</CardDescription>}
              </CardHeader>
              <CardContent>
                {tab.sections.map((section) => (
                  <div key={section.id} className="mb-8" data-testid={`section-${section.id}`}>
                    <h3 className="text-lg font-semibold mb-2" data-testid={`heading-section-${section.id}`}>
                      {section.name}
                    </h3>
                    {section.description && (
                      <p className="text-sm text-muted-foreground mb-4" data-testid={`description-section-${section.id}`}>
                        {section.description}
                      </p>
                    )}

                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse" data-testid={`table-section-${section.id}`}>
                        <thead>
                          <tr className="border-b">
                            <th className="text-left p-3">Item</th>
                            <th className="text-left p-3">Content</th>
                            <th className="text-left p-3">Revision</th>
                            <th className="text-left p-3">Date</th>
                            <th className="text-center p-3">Complete</th>
                            <th className="text-left p-3">Date Completed</th>
                            <th className="text-left p-3">Recurrent Training</th>
                            {isViewingOtherUser && <th className="text-left p-3">Completed By</th>}
                          </tr>
                        </thead>
                        <tbody>
                          {section.items
                            .filter((item) => !item.rescinded)
                            .map((item) => {
                              const isCompleted = !!item.completedAt;
                              return (
                                <tr key={item.id} className="border-b hover-elevate" data-testid={`row-item-${item.id}`}>
                                  <td className="p-3" data-testid={`cell-item-code-${item.id}`}>
                                    {item.itemCode}
                                  </td>
                                  <td className="p-3" data-testid={`cell-content-${item.id}`}>
                                    {item.content}
                                  </td>
                                  <td className="p-3" data-testid={`cell-revision-${item.id}`}>
                                    {item.revisionNumber}
                                  </td>
                                  <td className="p-3" data-testid={`cell-date-${item.id}`}>
                                    {item.date}
                                  </td>
                                  <td className="p-3 text-center" data-testid={`cell-checkbox-${item.id}`}>
                                    <Checkbox
                                      checked={isCompleted}
                                      onCheckedChange={() => handleCheckboxChange(item.id, isCompleted)}
                                      data-testid={`checkbox-item-${item.id}`}
                                    />
                                  </td>
                                  <td className="p-3" data-testid={`cell-completed-at-${item.id}`}>
                                    {item.completedAt
                                      ? format(new Date(item.completedAt), "MM/dd/yyyy")
                                      : "-"}
                                  </td>
                                  <td className="p-3" data-testid={`cell-recurrent-${item.id}`}>
                                    {item.recurrentTrainingDate
                                      ? format(new Date(item.recurrentTrainingDate), "MM/dd/yyyy")
                                      : "-"}
                                  </td>
                                  {isViewingOtherUser && (
                                    <td className="p-3" data-testid={`cell-completed-by-${item.id}`}>
                                      {item.completedByUserId || "-"}
                                    </td>
                                  )}
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  </main>
    </div>
  );
}
