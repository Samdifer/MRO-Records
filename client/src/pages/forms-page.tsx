import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useEffect, useRef } from "react";

export default function FormsPage() {
  const [, navigate] = useLocation();
  const { user, token } = useAuth();
  const forms = useQuery(api.forms.listByUser, token ? { token } : "skip");
  const createForm = useMutation(api.forms.create);
  const hasCreated = useRef(false);

  const isLoading = forms === undefined;

  useEffect(() => {
    if (!isLoading) {
      if (forms.length > 0) {
        navigate(`/forms/${forms[0]._id}`);
      } else if (!hasCreated.current) {
        hasCreated.current = true;
        createForm({ token: token!, status: "draft" }).then((data) => {
          if (data) {
            navigate(`/forms/${data._id}`);
          }
        });
      }
    }
  }, [forms, isLoading, navigate]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loading-forms" />
    </div>
  );
}
