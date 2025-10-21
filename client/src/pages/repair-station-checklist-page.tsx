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
import { ChevronLeft, Info, Edit, Trash2, Plus, Settings, Download, Upload } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ChecklistSectionEditor } from "@/components/checklist-section-editor";
import { ChecklistItemEditor } from "@/components/checklist-item-editor";
import { useState, useRef } from "react";

interface ChecklistItem {
  id: string;
  itemCode: string | null;
  content: string;
  revisionNumber: string | null;
  date: Date | null;
  rescinded: boolean | null;
  adminOnly: boolean | null;
  order: number;
  createdAt: Date;
  completedAt: string | null;
  recurrentTrainingDate: string | null;
  completedByUserId: string | null;
  sectionId: string;
}

interface ChecklistSection {
  id: string;
  name: string;
  description: string | null;
  order: number;
  createdAt: Date;
  tabId: string;
  items: ChecklistItem[];
}

interface ChecklistTabWithSections {
  id: string;
  checklistType: string | null;
  name: string | null;
  description: string | null;
  order: number;
  createdAt: Date;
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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editMode, setEditMode] = useState(false);
  const [sectionEditorOpen, setSectionEditorOpen] = useState(false);
  const [itemEditorOpen, setItemEditorOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<ChecklistSection | null>(null);
  const [editingItem, setEditingItem] = useState<ChecklistItem | null>(null);
  const [currentTabId, setCurrentTabId] = useState<string>("");
  const [currentSectionId, setCurrentSectionId] = useState<string>("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: "section" | "item"; id: string; name: string } | null>(null);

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

  const deleteSectionMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/checklists/sections/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", "repair_station"] });
      toast({
        title: "Success",
        description: "Section deleted successfully",
      });
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete section",
        variant: "destructive",
      });
    },
  });

  const deleteItemMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/checklists/items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", "repair_station"] });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists/repair_station/stats"] });
      toast({
        title: "Success",
        description: "Item deleted successfully",
      });
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete item",
        variant: "destructive",
      });
    },
  });

  const handleDeleteConfirm = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === "section") {
      deleteSectionMutation.mutate(deleteTarget.id);
    } else {
      deleteItemMutation.mutate(deleteTarget.id);
    }
  };

  const handleAddSection = (tabId: string) => {
    setCurrentTabId(tabId);
    setEditingSection(null);
    setSectionEditorOpen(true);
  };

  const handleEditSection = (section: ChecklistSection, tabId: string) => {
    setCurrentTabId(tabId);
    setEditingSection(section);
    setSectionEditorOpen(true);
  };

  const handleDeleteSection = (section: ChecklistSection) => {
    setDeleteTarget({ type: "section", id: section.id, name: section.name });
    setDeleteDialogOpen(true);
  };

  const handleAddItem = (sectionId: string) => {
    setCurrentSectionId(sectionId);
    setEditingItem(null);
    setItemEditorOpen(true);
  };

  const handleEditItem = (item: ChecklistItem) => {
    setCurrentSectionId(item.sectionId);
    setEditingItem(item);
    setItemEditorOpen(true);
  };

  const handleDeleteItem = (item: ChecklistItem) => {
    setDeleteTarget({ type: "item", id: item.id, name: item.itemCode || item.content });
    setDeleteDialogOpen(true);
  };

  // CSV Download Template
  const handleDownloadTemplate = async () => {
    try {
      const res = await fetch("/api/admin/checklists/repair_station/template");
      if (!res.ok) throw new Error("Failed to download template");
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = "repair_station_checklist_template.csv";
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Template downloaded",
        description: "CSV template downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download template",
        variant: "destructive",
      });
    }
  };

  // Upload CSV mutation
  const uploadMutation = useMutation({
    mutationFn: async (csvData: string) => {
      const res = await apiRequest("POST", "/api/admin/checklists/repair_station/upload", {
        csvData,
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Upload successful",
        description: `Created ${data.tabsCreated} tabs, ${data.sectionsCreated} sections, and ${data.itemsCreated} items`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", "repair_station", effectiveUserId] });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists/repair_station/stats", effectiveUserId] });
    },
    onError: (error: any) => {
      toast({
        title: "Upload failed",
        description: error.message || "Failed to upload CSV",
        variant: "destructive",
      });
    },
  });

  // Handle file upload
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const csvData = e.target?.result as string;
      if (csvData) {
        uploadMutation.mutate(csvData);
      }
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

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
              <div className="flex items-center gap-3">
                {isAdmin && !isViewingOtherUser && editMode && (
                  <>
                    <Button
                      variant="outline"
                      onClick={handleDownloadTemplate}
                      data-testid="button-download-template"
                      className="gap-2"
                    >
                      <Download className="h-4 w-4" />
                      Download Template
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadMutation.isPending}
                      data-testid="button-upload-csv"
                      className="gap-2"
                    >
                      <Upload className="h-4 w-4" />
                      {uploadMutation.isPending ? "Uploading..." : "Upload CSV"}
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv"
                      onChange={handleFileUpload}
                      className="hidden"
                      data-testid="input-csv-file"
                    />
                  </>
                )}
                {isAdmin && !isViewingOtherUser && (
                  <Button
                    variant={editMode ? "default" : "outline"}
                    onClick={() => setEditMode(!editMode)}
                    data-testid="button-toggle-edit-mode"
                    className="gap-2"
                  >
                    <Settings className="h-4 w-4" />
                    {editMode ? "Exit Edit Mode" : "Edit Mode"}
                  </Button>
                )}
                {stats && getStatusBadge(stats.percentComplete)}
              </div>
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
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="text-lg font-semibold" data-testid={`heading-section-${section.id}`}>
                            {section.name}
                          </h3>
                          {editMode && (
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditSection(section, tab.id)}
                                data-testid={`button-edit-section-${section.id}`}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteSection(section)}
                                data-testid={`button-delete-section-${section.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </div>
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
                                {editMode && <th className="text-left p-3">Actions</th>}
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
                                        {item.date ? format(new Date(item.date), "MM/dd/yyyy") : "-"}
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
                                      {editMode && (
                                        <td className="p-3" data-testid={`cell-actions-${item.id}`}>
                                          <div className="flex gap-2">
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              onClick={() => handleEditItem(item)}
                                              data-testid={`button-edit-item-${item.id}`}
                                            >
                                              <Edit className="h-4 w-4" />
                                            </Button>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              onClick={() => handleDeleteItem(item)}
                                              data-testid={`button-delete-item-${item.id}`}
                                            >
                                              <Trash2 className="h-4 w-4" />
                                            </Button>
                                          </div>
                                        </td>
                                      )}
                                    </tr>
                                  );
                                })}
                            </tbody>
                          </table>
                        </div>

                        {editMode && (
                          <div className="mt-4">
                            <Button
                              variant="outline"
                              onClick={() => handleAddItem(section.id)}
                              data-testid={`button-add-item-${section.id}`}
                              className="gap-2"
                            >
                              <Plus className="h-4 w-4" />
                              Add Item
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}

                    {editMode && (
                      <Card className="border-dashed" data-testid={`card-add-section-${tab.id}`}>
                        <CardContent className="flex items-center justify-center py-8">
                          <Button
                            variant="ghost"
                            onClick={() => handleAddSection(tab.id)}
                            data-testid={`button-add-section-${tab.id}`}
                            className="gap-2"
                          >
                            <Plus className="h-4 w-4" />
                            Add Section
                          </Button>
                        </CardContent>
                      </Card>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            ))}
          </Tabs>
        </div>
      </main>

      <ChecklistSectionEditor
        open={sectionEditorOpen}
        onOpenChange={setSectionEditorOpen}
        section={editingSection}
        tabId={currentTabId}
        checklistType="repair_station"
      />

      <ChecklistItemEditor
        open={itemEditorOpen}
        onOpenChange={setItemEditorOpen}
        item={editingItem}
        sectionId={currentSectionId}
        checklistType="repair_station"
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Are you sure?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the {deleteTarget?.type} "{deleteTarget?.name}".
              {deleteTarget?.type === "section" && " All items in this section will also be deleted."}
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
