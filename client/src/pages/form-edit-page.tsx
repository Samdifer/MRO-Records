import { useParams, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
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
import { Loader2, Save, ArrowLeft, Plus, Trash2, Download } from "lucide-react";
import { useState, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { DurationCalculation } from "@/components/DurationCalculation";
import type { 
  WorkHistoryForm, 
  EmploymentEntry,
  AirframeExperience,
  PowerplantExperience,
  AvionicsExperience
} from "@shared/schema";

type AircraftExperienceEntry = AirframeExperience | PowerplantExperience | AvionicsExperience;

const AIRFRAME_APPLICABLE_EXPERIENCE = {
  sheetMetalRepair: "Sheet Metal Repair",
  engineRuns: "Engine Runs",
  taxi: "Taxi",
  hasFactoryTraining: "Factory Training"
};

const POWERPLANT_APPLICABLE_EXPERIENCE = {
  hotSectionInspection: "Hot Section Inspection",
  hasFactoryTraining: "Factory Training"
};

const AVIONICS_APPLICABLE_EXPERIENCE = {
  far91Checks: "FAR 91.411/413 Checks",
  rvsm: "RVSM",
  installer: "Installer",
  lineMaintenance: "Line Maintenance/Troubleshooting",
  hasFactoryTraining: "Factory Training"
};

function AircraftExperienceSection({ 
  formId, 
  entries, 
  type,
  apiEndpoint,
  form,
  employmentEntries,
  userHireDate
}: { 
  formId: string; 
  entries: AircraftExperienceEntry[];
  type: "airframe" | "powerplant" | "avionics";
  apiEndpoint: string;
  form: WorkHistoryForm;
  employmentEntries: EmploymentEntry[];
  userHireDate?: string | null;
}) {
  const { toast } = useToast();
  const [saveStatus, setSaveStatus] = useState<Record<string, "idle" | "saving" | "saved">>({});
  const [localEntries, setLocalEntries] = useState<Record<string, Partial<AircraftExperienceEntry>>>({});
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<string | null>(null);

  const fieldNames = {
    airframe: { make: "aircraftMake", model: "aircraftModel", series: "aircraftSeries" },
    powerplant: { make: "powerplantMake", model: "powerplantModel", series: "powerplantSeries" },
    avionics: { make: "avionicsMake", model: "avionicsModel", series: "avionicsSeries" },
  };

  const fields = fieldNames[type];
  
  const applicableExperience = type === "airframe" 
    ? AIRFRAME_APPLICABLE_EXPERIENCE 
    : type === "powerplant" 
    ? POWERPLANT_APPLICABLE_EXPERIENCE 
    : AVIONICS_APPLICABLE_EXPERIENCE;

  const createEntryMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", apiEndpoint, {
        formId,
        entryNumber: entries.length + 1,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [apiEndpoint, formId] });
      queryClient.invalidateQueries({ queryKey: ["/api/experience-summary"] });
      queryClient.invalidateQueries({ predicate: (query) => 
        Array.isArray(query.queryKey) && 
        typeof query.queryKey[0] === "string" && 
        (query.queryKey[0].startsWith("/api/dashboard") || 
         query.queryKey[0].startsWith("/api/team-dashboard"))
      });
      toast({
        title: "Success",
        description: `${type.charAt(0).toUpperCase() + type.slice(1)} entry created`,
      });
    },
  });

  const updateEntryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AircraftExperienceEntry> }) => {
      const res = await apiRequest("PATCH", `${apiEndpoint}/${id}`, { ...data, formId });
      return await res.json();
    },
    onSuccess: (updatedEntry: AircraftExperienceEntry, variables) => {
      queryClient.setQueryData([apiEndpoint, formId], (old: AircraftExperienceEntry[] | undefined) => {
        if (!old) return old;
        return old.map(entry => 
          entry.id === updatedEntry.id ? updatedEntry : entry
        );
      });
      queryClient.invalidateQueries({ queryKey: ["/api/experience-summary"] });
      queryClient.invalidateQueries({ predicate: (query) => 
        Array.isArray(query.queryKey) && 
        typeof query.queryKey[0] === "string" && 
        (query.queryKey[0].startsWith("/api/dashboard") || 
         query.queryKey[0].startsWith("/api/team-dashboard"))
      });
      // Don't clear local state - let it persist for smooth typing
      setSaveStatus((prev) => ({ ...prev, [variables.id]: "saved" }));
      setTimeout(() => {
        setSaveStatus((prev) => ({ ...prev, [variables.id]: "idle" }));
      }, 2000);
    },
  });

  const deleteEntryMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `${apiEndpoint}/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [apiEndpoint, formId] });
      queryClient.invalidateQueries({ queryKey: ["/api/experience-summary"] });
      queryClient.invalidateQueries({ predicate: (query) => 
        Array.isArray(query.queryKey) && 
        typeof query.queryKey[0] === "string" && 
        (query.queryKey[0].startsWith("/api/dashboard") || 
         query.queryKey[0].startsWith("/api/team-dashboard"))
      });
      setDeleteDialogOpen(false);
      setEntryToDelete(null);
      toast({
        title: "Success",
        description: `${type.charAt(0).toUpperCase() + type.slice(1)} entry deleted`,
      });
    },
  });

  const handleDeleteClick = (id: string) => {
    setEntryToDelete(id);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (entryToDelete) {
      deleteEntryMutation.mutate(entryToDelete);
    }
  };

  const debouncedSave = useCallback(
    (() => {
      const timeouts: Record<string, NodeJS.Timeout> = {};
      return (id: string, data: Partial<AircraftExperienceEntry>) => {
        setLocalEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...data } }));
        if (timeouts[id]) clearTimeout(timeouts[id]);
        timeouts[id] = setTimeout(() => {
          setSaveStatus((prev) => ({ ...prev, [id]: "saving" }));
          updateEntryMutation.mutate({ id, data });
        }, 300);
      };
    })(),
    [updateEntryMutation]
  );

  const getEffectiveEntry = (entry: AircraftExperienceEntry) => {
    const local = localEntries[entry.id];
    return local ? { ...entry, ...local } : entry;
  };

  return (
    <div className="space-y-6">
      {entries.map((entry) => {
        const effectiveEntry = getEffectiveEntry(entry);
        return (
          <div key={entry.id} className="border rounded-md p-6 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-medium">Entry #{entry.entryNumber}</h4>
              <div className="flex items-center gap-3">
                {saveStatus[entry.id] === "saving" && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Saving...
                  </span>
                )}
                {saveStatus[entry.id] === "saved" && (
                  <span className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                    <Save className="h-3 w-3" />
                    Saved
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeleteClick(entry.id)}
                  disabled={deleteEntryMutation.isPending}
                  data-testid={`button-delete-${entry.id}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Make</Label>
                <Input
                  value={(effectiveEntry as any)[fields.make] || ""}
                  onChange={(e) => debouncedSave(entry.id, { [fields.make]: e.target.value } as any)}
                  placeholder={`Enter ${type} make`}
                  data-testid={`input-make-${entry.id}`}
                />
              </div>

              <div className="space-y-2">
                <Label>Model</Label>
                <Input
                  value={(effectiveEntry as any)[fields.model] || ""}
                  onChange={(e) => debouncedSave(entry.id, { [fields.model]: e.target.value } as any)}
                  placeholder={`Enter ${type} model`}
                  data-testid={`input-model-${entry.id}`}
                />
              </div>

              <div className="space-y-2">
                <Label>Series</Label>
                <Input
                  value={(effectiveEntry as any)[fields.series] || ""}
                  onChange={(e) => debouncedSave(entry.id, { [fields.series]: e.target.value } as any)}
                  placeholder={`Enter ${type} series`}
                  data-testid={`input-series-${entry.id}`}
                />
              </div>

              <div className="space-y-2 md:col-span-3">
                <Label>Applicable Experience</Label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-2">
                  {Object.entries(applicableExperience).map(([key, label]) => (
                    <div key={key} className="flex items-center space-x-2">
                      <Checkbox
                        id={`${entry.id}-${key}`}
                        checked={(effectiveEntry as any)[key] || false}
                        onCheckedChange={(checked) => debouncedSave(entry.id, { [key]: checked as boolean } as any)}
                        data-testid={`checkbox-${key}-${entry.id}`}
                      />
                      <Label htmlFor={`${entry.id}-${key}`} className="cursor-pointer text-sm">
                        {label}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <DurationCalculation
              employmentEntries={employmentEntries}
              currentEmploymentHireDate={userHireDate}
              selectedEmploymentIds={effectiveEntry.selectedEmploymentIds || []}
              includeCurrentEmployment={effectiveEntry.includeCurrentEmployment || false}
              useManualDuration={effectiveEntry.useManualDuration || false}
              manualYears={effectiveEntry.manualYears || 0}
              manualMonths={effectiveEntry.manualMonths || 0}
              onDurationChange={(data) => debouncedSave(entry.id, data as any)}
            />
          </div>
        );
      })}

      <Button
        variant="outline"
        onClick={() => createEntryMutation.mutate()}
        disabled={createEntryMutation.isPending}
        data-testid={`button-add-${type}`}
        className="w-full"
      >
        <Plus className="h-4 w-4 mr-2" />
        Add {type.charAt(0).toUpperCase() + type.slice(1)} Entry
      </Button>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent data-testid="dialog-confirm-delete">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Entry</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this {type} experience entry? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              data-testid="button-confirm-delete"
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EmploymentHistorySection({ formId, entries }: { formId: string; entries: EmploymentEntry[] }) {
  const { toast } = useToast();
  const [saveStatus, setSaveStatus] = useState<Record<string, "idle" | "saving" | "saved">>({});
  const [localEntries, setLocalEntries] = useState<Record<string, Partial<EmploymentEntry>>>({});
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<string | null>(null);

  const createEntryMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/employment-entries", {
        formId,
        entryNumber: entries.length + 1,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employment-entries", formId] });
      queryClient.invalidateQueries({ queryKey: ["/api/experience-summary"] });
      queryClient.invalidateQueries({ predicate: (query) => 
        Array.isArray(query.queryKey) && 
        typeof query.queryKey[0] === "string" && 
        (query.queryKey[0].startsWith("/api/dashboard") || 
         query.queryKey[0].startsWith("/api/team-dashboard"))
      });
      toast({
        title: "Success",
        description: "Employment entry created",
      });
    },
  });

  const updateEntryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<EmploymentEntry> }) => {
      const res = await apiRequest("PATCH", `/api/employment-entries/${id}`, { ...data, formId });
      return await res.json();
    },
    onSuccess: (updatedEntry: EmploymentEntry, variables) => {
      queryClient.setQueryData(["/api/employment-entries", formId], (old: EmploymentEntry[] | undefined) => {
        if (!old) return old;
        return old.map(entry => 
          entry.id === updatedEntry.id ? updatedEntry : entry
        );
      });
      queryClient.invalidateQueries({ queryKey: ["/api/experience-summary"] });
      queryClient.invalidateQueries({ predicate: (query) => 
        Array.isArray(query.queryKey) && 
        typeof query.queryKey[0] === "string" && 
        (query.queryKey[0].startsWith("/api/dashboard") || 
         query.queryKey[0].startsWith("/api/team-dashboard"))
      });
      // Don't clear local state - let it persist for smooth typing
      setSaveStatus((prev) => ({ ...prev, [variables.id]: "saved" }));
      setTimeout(() => {
        setSaveStatus((prev) => ({ ...prev, [variables.id]: "idle" }));
      }, 2000);
    },
  });

  const deleteEntryMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/employment-entries/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employment-entries", formId] });
      queryClient.invalidateQueries({ queryKey: ["/api/experience-summary"] });
      queryClient.invalidateQueries({ predicate: (query) => 
        Array.isArray(query.queryKey) && 
        typeof query.queryKey[0] === "string" && 
        (query.queryKey[0].startsWith("/api/dashboard") || 
         query.queryKey[0].startsWith("/api/team-dashboard"))
      });
      setDeleteDialogOpen(false);
      setEntryToDelete(null);
      toast({
        title: "Success",
        description: "Employment entry deleted",
      });
    },
  });

  const handleDeleteClick = (id: string) => {
    setEntryToDelete(id);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (entryToDelete) {
      deleteEntryMutation.mutate(entryToDelete);
    }
  };

  const debouncedSave = useCallback(
    (() => {
      const timeouts: Record<string, NodeJS.Timeout> = {};
      return (id: string, data: Partial<EmploymentEntry>) => {
        setLocalEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...data } }));
        if (timeouts[id]) clearTimeout(timeouts[id]);
        timeouts[id] = setTimeout(() => {
          setSaveStatus((prev) => ({ ...prev, [id]: "saving" }));
          updateEntryMutation.mutate({ id, data });
        }, 300);
      };
    })(),
    [updateEntryMutation]
  );

  const getEffectiveEntry = (entry: EmploymentEntry) => {
    const local = localEntries[entry.id];
    return local ? { ...entry, ...local } : entry;
  };

  const calculateDuration = (startDate: string | null, endDate: string | null) => {
    if (!startDate) return "";
    const start = new Date(startDate);
    const end = endDate ? new Date(endDate) : new Date();
    const months = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
    const years = Math.floor(months / 12);
    const remainingMonths = months % 12;
    if (years === 0) return `${months} month${months !== 1 ? "s" : ""}`;
    if (remainingMonths === 0) return `${years} year${years !== 1 ? "s" : ""}`;
    return `${years} year${years !== 1 ? "s" : ""}, ${remainingMonths} month${remainingMonths !== 1 ? "s" : ""}`;
  };

  return (
    <div className="space-y-6">
      {entries.map((entry, index) => {
        const effectiveEntry = getEffectiveEntry(entry);
        return (
          <div key={entry.id} className="border rounded-md p-6 space-y-4 relative">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-medium">Entry #{entry.entryNumber}</h4>
              <div className="flex items-center gap-3">
                {saveStatus[entry.id] === "saving" && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Saving...
                  </span>
                )}
                {saveStatus[entry.id] === "saved" && (
                  <span className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                    <Save className="h-3 w-3" />
                    Saved
                  </span>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeleteClick(entry.id)}
                  data-testid={`button-delete-entry-${entry.id}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Company Name</Label>
                <Input
                  value={effectiveEntry.companyName || ""}
                  onChange={(e) => debouncedSave(entry.id, { companyName: e.target.value })}
                  placeholder="Enter company name"
                  data-testid={`input-company-${entry.id}`}
                />
              </div>

              <div className="space-y-2">
                <Label>Position Title</Label>
                <Input
                  value={effectiveEntry.positionTitle || ""}
                  onChange={(e) => debouncedSave(entry.id, { positionTitle: e.target.value })}
                  placeholder="Enter position title"
                  data-testid={`input-position-${entry.id}`}
                />
              </div>

              <div className="space-y-2">
                <Label>Operation Category</Label>
                <Select
                  value={effectiveEntry.operationCategory || undefined}
                  onValueChange={(value) => debouncedSave(entry.id, { operationCategory: value as any })}
                >
                  <SelectTrigger data-testid={`select-operation-${entry.id}`}>
                    <SelectValue placeholder="Select operation category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="part_145_repair_station">Part 145 Repair Station</SelectItem>
                    <SelectItem value="part_135_air_carrier">Part 135 Air Carrier</SelectItem>
                    <SelectItem value="part_121_air_carrier">Part 121 Air Carrier</SelectItem>
                    <SelectItem value="general_aviation">General Aviation</SelectItem>
                    <SelectItem value="corporate_aviation">Corporate Aviation</SelectItem>
                    <SelectItem value="military_aviation">Military Aviation</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Work Address</Label>
                <Input
                  value={effectiveEntry.workAddress || ""}
                  onChange={(e) => debouncedSave(entry.id, { workAddress: e.target.value })}
                  placeholder="Enter work address"
                  data-testid={`input-address-${entry.id}`}
                />
              </div>

              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={effectiveEntry.startDate || ""}
                  onChange={(e) => debouncedSave(entry.id, { startDate: e.target.value })}
                  data-testid={`input-start-date-${entry.id}`}
                />
              </div>

              <div className="space-y-2">
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={effectiveEntry.endDate || ""}
                  onChange={(e) => debouncedSave(entry.id, { endDate: e.target.value })}
                  data-testid={`input-end-date-${entry.id}`}
                />
              </div>

              {(effectiveEntry.startDate || effectiveEntry.endDate) && (
                <div className="space-y-2 flex items-end">
                  <div className="text-sm">
                    <span className="text-muted-foreground">Duration: </span>
                    <span className="font-medium" data-testid={`text-duration-${entry.id}`}>
                      {calculateDuration(effectiveEntry.startDate, effectiveEntry.endDate)}
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-2 md:col-span-2">
                <Label>Responsibilities</Label>
                <Textarea
                  value={effectiveEntry.responsibilities || ""}
                  onChange={(e) => debouncedSave(entry.id, { responsibilities: e.target.value })}
                  placeholder="Describe your responsibilities..."
                  rows={3}
                  data-testid={`textarea-responsibilities-${entry.id}`}
                />
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-4 border-t">
              <Checkbox
                id={`count-aviation-${entry.id}`}
                checked={effectiveEntry.countAsAviationExperience ?? true}
                onCheckedChange={(checked) => 
                  debouncedSave(entry.id, { countAsAviationExperience: checked === true })
                }
                data-testid={`checkbox-aviation-exp-${entry.id}`}
              />
              <Label 
                htmlFor={`count-aviation-${entry.id}`}
                className="text-sm font-normal cursor-pointer"
              >
                Count experience as aviation experience
              </Label>
            </div>
          </div>
        );
      })}

      <Button
        variant="outline"
        onClick={() => createEntryMutation.mutate()}
        disabled={createEntryMutation.isPending}
        data-testid="button-add-employment"
        className="w-full"
      >
        <Plus className="h-4 w-4 mr-2" />
        Add Employment Entry
      </Button>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent data-testid="dialog-confirm-delete-employment">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Employment Entry</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this employment entry? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete-employment">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              data-testid="button-confirm-delete-employment"
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export default function FormEditPage() {
  const { id } = useParams();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [isDownloading, setIsDownloading] = useState(false);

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
      const res = await apiRequest("PATCH", `/api/forms/${id}`, data);
      return await res.json();
    },
    onSuccess: (updatedForm: WorkHistoryForm) => {
      queryClient.setQueryData(["/api/forms", id], updatedForm);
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
        timeout = setTimeout(() => {
          setSaveStatus("saving");
          updateFormMutation.mutate(data);
        }, 300);
      };
    })(),
    [updateFormMutation]
  );

  const handleFieldChange = (field: keyof WorkHistoryForm, value: any) => {
    debouncedSave({ [field]: value });
  };

  const handleDownloadPDF = async () => {
    if (!id) return;
    
    setIsDownloading(true);
    try {
      const response = await fetch(`/api/forms/${id}/download-pdf`, {
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error('Failed to download PDF');
      }

      // Get filename from Content-Disposition header or use default
      const contentDisposition = response.headers.get('Content-Disposition');
      let filename = 'work-history.pdf';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="(.+)"/);
        if (filenameMatch) {
          filename = filenameMatch[1];
        }
      }

      // Download the PDF
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      toast({
        title: "Success",
        description: "PDF downloaded successfully",
      });
    } catch (error) {
      console.error('PDF download error:', error);
      toast({
        title: "Error",
        description: "Failed to download PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDownloading(false);
    }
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
            <Button onClick={() => navigate("/")} data-testid="button-back">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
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
            <div>
              <h1 className="text-3xl font-medium">Work History Form</h1>
              <p className="text-sm text-muted-foreground mt-1">
                KA-310 / TR-1005 Format
              </p>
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
              <Button
                onClick={handleDownloadPDF}
                disabled={isDownloading}
                variant="outline"
                data-testid="button-download-pdf"
              >
                {isDownloading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Downloading...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4 mr-2" />
                    Download PDF
                  </>
                )}
              </Button>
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
                  
                  {/* Admin-managed employee data (read-only) */}
                  <div className="space-y-2">
                    <Label>Job Title</Label>
                    <div className="flex items-center h-9 px-3 rounded-md border border-input bg-muted/50 text-muted-foreground" data-testid="readonly-role-title">
                      {user?.roleTitle || "Not set by admin"}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Technician Level</Label>
                    <div className="flex items-center h-9 px-3 rounded-md border border-input bg-muted/50 text-muted-foreground" data-testid="readonly-technician-level">
                      {user?.technicianLevel || "Not set by admin"}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Employee Number</Label>
                    <div className="flex items-center h-9 px-3 rounded-md border border-input bg-muted/50 text-muted-foreground" data-testid="readonly-employee-number">
                      {user?.employeeNumber || "Not set by admin"}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Date of Hire</Label>
                    <div className="flex items-center h-9 px-3 rounded-md border border-input bg-muted/50 text-muted-foreground" data-testid="readonly-date-of-hire">
                      {user?.dateOfHire ? new Date(user.dateOfHire).toLocaleDateString() : "Not set by admin"}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Base of Operations</Label>
                    <div className="flex items-center h-9 px-3 rounded-md border border-input bg-muted/50 text-muted-foreground" data-testid="readonly-base-of-operations">
                      {user?.baseOfOperations || "Not set by admin"}
                    </div>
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
                <EmploymentHistorySection formId={id!} entries={employmentEntries} />
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="airframe-experience" className="border rounded-md px-6">
              <AccordionTrigger className="hover:no-underline py-4" data-testid="accordion-airframe">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                    3
                  </div>
                  <span className="text-lg font-medium">Airframe Experience</span>
                  <span className="text-sm text-muted-foreground">
                    ({airframeEntries.length} entries)
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-6">
                <AircraftExperienceSection 
                  formId={id!} 
                  entries={airframeEntries}
                  type="airframe"
                  apiEndpoint="/api/airframe-experience"
                  form={form!}
                  employmentEntries={employmentEntries}
                  userHireDate={user?.dateOfHire}
                />
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="powerplant-experience" className="border rounded-md px-6">
              <AccordionTrigger className="hover:no-underline py-4" data-testid="accordion-powerplant">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                    4
                  </div>
                  <span className="text-lg font-medium">Powerplant Experience</span>
                  <span className="text-sm text-muted-foreground">
                    ({powerplantEntries.length} entries)
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-6">
                <AircraftExperienceSection 
                  formId={id!} 
                  entries={powerplantEntries}
                  type="powerplant"
                  apiEndpoint="/api/powerplant-experience"
                  form={form!}
                  employmentEntries={employmentEntries}
                  userHireDate={user?.dateOfHire}
                />
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="avionics-experience" className="border rounded-md px-6">
              <AccordionTrigger className="hover:no-underline py-4" data-testid="accordion-avionics">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                    5
                  </div>
                  <span className="text-lg font-medium">Avionics Experience</span>
                  <span className="text-sm text-muted-foreground">
                    ({avionicsEntries.length} entries)
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-6">
                <AircraftExperienceSection 
                  formId={id!} 
                  entries={avionicsEntries}
                  type="avionics"
                  apiEndpoint="/api/avionics-experience"
                  form={form!}
                  employmentEntries={employmentEntries}
                  userHireDate={user?.dateOfHire}
                />
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </main>
    </div>
  );
}
