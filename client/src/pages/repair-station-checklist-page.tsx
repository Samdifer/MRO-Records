import { useQuery, useMutation, useAction, useConvex } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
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
import { useState, useRef, useEffect } from "react";

interface ChecklistItem {
  _id: string;
  itemCode: string | null;
  content: string;
  revisionNumber: string | null;
  date: number | null;
  rescinded: boolean | null;
  adminOnly: boolean | null;
  order: number;
  _creationTime: number;
  completed: boolean;
  completedAt?: number | null;
  recurrentTrainingDue?: number | null;
  completedByUserId: string | null;
  sectionId: string;
}

interface ChecklistSection {
  _id: string;
  name: string;
  description: string | null;
  order: number;
  _creationTime: number;
  tabId: string;
  items: ChecklistItem[];
}

interface ChecklistTabWithSections {
  _id: string;
  checklistType: string | null;
  name: string | null;
  description: string | null;
  order: number;
  _creationTime: number;
  sections: ChecklistSection[];
}

interface ChecklistStats {
  totalItems: number;
  completedItems: number;
}

interface TargetUserInfo {
  _id: string;
  fullName: string | null;
  email: string;
}

export default function RepairStationChecklistPage() {
  const { userId: routeUserId } = useParams<{ userId?: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user, token } = useAuth();
  const convex = useConvex();
  const uploadCsv = useMutation(api.checklists.uploadCsv);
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
  const [deletePending, setDeletePending] = useState(false);
  const [togglePending, setTogglePending] = useState(false);

  const isAdmin = user?.role === "admin";
  const isViewingOtherUser = !!routeUserId && routeUserId !== (user?._id as string);
  const effectiveUserId = routeUserId || (user?._id as string | undefined);

  // Fetch target user info (if viewing another user)
  const [targetUser, setTargetUser] = useState<TargetUserInfo | null>(null);
  const [targetUserLoading, setTargetUserLoading] = useState(false);
  const listUsersAction = useAction((api.admin as any).listUsers);

  useEffect(() => {
    if (effectiveUserId && isViewingOtherUser && isAdmin && token) {
      setTargetUserLoading(true);
      listUsersAction({ token }).then((users: any[]) => {
        const found = users.find((u: any) => u._id === effectiveUserId);
        if (found) setTargetUser(found);
        setTargetUserLoading(false);
      }).catch(() => setTargetUserLoading(false));
    }
  }, [effectiveUserId, isViewingOtherUser, isAdmin, token]);

  // Fetch checklist tabs with completions
  const tabsRaw = useQuery(
    api.checklists.getAll,
    token && effectiveUserId
      ? {
          token,
          checklistType: "repair_station" as const,
          ...(isViewingOtherUser ? { userId: effectiveUserId as any } : {}),
        }
      : "skip"
  );
  const tabs = tabsRaw ?? [];
  const tabsLoading = tabsRaw === undefined;

  // Fetch stats
  const statsRaw = useQuery(
    api.checklists.getStatsByType,
    token ? { token, checklistType: "repair_station" as const } : "skip"
  );
  const stats = statsRaw ?? undefined;
  const statsLoading = statsRaw === undefined;

  const updateCompletion = useMutation(api.checklists.updateCompletion);
  const deleteSectionFn = useMutation(api.checklists.deleteSection);
  const deleteItemFn = useMutation(api.checklists.deleteItem);

  const handleToggleCompletion = async (itemId: string, completed: boolean) => {
    if (!token) return;
    setTogglePending(true);
    try {
      await updateCompletion({
        token,
        itemId: itemId as any,
        completed,
        ...(isViewingOtherUser && effectiveUserId ? { targetUserId: effectiveUserId as any } : {}),
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update checklist item",
        variant: "destructive",
      });
    } finally {
      setTogglePending(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget || !token) return;
    setDeletePending(true);
    try {
      if (deleteTarget.type === "section") {
        await deleteSectionFn({ token, id: deleteTarget.id as any });
        toast({ title: "Success", description: "Section deleted successfully" });
      } else {
        await deleteItemFn({ token, id: deleteTarget.id as any });
        toast({ title: "Success", description: "Item deleted successfully" });
      }
      setDeleteDialogOpen(false);
      setDeleteTarget(null);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete",
        variant: "destructive",
      });
    } finally {
      setDeletePending(false);
    }
  };

  const handleAddSection = (tabId: string) => {
    setCurrentTabId(tabId);
    setEditingSection(null);
    setSectionEditorOpen(true);
  };

  const handleEditSection = (section: any, tabId: string) => {
    setCurrentTabId(tabId);
    setEditingSection(section);
    setSectionEditorOpen(true);
  };

  const handleDeleteSection = (section: any) => {
    setDeleteTarget({ type: "section", id: section._id, name: section.name });
    setDeleteDialogOpen(true);
  };

  const handleAddItem = (sectionId: string) => {
    setCurrentSectionId(sectionId);
    setEditingItem(null);
    setItemEditorOpen(true);
  };

  const handleEditItem = (item: any) => {
    setCurrentSectionId(item.sectionId);
    setEditingItem(item);
    setItemEditorOpen(true);
  };

  const handleDeleteItem = (item: any) => {
    setDeleteTarget({ type: "item", id: item._id, name: item.itemCode || item.content });
    setDeleteDialogOpen(true);
  };

  const handleDownloadTemplate = async () => {
    try {
      if (!token) throw new Error("Not authenticated");
      const csvString = await convex.query(api.checklists.downloadTemplate, { token, checklistType: "repair_station" });
      const blob = new Blob([csvString], { type: "text/csv" });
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

  const [uploadPending, setUploadPending] = useState(false);
  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const csvData = e.target?.result as string;
      if (csvData) {
        setUploadPending(true);
        try {
          if (!token) throw new Error("Not authenticated");
          const data = await uploadCsv({ token, checklistType: "repair_station", csvData });
          toast({
            title: "Upload successful",
            description: `Created ${data.tabsCreated} tabs, ${data.sectionsCreated} sections, and ${data.itemsCreated} items`,
          });
        } catch (error: any) {
          toast({
            title: "Upload failed",
            description: error.message || "Failed to upload CSV",
            variant: "destructive",
          });
        } finally {
          setUploadPending(false);
        }
      }
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCheckboxChange = (itemId: string, currentlyCompleted: boolean) => {
    handleToggleCompletion(itemId, !currentlyCompleted);
  };

  const computePercentComplete = (s: typeof stats) => {
    if (!s || s.totalItems === 0) return 0;
    return Math.round((s.completedItems / s.totalItems) * 100);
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
                      disabled={uploadPending}
                      data-testid="button-upload-csv"
                      className="gap-2"
                    >
                      <Upload className="h-4 w-4" />
                      {uploadPending ? "Uploading..." : "Upload CSV"}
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
                {stats && getStatusBadge(computePercentComplete(stats))}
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
                    {stats.completedItems} of {stats.totalItems} items completed ({computePercentComplete(stats).toFixed(0)}%)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Progress value={computePercentComplete(stats)} data-testid="progress-completion" />
                </CardContent>
              </Card>
            )}
          </div>

          <Tabs defaultValue={tabs[0]?._id} className="w-full" data-testid="tabs-checklist">
            <TabsList className="mb-4" data-testid="tabs-list">
              {tabs.map((tab) => (
                <TabsTrigger key={tab._id} value={tab._id} data-testid={`tab-${tab._id}`}>
                  {tab.name}
                </TabsTrigger>
              ))}
            </TabsList>

            {tabs.map((tab) => (
              <TabsContent key={tab._id} value={tab._id} data-testid={`tab-content-${tab._id}`}>
                <Card>
                  <CardHeader>
                    <CardTitle>{tab.name}</CardTitle>
                    {tab.description && <CardDescription>{tab.description}</CardDescription>}
                  </CardHeader>
                  <CardContent>
                    {tab.sections.map((section) => (
                      <div key={section._id} className="mb-8" data-testid={`section-${section._id}`}>
                        <div className="flex items-center justify-between mb-2">
                          <h3 className="text-lg font-semibold" data-testid={`heading-section-${section._id}`}>
                            {section.name}
                          </h3>
                          {editMode && (
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditSection(section, tab._id)}
                                data-testid={`button-edit-section-${section._id}`}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleDeleteSection(section)}
                                data-testid={`button-delete-section-${section._id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          )}
                        </div>
                        {section.description && (
                          <p className="text-sm text-muted-foreground mb-4" data-testid={`description-section-${section._id}`}>
                            {section.description}
                          </p>
                        )}

                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse" data-testid={`table-section-${section._id}`}>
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
                                  const isCompleted = item.completed;
                                  return (
                                    <tr key={item._id} className="border-b hover-elevate" data-testid={`row-item-${item._id}`}>
                                      <td className="p-3" data-testid={`cell-item-code-${item._id}`}>
                                        {item.itemCode}
                                      </td>
                                      <td className="p-3" data-testid={`cell-content-${item._id}`}>
                                        {item.content}
                                      </td>
                                      <td className="p-3" data-testid={`cell-revision-${item._id}`}>
                                        {item.revisionNumber}
                                      </td>
                                      <td className="p-3" data-testid={`cell-date-${item._id}`}>
                                        {item.date ? format(new Date(item.date), "MM/dd/yyyy") : "-"}
                                      </td>
                                      <td className="p-3 text-center" data-testid={`cell-checkbox-${item._id}`}>
                                        <Checkbox
                                          checked={isCompleted}
                                          onCheckedChange={() => handleCheckboxChange(item._id, isCompleted)}
                                          data-testid={`checkbox-item-${item._id}`}
                                        />
                                      </td>
                                      <td className="p-3" data-testid={`cell-completed-at-${item._id}`}>
                                        {item.completedAt
                                          ? format(new Date(item.completedAt), "MM/dd/yyyy")
                                          : "-"}
                                      </td>
                                      <td className="p-3" data-testid={`cell-recurrent-${item._id}`}>
                                        {item.recurrentTrainingDue
                                          ? format(new Date(item.recurrentTrainingDue), "MM/dd/yyyy")
                                          : "-"}
                                      </td>
                                      {isViewingOtherUser && (
                                        <td className="p-3" data-testid={`cell-completed-by-${item._id}`}>
                                          {item.completedByUserId || "-"}
                                        </td>
                                      )}
                                      {editMode && (
                                        <td className="p-3" data-testid={`cell-actions-${item._id}`}>
                                          <div className="flex gap-2">
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              onClick={() => handleEditItem(item)}
                                              data-testid={`button-edit-item-${item._id}`}
                                            >
                                              <Edit className="h-4 w-4" />
                                            </Button>
                                            <Button
                                              variant="ghost"
                                              size="icon"
                                              onClick={() => handleDeleteItem(item)}
                                              data-testid={`button-delete-item-${item._id}`}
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
                              onClick={() => handleAddItem(section._id)}
                              data-testid={`button-add-item-${section._id}`}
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
                      <Card className="border-dashed" data-testid={`card-add-section-${tab._id}`}>
                        <CardContent className="flex items-center justify-center py-8">
                          <Button
                            variant="ghost"
                            onClick={() => handleAddSection(tab._id)}
                            data-testid={`button-add-section-${tab._id}`}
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
        section={editingSection as any}
        tabId={currentTabId}
        checklistType="repair_station"
      />

      <ChecklistItemEditor
        open={itemEditorOpen}
        onOpenChange={setItemEditorOpen}
        item={editingItem as any}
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
