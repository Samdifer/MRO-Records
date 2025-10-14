import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { FileText, Download, Edit, Eye, Plus } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import type { WorkHistoryForm } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

export default function FormsPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const { data: forms = [], isLoading } = useQuery<WorkHistoryForm[]>({
    queryKey: ["/api/forms"],
  });

  const createFormMutation = useMutation({
    mutationFn: async (): Promise<WorkHistoryForm> => {
      const response = await apiRequest("POST", "/api/forms", {
        userId: user?.id,
        status: "draft",
      });
      return response.json();
    },
    onSuccess: (data: WorkHistoryForm) => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      navigate(`/forms/${data.id}`);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create form",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="py-8 px-4 md:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loading-forms" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-medium mb-2">Work History Forms</h1>
              <p className="text-muted-foreground">
                View and manage your KA-310/TR-1005 work history forms
              </p>
            </div>
            <Button 
              onClick={() => createFormMutation.mutate()}
              disabled={createFormMutation.isPending}
              data-testid="button-create-form"
            >
              {createFormMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Plus className="h-4 w-4 mr-2" />
              )}
              New Form
            </Button>
          </div>

          {forms.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center mb-4">
                  <FileText className="h-10 w-10 text-muted-foreground" />
                </div>
                <h3 className="text-xl font-medium mb-2">No forms yet</h3>
                <p className="text-muted-foreground text-center max-w-md mb-6">
                  Upload a resume to automatically create a work history form, or create one manually
                </p>
                <div className="flex gap-3">
                  <Button 
                    variant="outline" 
                    onClick={() => navigate("/upload")}
                    data-testid="button-upload-resume"
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    Upload Resume
                  </Button>
                  <Button 
                    onClick={() => createFormMutation.mutate()}
                    disabled={createFormMutation.isPending}
                    data-testid="button-create-manual"
                  >
                    {createFormMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4 mr-2" />
                    )}
                    Create Manually
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {forms.map((form) => (
                <Card key={form.id} className="hover-elevate transition-all" data-testid={`form-card-${form.id}`}>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <CardTitle className="text-xl" data-testid={`text-form-name-${form.id}`}>
                          {form.firstName && form.lastName 
                            ? `${form.firstName} ${form.lastName}` 
                            : form.firstName || form.lastName || "Untitled Form"}
                        </CardTitle>
                        <CardDescription>
                          Created: {new Date(form.createdAt).toLocaleDateString()}
                        </CardDescription>
                      </div>
                      <StatusBadge status={form.status} />
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="grid grid-cols-3 gap-4 text-sm flex-1">
                        <div>
                          <p className="text-muted-foreground mb-1">Role</p>
                          <p className="font-medium">
                            {form.roleTitle || "Not specified"}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground mb-1">Certificates</p>
                          <p className="font-medium">
                            {[form.apCertificateNumber && "A&P", form.iaStatus === "yes" && "IA"].filter(Boolean).join(", ") || "None"}
                          </p>
                        </div>
                        <div>
                          <p className="text-muted-foreground mb-1">Status</p>
                          <p className="font-medium capitalize">
                            {form.status}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => navigate(`/forms/${form.id}`)}
                          data-testid={`button-view-${form.id}`}
                        >
                          <Eye className="h-4 w-4 mr-2" />
                          View
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => navigate(`/forms/${form.id}`)}
                          data-testid={`button-edit-${form.id}`}
                        >
                          <Edit className="h-4 w-4 mr-2" />
                          Edit
                        </Button>
                        {form.pdfUrl && (
                          <Button variant="outline" size="sm" data-testid={`button-download-${form.id}`}>
                            <Download className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
