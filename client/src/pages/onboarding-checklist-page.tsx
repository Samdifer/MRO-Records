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
import { useQuery, useMutation, useAction, useConvex } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useParams, useLocation } from "wouter";
import { Loader2, CheckCircle2, XCircle, AlertCircle, ArrowLeft, Edit, Trash2, Plus, Settings, Download, Upload } from "lucide-react";
import { format } from "date-fns";
import { useState, useRef, useEffect } from "react";
import { ChecklistSectionEditor } from "@/components/checklist-section-editor";
import { ChecklistItemEditor } from "@/components/checklist-item-editor";

type ChecklistTab = {
  _id: string;
  checklistType: "maintenance_pp" | "onboarding" | "repair_station";
  name: string;
  description: string | null;
  order: number;
  _creationTime: number;
};

type ChecklistSection = {
  _id: string;
  tabId: string;
  name: string;
  description: string | null;
  order: number;
  _creationTime: number;
};

type ChecklistItem = {
  _id: string;
  sectionId: string;
  itemCode: string | null;
  content: string;
  revisionNumber: string | null;
  date: number | null;
  rescinded: boolean | null;
  adminOnly: boolean | null;
  order: number;
  _creationTime: number;
};

type ChecklistItemWithCompletion = ChecklistItem & {
  completed: boolean;
  completedAt?: number | null;
  completedByUserId?: string | null;
  recurrentTrainingDue?: number | null;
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
};

type TargetUser = {
  _id: string;
  fullName: string;
  email: string;
  role: string;
};

