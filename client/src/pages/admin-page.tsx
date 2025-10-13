import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/status-badge";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Users, 
  Upload, 
  Settings,
  UserPlus,
  FileSearch,
  AlertTriangle,
  Play
} from "lucide-react";

export default function AdminPage() {
  const { toast } = useToast();

  // Fetch processing queue
  const { data: processingQueue = [], isLoading: queueLoading } = useQuery({
    queryKey: ['/api/processing-queue'],
    refetchInterval: 5000, // Auto-refresh every 5 seconds
  });

  // Process task mutation
  const processMutation = useMutation({
    mutationFn: async (taskId: string) => {
      return apiRequest(`/api/process/${taskId}`, {
        method: 'POST',
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/processing-queue'] });
      toast({
        title: "Processing started",
        description: "Document processing has been initiated",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Processing failed",
        description: error.message || "Failed to process document",
        variant: "destructive",
      });
    },
  });

  // Placeholder data for other tabs
  const users = [];
  const fuzzyMatches = [];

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
                <Button data-testid="button-add-user">
                  <UserPlus className="h-4 w-4 mr-2" />
                  Add User
                </Button>
              </div>

              <Card>
                <CardContent className="p-0">
                  {users.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No users to display</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-muted/50 border-b">
                          <tr>
                            <th className="text-left p-4 font-medium">Name</th>
                            <th className="text-left p-4 font-medium">Email</th>
                            <th className="text-left p-4 font-medium">Username</th>
                            <th className="text-left p-4 font-medium">Role</th>
                            <th className="text-left p-4 font-medium">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {users.map((user: any) => (
                            <tr key={user.id} className="hover:bg-muted/30" data-testid={`user-row-${user.id}`}>
                              <td className="p-4">{user.fullName}</td>
                              <td className="p-4 text-muted-foreground">{user.email}</td>
                              <td className="p-4 text-muted-foreground">{user.username}</td>
                              <td className="p-4">
                                <span className="capitalize">{user.role}</span>
                              </td>
                              <td className="p-4">
                                <Button variant="ghost" size="sm" data-testid={`button-edit-user-${user.id}`}>
                                  Edit
                                </Button>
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
                                    onClick={() => processMutation.mutate(task.id)}
                                    disabled={processMutation.isPending}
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
            <TabsContent value="settings" className="mt-6">
              <Card>
                <CardHeader>
                  <CardTitle>System Settings</CardTitle>
                  <CardDescription>Configure system-wide settings and preferences</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-center py-8 text-muted-foreground">
                    <Settings className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>System settings will be configured here</p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
