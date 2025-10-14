import { useQuery, useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import type { WorkHistoryForm } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useEffect } from "react";

export default function FormsPage() {
  const [, navigate] = useLocation();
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
  });

  useEffect(() => {
    if (!isLoading) {
      if (forms.length > 0) {
        navigate(`/forms/${forms[0].id}`);
      } else if (!createFormMutation.isPending) {
        createFormMutation.mutate();
      }
    }
  }, [forms, isLoading, navigate, createFormMutation]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loading-forms" />
    </div>
  );
}