export default function OnboardingChecklistPage() {
  const { userId: userIdParam } = useParams();
  const [, navigate] = useLocation();
  const { user, token } = useAuth();
  const { toast } = useToast();
  const convex = useConvex();
  const uploadCsv = useMutation(api.checklists.uploadCsv);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isAdmin = user?.role === "admin";

  // If no userId in URL, use current user's ID
  const targetUserId = userIdParam || (user?._id as string | undefined);
  const isViewingOwnChecklist = !userIdParam || userIdParam === (user?._id as string);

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

  // Fetch the target user's information (only if viewing another user as admin)
  // TODO: Migrate to a Convex query if a getUserById query becomes available
  const [targetUser, setTargetUser] = useState<TargetUser | null>(null);
  const [userLoading, setUserLoading] = useState(false);
  const listUsersAction = useAction((api.admin as any).listUsers);

  useEffect(() => {
    if (targetUserId && !isViewingOwnChecklist && isAdmin && token) {
      setUserLoading(true);
      listUsersAction({ token }).then((users: any[]) => {
        const found = users.find((u: any) => u._id === targetUserId);
        if (found) setTargetUser(found);
        setUserLoading(false);
      }).catch(() => setUserLoading(false));
    }
  }, [targetUserId, isViewingOwnChecklist, isAdmin, token]);

  // Fetch checklist tabs with completions for the target user
  const tabsRaw = useQuery(
    api.checklists.getAll,
    token && targetUserId
      ? { token, checklistType: "onboarding" as const, userId: targetUserId as any }
      : "skip"
  );
  const tabs = tabsRaw ?? [];
  const tabsLoading = tabsRaw === undefined;

  // Fetch stats
  const statsRaw = useQuery(
    api.checklists.getStatsByType,
    token ? { token, checklistType: "onboarding" as const } : "skip"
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
        ...(targetUserId && !isViewingOwnChecklist ? { targetUserId: targetUserId as any } : {}),
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update completion status",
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
      const csvString = await convex.query(api.checklists.downloadTemplate, { token, checklistType: "onboarding" });
      const blob = new Blob([csvString], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = "onboarding_checklist_template.csv";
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
          const data = await uploadCsv({ token, checklistType: "onboarding", csvData });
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

  // Only block access if user is trying to view another user's checklist without being admin
  if (!isViewingOwnChecklist && !isAdmin) {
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
                  You can only view your own onboarding checklist.
                </p>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    );
  }

  // Show loading state until we have a target user ID and data is loaded
  if (!targetUserId || userLoading || tabsLoading || statsLoading) {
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

  const completedItems = stats?.completedItems || 0;
  const totalItems = stats?.totalItems || 0;
  const percentComplete = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex items-center gap-4">
            {!isViewingOwnChecklist && (
              <Button 
                variant="ghost" 
                size="icon"
                onClick={() => navigate("/admin")}
                data-testid="button-back-to-admin"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
            )}
            <div className="flex-1 flex items-start justify-between gap-4">
              <div>
                <h1 className="text-3xl font-medium mb-2" data-testid="heading-onboarding-checklist">
                  {isViewingOwnChecklist ? "My Onboarding Checklist" : "Onboarding Checklist"}
                </h1>
                {!isViewingOwnChecklist && (
                  <>
                    <p className="text-muted-foreground">
                      Employee: <span className="font-medium" data-testid="text-employee-name">{targetUser?.fullName}</span>
                    </p>
                    <p className="text-sm text-muted-foreground">{targetUser?.email}</p>
                  </>
                )}
              </div>
              <div className="flex items-center gap-3">
                {isAdmin && editMode && (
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
                {isAdmin && (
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
          </div>

          {!isViewingOwnChecklist && (
            <Card className="bg-muted/30 border-muted">
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <AlertCircle className="h-5 w-5 text-primary" />
                  <p className="text-sm text-muted-foreground">
                    <strong>Admin View:</strong> You are viewing another employee's onboarding checklist.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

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
            <Tabs defaultValue={tabs[0]?._id} className="space-y-6">
              <TabsList className="inline-flex" data-testid="tabs-onboarding-checklist">
                {tabs.map((tab) => (
                  <TabsTrigger
                    key={tab._id}
                    value={tab._id}
                    data-testid={`tab-trigger-${tab.name.toLowerCase().replace(/\s+/g, '-')}`}
                  >
                    {tab.name}
                  </TabsTrigger>
                ))}
              </TabsList>

              {tabs.map((tab) => (
                <TabsContent key={tab._id} value={tab._id} className="space-y-6">
                  {tab.description && (
                    <Card className="bg-muted/50 border-muted">
                      <CardContent className="pt-6">
                        <p className="text-sm text-muted-foreground">{tab.description}</p>
                      </CardContent>
                    </Card>
                  )}

                  {tab.sections.map((section) => (
                    <Card key={section._id}>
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
                          {editMode && isAdmin && (
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleEditSection(section, tab._id)}
                                data-testid={`button-edit-section-${section._id}`}
                                className="gap-2"
                              >
                                <Edit className="h-4 w-4" />
                                Edit
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleDeleteSection(section)}
                                data-testid={`button-delete-section-${section._id}`}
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
                                <TableHead className="w-40">Completed By</TableHead>
                                {editMode && isAdmin && (
                                  <TableHead className="w-32">Actions</TableHead>
                                )}
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {section.items.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={editMode && isAdmin ? 8 : 7} className="text-center text-muted-foreground py-8">
                                    No items in this section
                                  </TableCell>
                                </TableRow>
                              ) : (
                                section.items.map((item) => (
                                  <TableRow key={item._id} data-testid={`row-item-${item.itemCode}`}>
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
                                        disabled={togglePending || (!isViewingOwnChecklist && !isAdmin)}
                                        onCheckedChange={(checked) => {
                                          handleToggleCompletion(item._id, checked as boolean);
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
                                    {editMode && isAdmin && (
                                      <TableCell>
                                        <div className="flex items-center gap-1">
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
                                      </TableCell>
                                    )}
                                  </TableRow>
                                ))
                              )}
                            </TableBody>
                          </Table>
                        </div>
                        {editMode && isAdmin && (
                          <div className="mt-4 pt-4 border-t">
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
                      </CardContent>
                    </Card>
                  ))}
                  
                  {editMode && isAdmin && (
                    <Card className="border-dashed">
                      <CardContent className="pt-6">
                        <Button
                          variant="outline"
                          onClick={() => handleAddSection(tab._id)}
                          data-testid={`button-add-section-${tab._id}`}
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
        section={editingSection as any}
        tabId={currentTabId}
        checklistType="onboarding"
      />

      {/* Item Editor Dialog */}
      <ChecklistItemEditor
        open={itemEditorOpen}
        onOpenChange={setItemEditorOpen}
        item={editingItem as any}
        sectionId={currentSectionId}
        checklistType="onboarding"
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
              {deletePending ? (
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
