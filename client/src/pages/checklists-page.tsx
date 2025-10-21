import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle2, XCircle, AlertCircle, Edit, Trash2, Plus, Settings, Download, Upload } from "lucide-react";
import { format } from "date-fns";
import { useState, useRef } from "react";
import { ChecklistSectionEditor } from "@/components/checklist-section-editor";
import { ChecklistItemEditor } from "@/components/checklist-item-editor";

type ChecklistTab = {
  id: string;
  checklistType: "maintenance_pp" | "onboarding" | "repair_station";
  name: string;
  description: string | null;
  order: number;
  createdAt: Date;
};

type ChecklistSection = {
  id: string;
  tabId: string;
  name: string;
  description: string | null;
  order: number;
  createdAt: Date;
};

type ChecklistItem = {
  id: string;
  sectionId: string;
  itemCode: string | null;
  content: string;
  revisionNumber: string | null;
  date: Date | null;
  rescinded: boolean | null;
  adminOnly: boolean | null;
  order: number;
  createdAt: Date;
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

export default function ChecklistsPage() {
  const { user } = useAuth();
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

  const { data: tabs = [], isLoading: tabsLoading } = useQuery<ChecklistTabWithSections[]>({
    queryKey: ["/api/checklists", "maintenance_pp"],
    queryFn: async () => {
      const res = await fetch("/api/checklists?checklistType=maintenance_pp");
      if (!res.ok) throw new Error("Failed to fetch checklists");
      return res.json();
    },
  });

  const { data: stats, isLoading: statsLoading } = useQuery<ChecklistStats>({
    queryKey: ["/api/checklists/maintenance_pp/stats"],
    queryFn: async () => {
      const res = await fetch("/api/checklists/maintenance_pp/stats");
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
  });

  const toggleCompletionMutation = useMutation({
    mutationFn: async ({ itemId, completed }: { itemId: string; completed: boolean }) => {
      const res = await apiRequest("POST", "/api/checklists/completions", {
        itemId,
        completed,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", "maintenance_pp"] });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists/maintenance_pp/stats"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update completion status",
        variant: "destructive",
      });
    },
  });

  const deleteSectionMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/checklists/sections/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", "maintenance_pp"] });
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
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", "maintenance_pp"] });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists/maintenance_pp/stats"] });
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
      const res = await fetch("/api/admin/checklists/maintenance_pp/template");
      if (!res.ok) throw new Error("Failed to download template");
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = "maintenance_pp_checklist_template.csv";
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
      const res = await apiRequest("POST", "/api/admin/checklists/maintenance_pp/upload", {
        csvData,
      });
      return res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Upload successful",
        description: `Created ${data.tabsCreated} tabs, ${data.sectionsCreated} sections, and ${data.itemsCreated} items`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", "maintenance_pp"] });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists/maintenance_pp/stats"] });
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

  if (tabsLoading || statsLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="py-8 px-4 md:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loading-checklists" />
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
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-medium mb-2" data-testid="heading-maintenance-pp">
                Maintenance Policies & Procedures Checklist
              </h1>
              <p className="text-muted-foreground">
                Self-attest to reading and understanding maintenance policies
              </p>
            </div>
            <div className="flex items-center gap-3">
              {user?.role === "admin" && editMode && (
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
              {user?.role === "admin" && (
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
                  There are no checklist items configured yet. Please contact an administrator.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Tabs defaultValue={tabs[0]?.id} className="space-y-6">
              <TabsList className="inline-flex" data-testid="tabs-checklist">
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
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <CardTitle className="text-xl" data-testid={`section-title-${section.name.toLowerCase().replace(/\s+/g, '-')}`}>
                              {section.name}
                            </CardTitle>
                            {section.description && (
                              <CardDescription>{section.description}</CardDescription>
                            )}
                          </div>
                          {editMode && user?.role === "admin" && (
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEditSection(section, tab.id)}
                                data-testid={`button-edit-section-${section.id}`}
                                className="gap-2"
                              >
                                <Edit className="h-4 w-4" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleDeleteSection(section)}
                                data-testid={`button-delete-section-${section.id}`}
                                className="gap-2"
                              >
                                <Trash2 className="h-4 w-4" />
                                Delete
                              </Button>
                            </div>
                          )}
                        </div>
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
                                <TableHead className="w-40">Recurrent Training<br />Next Due</TableHead>
                                {editMode && user?.role === "admin" && (
                                  <TableHead className="w-32">Actions</TableHead>
                                )}
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {section.items.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={editMode && user?.role === "admin" ? 8 : 7} className="text-center text-muted-foreground py-8">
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
                                        {item.adminOnly && (
                                          <Badge variant="secondary" className="text-xs">
                                            Admin Only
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
                                        disabled={item.adminOnly || toggleCompletionMutation.isPending}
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
                                    <TableCell data-testid={`text-recurrent-due-${item.itemCode}`}>
                                      {item.recurrentTrainingDue
                                        ? format(new Date(item.recurrentTrainingDue), "MM/dd/yyyy")
                                        : "-"}
                                    </TableCell>
                                    {editMode && user?.role === "admin" && (
                                      <TableCell>
                                        <div className="flex items-center gap-1">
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
                                      </TableCell>
                                    )}
                                  </TableRow>
                                ))
                              )}
                            </TableBody>
                          </Table>
                        </div>
                        {editMode && user?.role === "admin" && (
                          <div className="mt-4 pt-4 border-t">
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
                      </CardContent>
                    </Card>
                  ))}
                  
                  {editMode && user?.role === "admin" && (
                    <Card className="border-dashed">
                      <CardContent className="pt-6">
                        <Button
                          variant="outline"
                          onClick={() => handleAddSection(tab.id)}
                          data-testid={`button-add-section-${tab.id}`}
                          className="gap-2 w-full"
                        >
                          <Plus className="h-4 w-4" />
                          Add Section
                        </Button>
                      </CardContent>
                    </Card>
                  )}
                </TabsContent>
              ))}
            </Tabs>
          )}
        </div>
      </main>

      {/* Section Editor Dialog */}
      <ChecklistSectionEditor
        open={sectionEditorOpen}
        onOpenChange={setSectionEditorOpen}
        section={editingSection}
        tabId={currentTabId}
        checklistType="maintenance_pp"
      />

      {/* Item Editor Dialog */}
      <ChecklistItemEditor
        open={itemEditorOpen}
        onOpenChange={setItemEditorOpen}
        item={editingItem}
        sectionId={currentSectionId}
        checklistType="maintenance_pp"
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle data-testid="dialog-title-delete-confirm">
              Are you sure?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete the {deleteTarget?.type} "{deleteTarget?.name}".
              {deleteTarget?.type === "section" && " All items in this section will also be deleted."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteSectionMutation.isPending || deleteItemMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
