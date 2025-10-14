import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Loader2, Save, ArrowLeft } from "lucide-react";
import { useState, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import type { 
  WorkHistoryForm, 
  EmploymentEntry,
  AirframeExperience,
  PowerplantExperience,
  AvionicsExperience
} from "@shared/schema";

export default function FormEditPage() {
  const { id } = useParams();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");

  const { data: form, isLoading: formLoading } = useQuery<WorkHistoryForm>({
    queryKey: ["/api/forms", id],
    enabled: !!id,
  });

  const { data: employmentEntries = [], isLoading: employmentLoading } = useQuery<EmploymentEntry[]>({
    queryKey: ["/api/employment-entries", id],
    enabled: !!id,
  });

  const { data: airframeEntries = [] } = useQuery<AirframeExperience[]>({
    queryKey: ["/api/airframe-experience", id],
    enabled: !!id,
  });

  const { data: powerplantEntries = [] } = useQuery<PowerplantExperience[]>({
    queryKey: ["/api/powerplant-experience", id],
    enabled: !!id,
  });

  const { data: avionicsEntries = [] } = useQuery<AvionicsExperience[]>({
    queryKey: ["/api/avionics-experience", id],
    enabled: !!id,
  });

  const updateFormMutation = useMutation({
    mutationFn: async (data: Partial<WorkHistoryForm>) => {
      return await apiRequest(`/api/forms/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms", id] });
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save changes",
        variant: "destructive",
      });
      setSaveStatus("idle");
    },
  });

  const debouncedSave = useCallback(
    (() => {
      let timeout: NodeJS.Timeout;
      return (data: Partial<WorkHistoryForm>) => {
        clearTimeout(timeout);
        setSaveStatus("saving");
        timeout = setTimeout(() => {
          updateFormMutation.mutate(data);
        }, 300);
      };
    })(),
    [updateFormMutation]
  );

  const handleFieldChange = (field: keyof WorkHistoryForm, value: any) => {
    debouncedSave({ [field]: value });
  };

  if (formLoading || employmentLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="py-8 px-4 md:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loading-form" />
          </div>
        </main>
      </div>
    );
  }

  if (!form) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <main className="py-8 px-4 md:px-6 lg:px-8">
          <div className="max-w-5xl mx-auto text-center py-12">
            <h2 className="text-2xl font-medium mb-4">Form not found</h2>
            <Button onClick={() => navigate("/forms")} data-testid="button-back">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Forms
            </Button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => navigate("/forms")}
                data-testid="button-back"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back
              </Button>
              <div>
                <h1 className="text-3xl font-medium">Work History Form</h1>
                <p className="text-sm text-muted-foreground mt-1">
                  KA-310 / TR-1005 Format
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {saveStatus === "saving" && (
                <span className="text-sm text-muted-foreground flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </span>
              )}
              {saveStatus === "saved" && (
                <span className="text-sm text-green-600 dark:text-green-400 flex items-center gap-2">
                  <Save className="h-3 w-3" />
                  Saved
                </span>
              )}
            </div>
          </div>

          <Accordion type="multiple" defaultValue={["personal-info"]} className="space-y-4">
            <AccordionItem value="personal-info" className="border rounded-md px-6">
              <AccordionTrigger className="hover:no-underline py-4" data-testid="accordion-personal-info">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                    1
                  </div>
                  <span className="text-lg font-medium">Personal Information</span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label htmlFor="firstName">First Name</Label>
                    <Input
                      id="firstName"
                      defaultValue={form.firstName || ""}
                      onChange={(e) => handleFieldChange("firstName", e.target.value)}
                      data-testid="input-first-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input
                      id="lastName"
                      defaultValue={form.lastName || ""}
                      onChange={(e) => handleFieldChange("lastName", e.target.value)}
                      data-testid="input-last-name"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      defaultValue={form.email || ""}
                      onChange={(e) => handleFieldChange("email", e.target.value)}
                      data-testid="input-email"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="roleTitle">Role/Title</Label>
                    <Input
                      id="roleTitle"
                      defaultValue={form.roleTitle || ""}
                      onChange={(e) => handleFieldChange("roleTitle", e.target.value)}
                      data-testid="input-role-title"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="dateOfHire">Date of Hire</Label>
                    <Input
                      id="dateOfHire"
                      type="date"
                      defaultValue={form.dateOfHire || ""}
                      onChange={(e) => handleFieldChange("dateOfHire", e.target.value)}
                      data-testid="input-date-of-hire"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="apCertificate">A&P Certificate Number</Label>
                    <Input
                      id="apCertificate"
                      defaultValue={form.apCertificateNumber || ""}
                      onChange={(e) => handleFieldChange("apCertificateNumber", e.target.value)}
                      data-testid="input-ap-certificate"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="iaStatus">IA Status</Label>
                    <Select
                      value={form.iaStatus || undefined}
                      onValueChange={(value) => handleFieldChange("iaStatus", value)}
                    >
                      <SelectTrigger id="iaStatus" data-testid="select-ia-status">
                        <SelectValue placeholder="Select IA status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">Yes - Currently Active</SelectItem>
                        <SelectItem value="no">No</SelectItem>
                        <SelectItem value="past_not_current">Past, Not Current</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="employmentScope">Employment Scope</Label>
                    <Textarea
                      id="employmentScope"
                      defaultValue={form.employmentScope || ""}
                      onChange={(e) => handleFieldChange("employmentScope", e.target.value)}
                      placeholder="Describe your employment scope and responsibilities..."
                      rows={3}
                      data-testid="textarea-employment-scope"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="additionalDuties">Additional Duties</Label>
                    <Textarea
                      id="additionalDuties"
                      defaultValue={form.additionalDuties || ""}
                      onChange={(e) => handleFieldChange("additionalDuties", e.target.value)}
                      placeholder="List any additional duties or responsibilities..."
                      rows={3}
                      data-testid="textarea-additional-duties"
                    />
                  </div>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="employment-history" className="border rounded-md px-6">
              <AccordionTrigger className="hover:no-underline py-4" data-testid="accordion-employment-history">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                    2
                  </div>
                  <span className="text-lg font-medium">Employment History</span>
                  <span className="text-sm text-muted-foreground">
                    ({employmentEntries.length} entries)
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-6">
                <p className="text-muted-foreground">Employment entries will be implemented next...</p>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </main>
    </div>
  );
}
