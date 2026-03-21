import { useState, useEffect } from "react";
import { AppHeader } from "@/components/app-header";
import { BulkUserUpload } from "@/components/bulk-user-upload";
import { AdminPasswordResetDialog } from "@/components/AdminPasswordResetDialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/status-badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { 
  Users, 
  Upload, 
  Settings,
  UserPlus,
  FileSearch,
  AlertTriangle,
  Play,
  Pencil,
  Trash2,
  Shield,
  User as UserIcon,
  Key,
  CheckSquare
} from "lucide-react";
import { useLocation, Link } from "wouter";

type User = {
  id: string;
  _id?: string;
  fullName: string;
  email: string;
  role: "admin" | "user";
  roleTitle?: string | null;
  technicianLevel?: string | null;
  employeeNumber?: string | null;
  dateOfHire?: string | null;
  baseOfOperations?: string | null;
  billable?: boolean | null;
  createdAt?: string;
  _creationTime?: number;
};

type AiPrompt = {
  id: string;
  promptType: "resume" | "training";
  promptContent: string;
  isActive: boolean;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

function AIPromptsSettings() {
  const { toast } = useToast();
  const { token } = useAuth();
  const [resumeContent, setResumeContent] = useState("");
  const [trainingContent, setTrainingContent] = useState("");
  const [originalResumeContent, setOriginalResumeContent] = useState("");
  const [originalTrainingContent, setOriginalTrainingContent] = useState("");
  const [isInitialized, setIsInitialized] = useState(false);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetType, setResetType] = useState<"resume" | "training" | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [prompts, setPrompts] = useState<AiPrompt[]>([]);
  const [savePending, setSavePending] = useState(false);

  const getAiPromptsAction = useAction((api.admin as any).getAiPrompts);
  const updateAiPromptAction = useAction((api.admin as any).updateAiPrompt);

  // Fetch prompts via action
  useEffect(() => {
    if (token) {
      getAiPromptsAction({ token }).then((result: any) => {
        setPrompts(result || []);
        setIsLoading(false);
      }).catch(() => setIsLoading(false));
    }
  }, [token]);

  // Set initial content when prompts load - store original values only once
  useEffect(() => {
    if (prompts.length > 0 && !isInitialized) {
      const resumePrompt = prompts.find(p => p.promptType === "resume");
      const trainingPrompt = prompts.find(p => p.promptType === "training");
      if (resumePrompt) {
        setResumeContent(resumePrompt.promptContent);
        setOriginalResumeContent(resumePrompt.promptContent);
      }
      if (trainingPrompt) {
        setTrainingContent(trainingPrompt.promptContent);
        setOriginalTrainingContent(trainingPrompt.promptContent);
      }
      setIsInitialized(true);
    }
  }, [prompts, isInitialized]);

  const handleSave = async (type: "resume" | "training") => {
    if (!token) return;
    const content = type === "resume" ? resumeContent : trainingContent;
    setSavePending(true);
    try {
      await updateAiPromptAction({ token, promptType: type, promptContent: content });
      toast({
        title: "Success",
        description: `${type === "resume" ? "Resume" : "Training"} prompt updated successfully`,
      });
      // Refresh prompts
      const result = await getAiPromptsAction({ token });
      setPrompts(result || []);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to update prompt",
        variant: "destructive",
      });
    } finally {
      setSavePending(false);
    }
  };

  const handleReset = (type: "resume" | "training") => {
    if (type === "resume") {
      setResumeContent(originalResumeContent);
    } else {
      setTrainingContent(originalTrainingContent);
    }
    toast({
      title: "Reset",
      description: `${type === "resume" ? "Resume" : "Training"} prompt reset to saved version`,
    });
  };

  const resumePrompt = prompts.find(p => p.promptType === "resume");
  const trainingPrompt = prompts.find(p => p.promptType === "training");

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="text-center text-muted-foreground">Loading prompts...</div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>AI Prompts Management</CardTitle>
          <CardDescription>
            Configure AI prompts used for resume and training document processing
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Resume Prompt Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-medium">Resume Processing Prompt</h3>
                <p className="text-sm text-muted-foreground">
                  Prompt used to extract data from aviation maintenance technician resumes
                </p>
              </div>
              {resumePrompt && (
                <p className="text-xs text-muted-foreground">
                  Last updated: {new Date(resumePrompt.updatedAt).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="resume-prompt">Prompt Content</Label>
              <Textarea
                id="resume-prompt"
                value={resumeContent}
                onChange={(e) => setResumeContent(e.target.value)}
                className="min-h-[200px] font-mono text-sm"
                data-testid="textarea-resume-prompt"
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => handleSave("resume")}
                disabled={savePending}
                data-testid="button-save-resume-prompt"
              >
                {savePending ? "Saving..." : "Save Changes"}
              </Button>
              <Button
                variant="outline"
                onClick={() => handleReset("resume")}
                data-testid="button-reset-resume-prompt"
              >
                Reset
              </Button>
            </div>
          </div>

          <div className="border-t pt-6" />

          {/* Training Prompt Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-medium">Training Document Processing Prompt</h3>
                <p className="text-sm text-muted-foreground">
                  Prompt used to analyze and map training documentation to checklists
                </p>
              </div>
              {trainingPrompt && (
                <p className="text-xs text-muted-foreground">
                  Last updated: {new Date(trainingPrompt.updatedAt).toLocaleDateString()}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="training-prompt">Prompt Content</Label>
              <Textarea
                id="training-prompt"
                value={trainingContent}
                onChange={(e) => setTrainingContent(e.target.value)}
                className="min-h-[200px] font-mono text-sm"
                data-testid="textarea-training-prompt"
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => handleSave("training")}
                disabled={savePending}
                data-testid="button-save-training-prompt"
              >
                {savePending ? "Saving..." : "Save Changes"}
              </Button>
              <Button
                variant="outline"
                onClick={() => handleReset("training")}
                data-testid="button-reset-training-prompt"
              >
                Reset
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

export default function AdminPage() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [bulkUploadOpen, setBulkUploadOpen] = useState(false);
  const [passwordResetDialogOpen, setPasswordResetDialogOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  
  // Bulk action states
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [bulkDeleteDialogOpen, setBulkDeleteDialogOpen] = useState(false);
  const [bulkJobTitleDialogOpen, setBulkJobTitleDialogOpen] = useState(false);
  const [bulkLevelDialogOpen, setBulkLevelDialogOpen] = useState(false);
  const [bulkBillableDialogOpen, setBulkBillableDialogOpen] = useState(false);
  const [bulkJobTitle, setBulkJobTitle] = useState("");
  const [bulkTechnicianLevel, setBulkTechnicianLevel] = useState("");
  const [bulkBillable, setBulkBillable] = useState<boolean>(true);
  
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "user" as "admin" | "user",
    roleTitle: "",
    technicianLevel: "",
    employeeNumber: "",
    dateOfHire: "",
    baseOfOperations: "",
    billable: true
  });

  // Redirect non-admin users (using useEffect to avoid React render violations)
  useEffect(() => {
    if (user && user.role !== "admin") {
      setLocation("/");
    }
  }, [user, setLocation]);

  // Show loading state while checking permissions
  if (!user || user.role !== "admin") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Shield className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground">Checking permissions...</p>
        </div>
      </div>
    );
  }

  // Admin actions
  const listUsersAction = useAction((api.admin as any).listUsers);
  const createUserAction = useAction((api.admin as any).createUser);
  const updateUserAction = useAction((api.admin as any).updateUser);
  const deleteUserAction = useAction((api.admin as any).deleteUser);
  const bulkDeleteAction = useAction((api.admin as any).bulkDeleteUsers);

  // State for users list and processing queue
  const [users, setUsers] = useState<User[]>([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [processingQueue, setProcessingQueue] = useState<any[]>([]);
  const [queueLoading, setQueueLoading] = useState(true);
  const [createPending, setCreatePending] = useState(false);
  const [updatePending, setUpdatePending] = useState(false);
  const [deletePending, setDeletePending] = useState(false);
  const [bulkDeletePending, setBulkDeletePending] = useState(false);
  const [bulkUpdatePending, setBulkUpdatePending] = useState(false);
  const [processPending, setProcessPending] = useState(false);

  const { token } = useAuth();

  // Fetch users via action
  const refreshUsers = async () => {
    if (!token) return;
    try {
      const result = await listUsersAction({ token });
      setUsers(((result || []) as any[]).map((u: any) => ({ ...u, id: u._id || u.id })) as User[]);
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (token) {
      setUsersLoading(true);
      listUsersAction({ token }).then((result: any) => {
        setUsers(((result || []) as any[]).map((u: any) => ({ ...u, id: u._id || u.id })) as User[]);
        setUsersLoading(false);
      }).catch(() => setUsersLoading(false));
    }
  }, [token]);

  const getProcessingQueueAction = useAction((api.admin as any).getProcessingQueue);
  const processTaskAction = useAction((api.admin as any).processTask);

  useEffect(() => {
    if (!token) return;
    const fetchQueue = async () => {
      try {
        const data = await getProcessingQueueAction({ token });
        setProcessingQueue(data || []);
      } catch { /* ignore */ }
      setQueueLoading(false);
    };
    fetchQueue();
    const interval = setInterval(fetchQueue, 5000);
    return () => clearInterval(interval);
  }, [token]);

  const handleAddUser = () => {
    setFormData({ 
      fullName: "", 
      email: "", 
      password: "", 
      role: "user",
      roleTitle: "NONE",
      technicianLevel: "NONE",
      employeeNumber: "",
      dateOfHire: "",
      baseOfOperations: "NONE",
      billable: true
    });
    setAddDialogOpen(true);
  };

  const handleEditUser = (user: User) => {
    setSelectedUser(user);
    setFormData({ 
      fullName: user.fullName, 
      email: user.email, 
      password: "", 
      role: user.role,
      roleTitle: user.roleTitle || "NONE",
      technicianLevel: user.technicianLevel || "NONE",
      employeeNumber: user.employeeNumber || "",
      dateOfHire: user.dateOfHire || "",
      baseOfOperations: user.baseOfOperations || "NONE",
      billable: user.billable ?? true
    });
    setEditDialogOpen(true);
  };

  const handleDeleteUser = (user: User) => {
    setSelectedUser(user);
    setDeleteDialogOpen(true);
  };

  // Bulk action handlers
  const handleToggleUser = (userId: string) => {
    setSelectedUserIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(userId)) {
        newSet.delete(userId);
      } else {
        newSet.add(userId);
      }
      return newSet;
    });
  };

  const handleToggleAll = (checked: boolean) => {
    if (checked) {
      // Select all users except the current user
      const allUserIds = new Set(users.filter(u => u.id !== user?._id).map(u => u.id));
      setSelectedUserIds(allUserIds);
    } else {
      setSelectedUserIds(new Set());
    }
  };

  const handleBulkDelete = async () => {
    if (!token) return;
    const userIds = Array.from(selectedUserIds) as any[];
    setBulkDeletePending(true);
    try {
      await bulkDeleteAction({ token, userIds });
      await refreshUsers();
      setSelectedUserIds(new Set());
      setBulkDeleteDialogOpen(false);
      toast({
        title: "Users deleted",
        description: `Successfully deleted ${userIds.length} user(s).`,
      });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setBulkDeletePending(false);
    }
  };

  // TODO: Migrate bulk update to Convex action when available (bulkUpdateUsers not yet in Convex)
  const handleBulkJobTitleChange = async () => {
    if (!bulkJobTitle || bulkJobTitle === "NONE" || !token) {
      toast({ title: "Validation error", description: "Please select a job title", variant: "destructive" });
      return;
    }
    const userIds = Array.from(selectedUserIds) as any[];
    setBulkUpdatePending(true);
    try {
      // Update each user individually since no bulk update action exists
      for (const userId of userIds) {
        await updateUserAction({ token, id: userId, roleTitle: bulkJobTitle });
      }
      await refreshUsers();
      setSelectedUserIds(new Set());
      setBulkJobTitleDialogOpen(false);
      setBulkJobTitle("");
      toast({ title: "Users updated", description: `Successfully updated ${userIds.length} user(s).` });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setBulkUpdatePending(false);
    }
  };

  const handleBulkLevelChange = async () => {
    if (!bulkTechnicianLevel || bulkTechnicianLevel === "NONE" || !token) {
      toast({ title: "Validation error", description: "Please select a technician level", variant: "destructive" });
      return;
    }
    const userIds = Array.from(selectedUserIds) as any[];
    setBulkUpdatePending(true);
    try {
      for (const userId of userIds) {
        await updateUserAction({ token, id: userId, technicianLevel: bulkTechnicianLevel });
      }
      await refreshUsers();
      setSelectedUserIds(new Set());
      setBulkLevelDialogOpen(false);
      setBulkTechnicianLevel("");
      toast({ title: "Users updated", description: `Successfully updated ${userIds.length} user(s).` });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setBulkUpdatePending(false);
    }
  };

  const handleBulkBillableChange = async () => {
    if (!token) return;
    const userIds = Array.from(selectedUserIds) as any[];
    setBulkUpdatePending(true);
    try {
      for (const userId of userIds) {
        await updateUserAction({ token, id: userId, billable: bulkBillable });
      }
      await refreshUsers();
      setSelectedUserIds(new Set());
      setBulkBillableDialogOpen(false);
      setBulkBillable(true);
      toast({ title: "Users updated", description: `Successfully updated ${userIds.length} user(s).` });
    } catch (error: any) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
      setBulkUpdatePending(false);
    }
  };

  const handleCreateSubmit = async () => {
    if (!formData.fullName || !formData.email || !formData.password || !token) {
      toast({
        title: "Validation error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    setCreatePending(true);
    try {
      await createUserAction({
        token,
        fullName: formData.fullName,
        email: formData.email,
        password: formData.password,
        role: formData.role,
        roleTitle: formData.roleTitle === "NONE" ? undefined : (formData.roleTitle || undefined),
        technicianLevel: formData.technicianLevel === "NONE" ? undefined : (formData.technicianLevel || undefined),
        employeeNumber: formData.employeeNumber || undefined,
        dateOfHire: formData.dateOfHire || undefined,
        baseOfOperations: formData.baseOfOperations === "NONE" ? undefined : (formData.baseOfOperations || undefined),
        billable: formData.billable,
      });
      await refreshUsers();
      setAddDialogOpen(false);
      setFormData({
        fullName: "",
        email: "",
        password: "",
        role: "user",
        roleTitle: "",
        technicianLevel: "",
        employeeNumber: "",
        dateOfHire: "",
        baseOfOperations: "",
        billable: true,
      });
      toast({
        title: "User created",
        description: "New user has been added successfully.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setCreatePending(false);
    }
  };

  const handleEditSubmit = async () => {
    if (!selectedUser || !formData.fullName || !formData.email || !token) {
      toast({
        title: "Validation error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    setUpdatePending(true);
    try {
      const args: any = {
        token,
        id: selectedUser.id as any,
        fullName: formData.fullName,
        email: formData.email,
        role: formData.role,
        roleTitle: formData.roleTitle === "NONE" ? undefined : (formData.roleTitle || undefined),
        technicianLevel: formData.technicianLevel === "NONE" ? undefined : (formData.technicianLevel || undefined),
        employeeNumber: formData.employeeNumber || undefined,
        dateOfHire: formData.dateOfHire || undefined,
        baseOfOperations: formData.baseOfOperations === "NONE" ? undefined : (formData.baseOfOperations || undefined),
        billable: formData.billable,
      };
      if (formData.password) {
        args.password = formData.password;
      }
      await updateUserAction(args);
      await refreshUsers();
      setEditDialogOpen(false);
      setSelectedUser(null);
      toast({
        title: "User updated",
        description: "User information has been updated successfully.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUpdatePending(false);
    }
  };

  // Placeholder data for fuzzy matches
  const fuzzyMatches: any[] = [];

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div>
            <h1 className="text-3xl font-medium mb-2">Admin Panel</h1>
            <p className="text-muted-foreground">
              User management, batch processing, and system settings
            </p>
          </div>

          <Tabs defaultValue="users" className="w-full">
            <TabsList>
              <TabsTrigger value="users" data-testid="tab-users">
                <Users className="h-4 w-4 mr-2" />
                Users
              </TabsTrigger>
              <TabsTrigger value="processing" data-testid="tab-processing">
                <Upload className="h-4 w-4 mr-2" />
                Processing Queue
              </TabsTrigger>
              <TabsTrigger value="fuzzy-matches" data-testid="tab-fuzzy-matches">
                <FileSearch className="h-4 w-4 mr-2" />
                Fuzzy Matches
              </TabsTrigger>
              <TabsTrigger value="settings" data-testid="tab-settings">
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </TabsTrigger>
            </TabsList>

            {/* Users Tab */}
            <TabsContent value="users" className="mt-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-medium">User Management</h3>
                  <p className="text-sm text-muted-foreground">Manage system users and permissions</p>
                </div>
                <div className="flex gap-2">
                  <Button onClick={() => setBulkUploadOpen(true)} variant="outline" data-testid="button-bulk-upload">
                    <Upload className="h-4 w-4 mr-2" />
                    Bulk Upload
                  </Button>
                  <Button onClick={handleAddUser} data-testid="button-add-user">
                    <UserPlus className="h-4 w-4 mr-2" />
                    Add User
                  </Button>
                </div>
              </div>

              {/* Bulk Action Toolbar */}
              {selectedUserIds.size > 0 && (
                <Card className="border-primary/50 bg-primary/5">
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <Badge variant="default" className="px-3 py-1">
                          {selectedUserIds.size} user(s) selected
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedUserIds(new Set())}
                          data-testid="button-clear-selection"
                        >
                          Clear selection
                        </Button>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setBulkJobTitleDialogOpen(true)}
                          data-testid="button-bulk-job-title"
                        >
                          <Pencil className="h-4 w-4 mr-2" />
                          Change Job Title
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setBulkLevelDialogOpen(true)}
                          data-testid="button-bulk-level"
                        >
                          <Pencil className="h-4 w-4 mr-2" />
                          Change Level
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setBulkBillableDialogOpen(true)}
                          data-testid="button-bulk-billable"
                        >
                          <Pencil className="h-4 w-4 mr-2" />
                          Change Billable Status
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => setBulkDeleteDialogOpen(true)}
                          data-testid="button-bulk-delete"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete Users
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardContent className="p-0">
                  {usersLoading ? (
                    <div className="text-center py-12 text-muted-foreground">
                      Loading users...
                    </div>
                  ) : users.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No users to display</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted/50 border-b">
                          <tr>
                            <th className="p-4 w-12">
                              <Checkbox
                                checked={selectedUserIds.size > 0 && selectedUserIds.size === users.filter(u => u.id !== user?._id).length}
                                onCheckedChange={handleToggleAll}
                                data-testid="checkbox-select-all"
                              />
                            </th>
                            <th className="text-left p-4 font-medium">Name</th>
                            <th className="text-left p-4 font-medium">Email</th>
                            <th className="text-left p-4 font-medium">Role</th>
                            <th className="text-left p-4 font-medium">Job Title</th>
                            <th className="text-left p-4 font-medium">Level</th>
                            <th className="text-left p-4 font-medium">Employee #</th>
                            <th className="text-left p-4 font-medium">Hire Date</th>
                            <th className="text-left p-4 font-medium">Billable</th>
                            <th className="text-right p-4 font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {users.map((u: User) => (
                            <tr key={u.id} className="hover:bg-muted/30" data-testid={`user-row-${u.id}`}>
                              <td className="p-4">
                                <Checkbox
                                  checked={selectedUserIds.has(u.id)}
                                  onCheckedChange={() => handleToggleUser(u.id)}
                                  disabled={u.id === user?._id}
                                  data-testid={`checkbox-user-${u.id}`}
                                />
                              </td>
                              <td className="p-4 font-medium">{u.fullName}</td>
                              <td className="p-4 text-muted-foreground">{u.email}</td>
                              <td className="p-4">
                                <Badge 
                                  variant={u.role === "admin" ? "default" : "secondary"}
                                  className="gap-1"
                                >
                                  {u.role === "admin" ? (
                                    <Shield className="h-3 w-3" />
                                  ) : (
                                    <UserIcon className="h-3 w-3" />
                                  )}
                                  {u.role}
                                </Badge>
                              </td>
                              <td className="p-4 text-sm text-muted-foreground">
                                {u.roleTitle || "—"}
                              </td>
                              <td className="p-4 text-sm text-muted-foreground">
                                {u.technicianLevel || "—"}
                              </td>
                              <td className="p-4 text-sm text-muted-foreground">
                                {u.employeeNumber || "—"}
                              </td>
                              <td className="p-4 text-sm text-muted-foreground">
                                {u.dateOfHire ? new Date(u.dateOfHire).toLocaleDateString() : "—"}
                              </td>
                              <td className="p-4">
                                <Badge 
                                  variant={u.billable ?? true ? "default" : "secondary"}
                                  data-testid={`badge-billable-${u.id}`}
                                >
                                  {u.billable ?? true ? "Billable" : "Non-Billable"}
                                </Badge>
                              </td>
                              <td className="p-4">
                                <div className="flex justify-end gap-2">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    asChild
                                    data-testid={`button-onboarding-${u.id}`}
                                  >
                                    <Link href={`/onboarding/${u.id}`}>
                                      <CheckSquare className="h-4 w-4" />
                                    </Link>
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleEditUser(u)}
                                    data-testid={`button-edit-user-${u.id}`}
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedUser(u);
                                      setPasswordResetDialogOpen(true);
                                    }}
                                    data-testid={`button-reset-password-${u.id}`}
                                  >
                                    <Key className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleDeleteUser(u)}
                                    data-testid={`button-delete-user-${u.id}`}
                                    disabled={u.id === user?._id}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Processing Queue Tab */}
            <TabsContent value="processing" className="mt-6 space-y-4">
              <div>
                <h3 className="text-xl font-medium">Background Processing Queue</h3>
                <p className="text-sm text-muted-foreground">Monitor document processing tasks</p>
              </div>

              <Card>
                <CardContent className="p-0">
                  {processingQueue.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <Upload className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No processing tasks</p>
                      <p className="text-sm mt-1">Uploaded documents will appear here for processing</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted/50 border-b">
                          <tr>
                            <th className="text-left p-4 font-medium">Document</th>
                            <th className="text-left p-4 font-medium">Type</th>
                            <th className="text-left p-4 font-medium">User</th>
                            <th className="text-left p-4 font-medium">Status</th>
                            <th className="text-left p-4 font-medium">Progress</th>
                            <th className="text-left p-4 font-medium">Created</th>
                            <th className="text-left p-4 font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {processingQueue.map((task: any) => (
                            <tr key={task.id} className="hover:bg-muted/30" data-testid={`task-row-${task.id}`}>
                              <td className="p-4 font-medium">{task.documentId}</td>
                              <td className="p-4 capitalize">{task.documentType}</td>
                              <td className="p-4 text-muted-foreground">{task.userId}</td>
                              <td className="p-4">
                                <StatusBadge status={task.status} />
                              </td>
                              <td className="p-4">
                                <div className="flex items-center gap-2">
                                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                                    <div 
                                      className="h-full bg-primary transition-all" 
                                      style={{ width: `${task.progress}%` }}
                                    />
                                  </div>
                                  <span className="text-sm text-muted-foreground">{task.progress}%</span>
                                </div>
                              </td>
                              <td className="p-4 text-sm text-muted-foreground">
                                {new Date(task.createdAt).toLocaleString()}
                              </td>
                              <td className="p-4">
                                {task.status === 'queued' && (
                                  <Button
                                    size="sm"
                                    onClick={async () => {
                                      setProcessPending(true);
                                      try {
                                        await processTaskAction({ token: token!, documentType: task.documentType, documentId: task.id });
                                        toast({ title: "Processing started", description: "Document processing has been initiated" });
                                      } catch (error: any) {
                                        toast({ title: "Processing failed", description: error.message || "Failed to process document", variant: "destructive" });
                                      } finally {
                                        setProcessPending(false);
                                      }
                                    }}
                                    disabled={processPending}
                                    data-testid={`button-process-${task.id}`}
                                  >
                                    <Play className="h-3 w-3 mr-1" />
                                    Process
                                  </Button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Fuzzy Matches Tab */}
            <TabsContent value="fuzzy-matches" className="mt-6 space-y-4">
              <div>
                <h3 className="text-xl font-medium">Fuzzy Name Matches</h3>
                <p className="text-sm text-muted-foreground">Review and resolve ambiguous document matches</p>
              </div>

              <Card>
                <CardContent className="p-0">
                  {fuzzyMatches.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <FileSearch className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No pending matches</p>
                      <p className="text-sm mt-1">Documents requiring manual review will appear here</p>
                    </div>
                  ) : (
                    <div className="space-y-4 p-6">
                      {fuzzyMatches.map((match: any) => (
                        <Card key={match.id} className="border-2 border-warning/20" data-testid={`match-card-${match.id}`}>
                          <CardHeader>
                            <div className="flex items-start justify-between">
                              <div>
                                <CardTitle className="text-lg flex items-center gap-2">
                                  <AlertTriangle className="h-5 w-5 text-warning" />
                                  Document requires review
                                </CardTitle>
                                <CardDescription>{match.filename}</CardDescription>
                              </div>
                              <span className="text-sm font-medium text-warning">
                                {match.matchScore}% match
                              </span>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-4">
                            <div>
                              <p className="text-sm font-medium mb-2">Possible matches:</p>
                              <div className="space-y-2">
                                {match.possibleUsers?.map((user: any) => (
                                  <div key={user.id} className="flex items-center justify-between p-3 rounded-lg border">
                                    <div>
                                      <p className="font-medium">{user.fullName}</p>
                                      <p className="text-sm text-muted-foreground">{user.email}</p>
                                    </div>
                                    <Button size="sm" data-testid={`button-assign-${user.id}`}>
                                      Assign
                                    </Button>
                                  </div>
                                ))}
                              </div>
                            </div>
                            <div className="flex gap-2 pt-2 border-t">
                              <Button variant="outline" size="sm" data-testid={`button-create-new-${match.id}`}>
                                Create New User
                              </Button>
                              <Button variant="ghost" size="sm" data-testid={`button-ignore-${match.id}`}>
                                Ignore
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Settings Tab */}
            <TabsContent value="settings" className="mt-6 space-y-6">
              <AIPromptsSettings />
            </TabsContent>
          </Tabs>
        </div>
      </main>

      {/* Add User Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent data-testid="dialog-add-user">
          <DialogHeader>
            <DialogTitle>Add New User</DialogTitle>
            <DialogDescription>
              Create a new user account with email and password.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="add-fullName">Full Name</Label>
              <Input
                id="add-fullName"
                data-testid="input-fullname"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                placeholder="John Doe"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-email">Email</Label>
              <Input
                id="add-email"
                data-testid="input-email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="john@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-password">Password</Label>
              <Input
                id="add-password"
                data-testid="input-password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Min 8 characters"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="add-role">Role</Label>
              <Select
                value={formData.role}
                onValueChange={(value: "admin" | "user") => setFormData({ ...formData, role: value })}
              >
                <SelectTrigger id="add-role" data-testid="select-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="add-billable"
                data-testid="checkbox-add-billable"
                checked={formData.billable}
                onCheckedChange={(checked) => setFormData({ ...formData, billable: checked as boolean })}
              />
              <Label htmlFor="add-billable" className="text-sm font-normal cursor-pointer">
                Billable
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setAddDialogOpen(false)}
              data-testid="button-cancel-add"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleCreateSubmit}
              data-testid="button-submit-add"
              disabled={createPending}
            >
              {createPending ? "Creating..." : "Create User"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent data-testid="dialog-edit-user" className="max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Edit User</DialogTitle>
            <DialogDescription>
              Update user information. Leave password blank to keep unchanged.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4 overflow-y-auto flex-1">
            <div className="space-y-2">
              <Label htmlFor="edit-fullName">Full Name</Label>
              <Input
                id="edit-fullName"
                data-testid="input-edit-fullname"
                value={formData.fullName}
                onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                data-testid="input-edit-email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-password">New Password (optional)</Label>
              <Input
                id="edit-password"
                data-testid="input-edit-password"
                type="password"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                placeholder="Leave blank to keep current"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-role">Role</Label>
              <Select
                value={formData.role}
                onValueChange={(value: "admin" | "user") => setFormData({ ...formData, role: value })}
              >
                <SelectTrigger id="edit-role" data-testid="select-edit-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="user">User</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="border-t pt-4 mt-4">
              <h4 className="text-sm font-medium mb-4">Employee Information</h4>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-roleTitle">Job Title</Label>
                  <Select
                    value={formData.roleTitle}
                    onValueChange={(value) => setFormData({ ...formData, roleTitle: value })}
                  >
                    <SelectTrigger id="edit-roleTitle" data-testid="select-edit-role-title">
                      <SelectValue placeholder="Select job title" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">None</SelectItem>
                      <SelectItem value="A&P Technician">A&P Technician</SelectItem>
                      <SelectItem value="Lead Technician">Lead Technician</SelectItem>
                      <SelectItem value="Inspector">Inspector</SelectItem>
                      <SelectItem value="RTS Inspector">RTS Inspector</SelectItem>
                      <SelectItem value="General Manager">General Manager</SelectItem>
                      <SelectItem value="Chief Inspector">Chief Inspector</SelectItem>
                      <SelectItem value="Accountable Manager">Accountable Manager</SelectItem>
                      <SelectItem value="Repairman">Repairman</SelectItem>
                      <SelectItem value="Parts Clerk">Parts Clerk</SelectItem>
                      <SelectItem value="Parts Manager">Parts Manager</SelectItem>
                      <SelectItem value="Sales Executive">Sales Executive</SelectItem>
                      <SelectItem value="Sales Manager">Sales Manager</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-technicianLevel">Technician Level</Label>
                  <Select
                    value={formData.technicianLevel}
                    onValueChange={(value) => setFormData({ ...formData, technicianLevel: value })}
                  >
                    <SelectTrigger id="edit-technicianLevel" data-testid="select-edit-technician-level">
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">None</SelectItem>
                      <SelectItem value="Level 1">Level 1</SelectItem>
                      <SelectItem value="Level 2">Level 2</SelectItem>
                      <SelectItem value="Level 3">Level 3</SelectItem>
                      <SelectItem value="Level 4">Level 4</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-employeeNumber">Employee Number</Label>
                  <Input
                    id="edit-employeeNumber"
                    data-testid="input-edit-employee-number"
                    value={formData.employeeNumber}
                    onChange={(e) => setFormData({ ...formData, employeeNumber: e.target.value })}
                    placeholder="e.g., EMP-12345"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-dateOfHire">Date of Hire</Label>
                  <Input
                    id="edit-dateOfHire"
                    data-testid="input-edit-date-of-hire"
                    type="date"
                    value={formData.dateOfHire}
                    onChange={(e) => setFormData({ ...formData, dateOfHire: e.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-baseOfOperations">Base of Operations</Label>
                  <Select
                    value={formData.baseOfOperations}
                    onValueChange={(value) => setFormData({ ...formData, baseOfOperations: value })}
                  >
                    <SelectTrigger id="edit-baseOfOperations" data-testid="select-edit-base-of-operations">
                      <SelectValue placeholder="Select base" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">None</SelectItem>
                      <SelectItem value="SLC">SLC - Salt Lake City</SelectItem>
                      <SelectItem value="BJC">BJC - Broomfield</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="edit-billable"
                    data-testid="checkbox-edit-billable"
                    checked={formData.billable}
                    onCheckedChange={(checked) => setFormData({ ...formData, billable: checked as boolean })}
                  />
                  <Label htmlFor="edit-billable" className="text-sm font-normal cursor-pointer">
                    Billable
                  </Label>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setEditDialogOpen(false)}
              data-testid="button-cancel-edit"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleEditSubmit}
              data-testid="button-submit-edit"
              disabled={updatePending}
            >
              {updatePending ? "Updating..." : "Update User"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent data-testid="dialog-delete-user">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedUser?.fullName}</strong>? 
              This action cannot be undone and will remove all associated data.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (!selectedUser || !token) return;
                setDeletePending(true);
                try {
                  await deleteUserAction({ token, id: selectedUser.id as any });
                  await refreshUsers();
                  setDeleteDialogOpen(false);
                  setSelectedUser(null);
                  toast({ title: "User deleted", description: "User has been removed successfully." });
                } catch (error: any) {
                  toast({ title: "Error", description: error.message, variant: "destructive" });
                } finally {
                  setDeletePending(false);
                }
              }}
              data-testid="button-confirm-delete"
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletePending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk User Upload Dialog */}
      <BulkUserUpload
        open={bulkUploadOpen}
        onOpenChange={setBulkUploadOpen}
        onSuccess={async () => {
          await refreshUsers();
        }}
      />

      {/* Admin Password Reset Dialog */}
      <AdminPasswordResetDialog
        open={passwordResetDialogOpen}
        onOpenChange={setPasswordResetDialogOpen}
        userId={selectedUser?.id || null}
        userName={selectedUser?.fullName || null}
      />

      {/* Bulk Delete Confirmation Dialog */}
      <AlertDialog open={bulkDeleteDialogOpen} onOpenChange={setBulkDeleteDialogOpen}>
        <AlertDialogContent data-testid="dialog-bulk-delete">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Multiple Users</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{selectedUserIds.size} user(s)</strong>? 
              This action cannot be undone and will remove all associated data for these users.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-bulk-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBulkDelete}
              data-testid="button-confirm-bulk-delete"
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {bulkDeletePending ? "Deleting..." : `Delete ${selectedUserIds.size} User(s)`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Job Title Change Dialog */}
      <Dialog open={bulkJobTitleDialogOpen} onOpenChange={setBulkJobTitleDialogOpen}>
        <DialogContent data-testid="dialog-bulk-job-title">
          <DialogHeader>
            <DialogTitle>Change Job Title</DialogTitle>
            <DialogDescription>
              Update the job title for <strong>{selectedUserIds.size} selected user(s)</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="bulk-job-title">Job Title</Label>
              <Select
                value={bulkJobTitle}
                onValueChange={setBulkJobTitle}
              >
                <SelectTrigger id="bulk-job-title" data-testid="select-bulk-job-title">
                  <SelectValue placeholder="Select job title" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">None</SelectItem>
                  <SelectItem value="Aircraft Maintenance Technician">Aircraft Maintenance Technician</SelectItem>
                  <SelectItem value="Lead Aircraft Maintenance Technician">Lead Aircraft Maintenance Technician</SelectItem>
                  <SelectItem value="Senior Aircraft Maintenance Technician">Senior Aircraft Maintenance Technician</SelectItem>
                  <SelectItem value="Avionics Technician">Avionics Technician</SelectItem>
                  <SelectItem value="Lead Avionics Technician">Lead Avionics Technician</SelectItem>
                  <SelectItem value="Aircraft Inspector">Aircraft Inspector</SelectItem>
                  <SelectItem value="Quality Assurance Inspector">Quality Assurance Inspector</SelectItem>
                  <SelectItem value="Maintenance Supervisor">Maintenance Supervisor</SelectItem>
                  <SelectItem value="Maintenance Manager">Maintenance Manager</SelectItem>
                  <SelectItem value="Director of Maintenance">Director of Maintenance</SelectItem>
                  <SelectItem value="Chief Inspector">Chief Inspector</SelectItem>
                  <SelectItem value="Technical Records Specialist">Technical Records Specialist</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setBulkJobTitleDialogOpen(false)}
              data-testid="button-cancel-bulk-job-title"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleBulkJobTitleChange}
              data-testid="button-submit-bulk-job-title"
              disabled={bulkUpdatePending}
            >
              {bulkUpdatePending ? "Updating..." : `Update ${selectedUserIds.size} User(s)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Technician Level Change Dialog */}
      <Dialog open={bulkLevelDialogOpen} onOpenChange={setBulkLevelDialogOpen}>
        <DialogContent data-testid="dialog-bulk-level">
          <DialogHeader>
            <DialogTitle>Change Technician Level</DialogTitle>
            <DialogDescription>
              Update the technician level for <strong>{selectedUserIds.size} selected user(s)</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="bulk-technician-level">Technician Level</Label>
              <Select
                value={bulkTechnicianLevel}
                onValueChange={setBulkTechnicianLevel}
              >
                <SelectTrigger id="bulk-technician-level" data-testid="select-bulk-level">
                  <SelectValue placeholder="Select technician level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">None</SelectItem>
                  <SelectItem value="I">I</SelectItem>
                  <SelectItem value="II">II</SelectItem>
                  <SelectItem value="III">III</SelectItem>
                  <SelectItem value="IV">IV</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setBulkLevelDialogOpen(false)}
              data-testid="button-cancel-bulk-level"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleBulkLevelChange}
              data-testid="button-submit-bulk-level"
              disabled={bulkUpdatePending}
            >
              {bulkUpdatePending ? "Updating..." : `Update ${selectedUserIds.size} User(s)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Billable Status Change Dialog */}
      <Dialog open={bulkBillableDialogOpen} onOpenChange={setBulkBillableDialogOpen}>
        <DialogContent data-testid="dialog-bulk-billable">
          <DialogHeader>
            <DialogTitle>Change Billable Status</DialogTitle>
            <DialogDescription>
              Update the billable status for <strong>{selectedUserIds.size} selected user(s)</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="bulk-billable">Billable Status</Label>
              <Select
                value={bulkBillable ? "true" : "false"}
                onValueChange={(value) => setBulkBillable(value === "true")}
              >
                <SelectTrigger id="bulk-billable" data-testid="select-bulk-billable">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="true">Billable</SelectItem>
                  <SelectItem value="false">Non-Billable</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setBulkBillableDialogOpen(false)}
              data-testid="button-cancel-bulk-billable"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleBulkBillableChange}
              data-testid="button-submit-bulk-billable"
              disabled={bulkUpdatePending}
            >
              {bulkUpdatePending ? "Updating..." : `Update ${selectedUserIds.size} User(s)`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
