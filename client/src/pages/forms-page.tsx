import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, Plus, Trash2 } from "lucide-react";
import { useState, useCallback, useEffect, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import type { 
  WorkHistoryForm, 
  EmploymentEntry,
  AirframeExperience,
  PowerplantExperience,
  AvionicsExperience,
  OjtTrainingEntry
} from "@shared/schema";

type AircraftExperienceEntry = AirframeExperience | PowerplantExperience | AvionicsExperience;

const MAINTENANCE_TYPES = [
  "Inspection",
  "Repair",
  "Overhaul",
  "Modification",
  "Preventive Maintenance",
  "Troubleshooting"
];

const CITATION_MODELS = [
  { value: "citation_m2", label: "Citation M2" },
  { value: "citation_cj1", label: "Citation CJ1" },
  { value: "citation_cj2", label: "Citation CJ2" },
  { value: "citation_cj3", label: "Citation CJ3" },
  { value: "citation_cj4", label: "Citation CJ4" },
  { value: "citation_latitude", label: "Citation Latitude" },
  { value: "citation_longitude", label: "Citation Longitude" },
  { value: "citation_sovereign", label: "Citation Sovereign" },
  { value: "citation_x", label: "Citation X" },
  { value: "citation_excel", label: "Citation Excel" },
  { value: "citation_xls", label: "Citation XLS" },
  { value: "other", label: "Other" },
];

const SKILL_LEVELS = [
  { value: "observer", label: "Observer" },
  { value: "assisted", label: "Assisted" },
  { value: "performed_under_supervision", label: "Performed Under Supervision" },
  { value: "independent", label: "Independent" },
];

// Aircraft Experience Section Component
function AircraftExperienceSection({ 
  formId, 
  entries, 
  type,
  apiEndpoint 
}: { 
  formId: string; 
  entries: AircraftExperienceEntry[];
  type: "airframe" | "powerplant" | "avionics";
  apiEndpoint: string;
}) {
  const { toast } = useToast();
  const [saveStatus, setSaveStatus] = useState<Record<string, "idle" | "saving" | "saved">>({});
  const [localEntries, setLocalEntries] = useState<Record<string, Partial<AircraftExperienceEntry>>>({});

  const fieldNames = {
    airframe: { make: "aircraftMake", model: "aircraftModel" },
    powerplant: { make: "powerplantMake", model: "powerplantModel" },
    avionics: { make: "avionicsMake", model: "avionicsModel" },
  };

  const fields = fieldNames[type];

  const createEntryMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", apiEndpoint, {
        formId,
        entryNumber: entries.length + 1,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [apiEndpoint, formId] });
      toast({
        title: "Success",
        description: `${type.charAt(0).toUpperCase() + type.slice(1)} entry created`,
      });
    },
  });

  const updateEntryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AircraftExperienceEntry> }) => {
      return await apiRequest("PATCH", `${apiEndpoint}/${id}`, { ...data, formId });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [apiEndpoint, formId] });
      setLocalEntries((prev) => {
        const next = { ...prev };
        delete next[variables.id];
        return next;
      });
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
      toast({
        title: "Success",
        description: "Entry deleted",
      });
    },
  });

  // Use ref to store timeouts - persists across renders
  const timeoutsRef = useRef<Record<string, NodeJS.Timeout>>({});
  
  const debouncedSave = useCallback(
    (id: string, data: Partial<AircraftExperienceEntry>) => {
      setLocalEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...data } }));
      if (timeoutsRef.current[id]) clearTimeout(timeoutsRef.current[id]);
      setSaveStatus((prev) => ({ ...prev, [id]: "saving" }));
      timeoutsRef.current[id] = setTimeout(() => {
        updateEntryMutation.mutate({ id, data });
      }, 300);
    },
    [] // No dependencies - mutation.mutate is stable
  );

  const toggleMaintenanceType = (entryId: string, currentTypes: string[] | null, typeToToggle: string) => {
    const localEntry = localEntries[entryId];
    const effectiveTypes = localEntry?.maintenanceTypes ?? currentTypes ?? [];
    const newTypes = effectiveTypes.includes(typeToToggle)
      ? effectiveTypes.filter(t => t !== typeToToggle)
      : [...effectiveTypes, typeToToggle];
    debouncedSave(entryId, { maintenanceTypes: newTypes } as any);
  };

  const getEffectiveEntry = (entry: AircraftExperienceEntry) => {
    const local = localEntries[entry.id];
    return local ? { ...entry, ...local } : entry;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Track up to 15 {type} experience entries
        </p>
        <Button
          onClick={() => createEntryMutation.mutate()}
          disabled={createEntryMutation.isPending || entries.length >= 15}
          size="sm"
          data-testid={`button-add-${type}`}
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Entry
        </Button>
      </div>

      {entries.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          No {type} experience entries yet. Click "Add Entry" to begin.
        </div>
      ) : (
        entries.map((entry) => {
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
                    size="sm"
                    onClick={() => deleteEntryMutation.mutate(entry.id)}
                    data-testid={`button-delete-${entry.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                  <Label>Years Experience</Label>
                  <Input
                    type="number"
                    min="0"
                    value={effectiveEntry.yearsExperience || 0}
                    onChange={(e) => debouncedSave(entry.id, { yearsExperience: parseInt(e.target.value) || 0 } as any)}
                    data-testid={`input-years-${entry.id}`}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Months Experience</Label>
                  <Input
                    type="number"
                    min="0"
                    max="11"
                    value={effectiveEntry.monthsExperience || 0}
                    onChange={(e) => debouncedSave(entry.id, { monthsExperience: parseInt(e.target.value) || 0 } as any)}
                    data-testid={`input-months-${entry.id}`}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Maintenance Types</Label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {MAINTENANCE_TYPES.map((maintenanceType) => {
                    const isChecked = (effectiveEntry.maintenanceTypes ?? []).includes(maintenanceType);
                    return (
                      <div key={maintenanceType} className="flex items-center space-x-2">
                        <Checkbox
                          id={`${entry.id}-${maintenanceType}`}
                          checked={isChecked}
                          onCheckedChange={() => toggleMaintenanceType(entry.id, entry.maintenanceTypes, maintenanceType)}
                          data-testid={`checkbox-maintenance-${entry.id}-${maintenanceType}`}
                        />
                        <label
                          htmlFor={`${entry.id}-${maintenanceType}`}
                          className="text-sm font-normal leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                        >
                          {maintenanceType}
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id={`${entry.id}-training`}
                  checked={effectiveEntry.hasDocumentedTraining ?? false}
                  onCheckedChange={(checked) => debouncedSave(entry.id, { hasDocumentedTraining: checked as boolean } as any)}
                  data-testid={`checkbox-training-${entry.id}`}
                />
                <label
                  htmlFor={`${entry.id}-training`}
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Has documented training on this {type}
                </label>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

// OJT Training Section Component
function OjtTrainingSection({ formId, entries }: { formId: string; entries: OjtTrainingEntry[] }) {
  const { toast } = useToast();
  const [saveStatus, setSaveStatus] = useState<Record<string, "idle" | "saving" | "saved">>({});
  const [localEntries, setLocalEntries] = useState<Record<string, Partial<OjtTrainingEntry>>>({});

  const createEntryMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/ojt-training", {
        formId,
        entryNumber: entries.length + 1,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ojt-training", formId] });
      toast({
        title: "Success",
        description: "Training entry created",
      });
    },
  });

  const updateEntryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<OjtTrainingEntry> }) => {
      return await apiRequest("PATCH", `/api/ojt-training/${id}`, { ...data, formId });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/ojt-training", formId] });
      setLocalEntries((prev) => {
        const next = { ...prev };
        delete next[variables.id];
        return next;
      });
      setSaveStatus((prev) => ({ ...prev, [variables.id]: "saved" }));
      setTimeout(() => {
        setSaveStatus((prev) => ({ ...prev, [variables.id]: "idle" }));
      }, 2000);
    },
  });

  const deleteEntryMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest("DELETE", `/api/ojt-training/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ojt-training", formId] });
      toast({
        title: "Success",
        description: "Training entry deleted",
      });
    },
  });

  // Use ref to store timeouts - persists across renders
  const timeoutsRef = useRef<Record<string, NodeJS.Timeout>>({});
  
  const debouncedSave = useCallback(
    (id: string, data: Partial<OjtTrainingEntry>) => {
      setLocalEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...data } }));
      if (timeoutsRef.current[id]) clearTimeout(timeoutsRef.current[id]);
      setSaveStatus((prev) => ({ ...prev, [id]: "saving" }));
      timeoutsRef.current[id] = setTimeout(() => {
        updateEntryMutation.mutate({ id, data });
      }, 300);
    },
    [] // No dependencies - mutation.mutate is stable
  );

  return (
    <div className="space-y-4">
      <Button
        onClick={() => createEntryMutation.mutate()}
        disabled={createEntryMutation.isPending}
        size="sm"
        data-testid="button-add-ojt-entry"
      >
        {createEntryMutation.isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Adding...
          </>
        ) : (
          <>
            <Plus className="mr-2 h-4 w-4" />
            Add Training Entry
          </>
        )}
      </Button>

      {entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">No training entries yet. Click "Add Training Entry" to create your first entry.</p>
      ) : (
        entries.map((entry) => {
          const localEntry = localEntries[entry.id];
          const effectiveEntry = { ...entry, ...localEntry };
          const status = saveStatus[entry.id] || "idle";

          return (
            <div key={entry.id} className="border rounded-lg p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Entry #{entry.entryNumber}</h4>
                <div className="flex items-center gap-2">
                  {status === "saving" && (
                    <span className="text-sm text-muted-foreground flex items-center gap-2">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      Saving...
                    </span>
                  )}
                  {status === "saved" && (
                    <span className="text-sm text-green-600 dark:text-green-400 flex items-center gap-2">
                      <Save className="h-3 w-3" />
                      Saved
                    </span>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => deleteEntryMutation.mutate(entry.id)}
                    disabled={deleteEntryMutation.isPending}
                    data-testid={`button-delete-ojt-${entry.id}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Training Date</Label>
                  <Input
                    type="date"
                    value={effectiveEntry.trainingDate || ""}
                    onChange={(e) => debouncedSave(entry.id, { trainingDate: e.target.value })}
                    data-testid={`input-date-${entry.id}`}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Aircraft Model</Label>
                  <Select
                    value={effectiveEntry.citationModel || ""}
                    onValueChange={(value) => debouncedSave(entry.id, { citationModel: value as any })}
                  >
                    <SelectTrigger data-testid={`select-model-${entry.id}`}>
                      <SelectValue placeholder="Select aircraft model" />
                    </SelectTrigger>
                    <SelectContent>
                      {CITATION_MODELS.map((model) => (
                        <SelectItem key={model.value} value={model.value}>
                          {model.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label>Task/Procedure</Label>
                  <Textarea
                    value={effectiveEntry.taskProcedure || ""}
                    onChange={(e) => debouncedSave(entry.id, { taskProcedure: e.target.value })}
                    placeholder="Describe the maintenance task or procedure performed"
                    data-testid={`textarea-task-${entry.id}`}
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Duration (Hours)</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.5"
                    value={effectiveEntry.durationHours || ""}
                    onChange={(e) => debouncedSave(entry.id, { durationHours: e.target.value || null })}
                    data-testid={`input-duration-${entry.id}`}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Skill Level</Label>
                  <Select
                    value={effectiveEntry.skillLevel || ""}
                    onValueChange={(value) => debouncedSave(entry.id, { skillLevel: value as any })}
                  >
                    <SelectTrigger data-testid={`select-skill-${entry.id}`}>
                      <SelectValue placeholder="Select skill level" />
                    </SelectTrigger>
                    <SelectContent>
                      {SKILL_LEVELS.map((level) => (
                        <SelectItem key={level.value} value={level.value}>
                          {level.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Trainer Name</Label>
                  <Input
                    value={effectiveEntry.trainerName || ""}
                    onChange={(e) => debouncedSave(entry.id, { trainerName: e.target.value })}
                    placeholder="Name of supervising technician"
                    data-testid={`input-trainer-name-${entry.id}`}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Trainer Certificate</Label>
                  <Input
                    value={effectiveEntry.trainerCertificate || ""}
                    onChange={(e) => debouncedSave(entry.id, { trainerCertificate: e.target.value })}
                    placeholder="A&P certificate number"
                    data-testid={`input-trainer-cert-${entry.id}`}
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <Label>Notes</Label>
                  <Textarea
                    value={effectiveEntry.notes || ""}
                    onChange={(e) => debouncedSave(entry.id, { notes: e.target.value })}
                    placeholder="Additional notes or observations"
                    data-testid={`textarea-notes-${entry.id}`}
                    rows={2}
                  />
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id={`${entry.id}-signoff`}
                  checked={effectiveEntry.isSignedOff ?? false}
                  onCheckedChange={(checked) => debouncedSave(entry.id, { isSignedOff: checked as boolean })}
                  data-testid={`checkbox-signoff-${entry.id}`}
                />
                <label
                  htmlFor={`${entry.id}-signoff`}
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Signed off by trainer
                </label>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

// Employment History Section Component
function EmploymentHistorySection({ formId, entries }: { formId: string; entries: EmploymentEntry[] }) {
  const { toast } = useToast();
  const [saveStatus, setSaveStatus] = useState<Record<string, "idle" | "saving" | "saved">>({});
  const [localEntries, setLocalEntries] = useState<Record<string, Partial<EmploymentEntry>>>({});

  const createEntryMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/employment-entries", {
        formId,
        entryNumber: entries.length + 1,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employment-entries", formId] });
      toast({
        title: "Success",
        description: "Employment entry created",
      });
    },
  });

  const updateEntryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<EmploymentEntry> }) => {
      return await apiRequest("PATCH", `/api/employment-entries/${id}`, { ...data, formId });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employment-entries", formId] });
      setLocalEntries((prev) => {
        const next = { ...prev };
        delete next[variables.id];
        return next;
      });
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
      toast({
        title: "Success",
        description: "Entry deleted",
      });
    },
  });

  // Use ref to store timeouts - persists across renders
  const timeoutsRef = useRef<Record<string, NodeJS.Timeout>>({});
  
  const debouncedSave = useCallback(
    (id: string, data: Partial<EmploymentEntry>) => {
      setLocalEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...data } }));
      if (timeoutsRef.current[id]) clearTimeout(timeoutsRef.current[id]);
      setSaveStatus((prev) => ({ ...prev, [id]: "saving" }));
      timeoutsRef.current[id] = setTimeout(() => {
        updateEntryMutation.mutate({ id, data });
      }, 300);
    },
    [] // No dependencies - mutation.mutate is stable
  );

  const getEffectiveEntry = (entry: EmploymentEntry) => {
    const local = localEntries[entry.id];
    return local ? { ...entry, ...local } : entry;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Track employment history (minimum 8 positions recommended)
        </p>
        <Button
          onClick={() => createEntryMutation.mutate()}
          disabled={createEntryMutation.isPending}
          size="sm"
          data-testid="button-add-employment"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Employment Entry
        </Button>
      </div>

      {entries.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          No employment entries yet. Click "Add Employment Entry" to begin.
        </div>
      ) : (
        entries.map((entry) => {
          const effectiveEntry = getEffectiveEntry(entry);
          return (
            <div key={entry.id} className="border rounded-md p-6 space-y-4">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-medium">Position #{entry.entryNumber}</h4>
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
                    size="sm"
                    onClick={() => deleteEntryMutation.mutate(entry.id)}
                    data-testid={`button-delete-${entry.id}`}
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
                    <SelectTrigger data-testid={`select-category-${entry.id}`}>
                      <SelectValue placeholder="Select category" />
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
              </div>

              <div className="space-y-2">
                <Label>Responsibilities</Label>
                <Textarea
                  value={effectiveEntry.responsibilities || ""}
                  onChange={(e) => debouncedSave(entry.id, { responsibilities: e.target.value })}
                  placeholder="Describe your responsibilities"
                  rows={3}
                  data-testid={`textarea-responsibilities-${entry.id}`}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id={`${entry.id}-fulltime`}
                  checked={effectiveEntry.isFullTime ?? false}
                  onCheckedChange={(checked) => debouncedSave(entry.id, { isFullTime: checked as boolean })}
                  data-testid={`checkbox-fulltime-${entry.id}`}
                />
                <label
                  htmlFor={`${entry.id}-fulltime`}
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Full-time position
                </label>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}

// Main Forms Page Component
export default function FormsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [localFormData, setLocalFormData] = useState<Partial<WorkHistoryForm>>({});

  // Fetch or create the user's work history form
  const { data: forms = [], isLoading: formsLoading } = useQuery<WorkHistoryForm[]>({
    queryKey: ["/api/forms"],
  });

  const form = forms[0]; // Get the first form (user only has one)
  const formId = form?.id;
  const effectiveForm = form ? { ...form, ...localFormData } : null;

  // Create form if it doesn't exist
  const createFormMutation = useMutation({
    mutationFn: async (): Promise<WorkHistoryForm> => {
      const response = await apiRequest("POST", "/api/forms", {
        userId: user?.id,
        status: "draft",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
    },
  });

  // Auto-create form if user doesn't have one
  useEffect(() => {
    if (!formsLoading && forms.length === 0 && user && !createFormMutation.isPending) {
      createFormMutation.mutate();
    }
  }, [formsLoading, forms.length, user, createFormMutation]);

  // Fetch employment entries
  const { data: employmentEntries = [] } = useQuery<EmploymentEntry[]>({
    queryKey: ["/api/employment-entries", formId],
    enabled: !!formId,
  });

  // Fetch aircraft experience entries
  const { data: airframeEntries = [] } = useQuery<AirframeExperience[]>({
    queryKey: ["/api/airframe-experience", formId],
    enabled: !!formId,
  });

  const { data: powerplantEntries = [] } = useQuery<PowerplantExperience[]>({
    queryKey: ["/api/powerplant-experience", formId],
    enabled: !!formId,
  });

  const { data: avionicsEntries = [] } = useQuery<AvionicsExperience[]>({
    queryKey: ["/api/avionics-experience", formId],
    enabled: !!formId,
  });

  const { data: ojtEntries = [] } = useQuery<OjtTrainingEntry[]>({
    queryKey: ["/api/ojt-training", formId],
    enabled: !!formId,
  });

  // Ref to store debounce timeout - persists across renders
  const debounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Update form mutation
  const updateFormMutation = useMutation({
    mutationFn: async (data: Partial<WorkHistoryForm>) => {
      return await apiRequest("PATCH", `/api/forms/${formId}`, data);
    },
    onSuccess: (_, variables) => {
      // Fix query key to match the fetch query
      queryClient.invalidateQueries({ queryKey: ["/api/forms"] });
      // Only clear fields whose local value matches what was just saved
      // This prevents losing newer edits when saves overlap
      setLocalFormData((prev) => {
        const next = { ...prev };
        Object.keys(variables).forEach(key => {
          const typedKey = key as keyof WorkHistoryForm;
          // Only clear if local value matches what we just saved
          if (prev[typedKey] === variables[typedKey]) {
            delete next[typedKey];
          }
        });
        return next;
      });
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

  // Stable debounced save function using ref for timeout
  const debouncedSave = useCallback(
    (data: Partial<WorkHistoryForm>) => {
      // Optimistic update - set local state immediately
      setLocalFormData((prev) => ({ ...prev, ...data }));
      
      // Clear existing timeout
      if (debounceTimeoutRef.current) {
        clearTimeout(debounceTimeoutRef.current);
      }
      
      setSaveStatus("saving");
      
      // Set new timeout
      debounceTimeoutRef.current = setTimeout(() => {
        updateFormMutation.mutate(data);
      }, 300);
    },
    [] // No dependencies - mutation.mutate is stable
  );

  if (formsLoading || !formId) {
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
              <h1 className="text-3xl font-medium mb-2">Forms</h1>
              <p className="text-muted-foreground">
                Select a form type below to fill out or update
              </p>
            </div>
            <div className="flex items-center gap-2">
              {saveStatus === "saving" && (
                <span className="text-sm text-muted-foreground flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Saving...
                </span>
              )}
              {saveStatus === "saved" && (
                <span className="text-sm text-green-600 dark:text-green-400 flex items-center gap-2">
                  <Save className="h-4 w-4" />
                  Saved
                </span>
              )}
            </div>
          </div>

          <Tabs defaultValue="work-history" className="w-full" data-testid="forms-tabs">
            <TabsList className="grid w-full grid-cols-2 md:w-auto md:inline-grid" data-testid="forms-tabs-list">
              <TabsTrigger value="work-history" data-testid="tab-work-history">
                KA-310 / TR-1005 Work History Form
              </TabsTrigger>
              <TabsTrigger value="ojt-training" data-testid="tab-ojt-training">
                OJT Training Log
              </TabsTrigger>
            </TabsList>

            <TabsContent value="work-history" className="space-y-6 mt-6" data-testid="tab-content-work-history">
              <Accordion type="multiple" className="w-full space-y-4">
                {/* Section 1: Personal Information */}
                <AccordionItem value="personal-info" className="border rounded-md px-6">
                  <AccordionTrigger className="hover:no-underline" data-testid="accordion-personal-info">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">1</Badge>
                      <span className="font-medium">Personal Information</span>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="pt-6 pb-4">
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="firstName">First Name</Label>
                          <Input
                            id="firstName"
                            value={effectiveForm?.firstName || ""}
                            onChange={(e) => debouncedSave({ firstName: e.target.value })}
                            placeholder="Enter first name"
                            data-testid="input-first-name"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="lastName">Last Name</Label>
                          <Input
                            id="lastName"
                            value={effectiveForm?.lastName || ""}
                            onChange={(e) => debouncedSave({ lastName: e.target.value })}
                            placeholder="Enter last name"
                            data-testid="input-last-name"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="email">Email</Label>
                          <Input
                            id="email"
                            type="email"
                            value={effectiveForm?.email || ""}
                            onChange={(e) => debouncedSave({ email: e.target.value })}
                            placeholder="Enter email"
                            data-testid="input-email"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="roleTitle">Role/Title</Label>
                          <Input
                            id="roleTitle"
                            value={effectiveForm?.roleTitle || ""}
                            onChange={(e) => debouncedSave({ roleTitle: e.target.value })}
                            placeholder="Enter your role/title"
                            data-testid="input-role-title"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="employeeNumber">Employee Number</Label>
                          <Input
                            id="employeeNumber"
                            value={effectiveForm?.employeeNumber || ""}
                            onChange={(e) => debouncedSave({ employeeNumber: e.target.value })}
                            placeholder="Enter employee number"
                            data-testid="input-employee-number"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="dateOfHire">Date of Hire</Label>
                          <Input
                            id="dateOfHire"
                            type="date"
                            value={effectiveForm?.dateOfHire || ""}
                            onChange={(e) => debouncedSave({ dateOfHire: e.target.value })}
                            data-testid="input-date-of-hire"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="apCertificate">A&P Certificate Number</Label>
                          <Input
                            id="apCertificate"
                            value={effectiveForm?.apCertificateNumber || ""}
                            onChange={(e) => debouncedSave({ apCertificateNumber: e.target.value })}
                            placeholder="Enter A&P certificate number"
                            data-testid="input-ap-certificate"
                          />
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="iaStatus">IA Authorization</Label>
                          <Select
                            value={effectiveForm?.iaStatus || undefined}
                            onValueChange={(value) => debouncedSave({ iaStatus: value as any })}
                          >
                            <SelectTrigger id="iaStatus" data-testid="select-ia-status">
                              <SelectValue placeholder="Select IA status" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="yes">Yes</SelectItem>
                              <SelectItem value="no">No</SelectItem>
                              <SelectItem value="past_not_current">Past (Not Current)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="employmentScope">Employment Scope</Label>
                          <Input
                            id="employmentScope"
                            value={effectiveForm?.employmentScope || ""}
                            onChange={(e) => debouncedSave({ employmentScope: e.target.value })}
                            placeholder="e.g., Full-time, Part-time"
                            data-testid="input-employment-scope"
                          />
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor="additionalDuties">Additional Duties</Label>
                        <Textarea
                          id="additionalDuties"
                          value={effectiveForm?.additionalDuties || ""}
                          onChange={(e) => debouncedSave({ additionalDuties: e.target.value })}
                          placeholder="Describe any additional duties or responsibilities"
                          rows={4}
                          data-testid="textarea-additional-duties"
                        />
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>

                {/* Section 2: Employment History */}
                <AccordionItem value="employment-history" className="border rounded-md px-6">
                  <AccordionTrigger className="hover:no-underline" data-testid="accordion-employment-history">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">2</Badge>
                      <span className="font-medium">Employment History</span>
                      <Badge variant="secondary">{employmentEntries.length} entries</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="pt-6 pb-4">
                    <EmploymentHistorySection formId={formId} entries={employmentEntries} />
                  </AccordionContent>
                </AccordionItem>

                {/* Section 3: Airframe Experience */}
                <AccordionItem value="airframe-experience" className="border rounded-md px-6">
                  <AccordionTrigger className="hover:no-underline" data-testid="accordion-airframe">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">3</Badge>
                      <span className="font-medium">Airframe Experience</span>
                      <Badge variant="secondary">{airframeEntries.length} / 15</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="pt-6 pb-4">
                    <AircraftExperienceSection 
                      formId={formId} 
                      entries={airframeEntries} 
                      type="airframe"
                      apiEndpoint="/api/airframe-experience"
                    />
                  </AccordionContent>
                </AccordionItem>

                {/* Section 4: Powerplant Experience */}
                <AccordionItem value="powerplant-experience" className="border rounded-md px-6">
                  <AccordionTrigger className="hover:no-underline" data-testid="accordion-powerplant">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">4</Badge>
                      <span className="font-medium">Powerplant Experience</span>
                      <Badge variant="secondary">{powerplantEntries.length} / 15</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="pt-6 pb-4">
                    <AircraftExperienceSection 
                      formId={formId} 
                      entries={powerplantEntries} 
                      type="powerplant"
                      apiEndpoint="/api/powerplant-experience"
                    />
                  </AccordionContent>
                </AccordionItem>

                {/* Section 5: Avionics Experience */}
                <AccordionItem value="avionics-experience" className="border rounded-md px-6">
                  <AccordionTrigger className="hover:no-underline" data-testid="accordion-avionics">
                    <div className="flex items-center gap-3">
                      <Badge variant="outline">5</Badge>
                      <span className="font-medium">Avionics Experience</span>
                      <Badge variant="secondary">{avionicsEntries.length} / 15</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="pt-6 pb-4">
                    <AircraftExperienceSection 
                      formId={formId} 
                      entries={avionicsEntries} 
                      type="avionics"
                      apiEndpoint="/api/avionics-experience"
                    />
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </TabsContent>

            <TabsContent value="ojt-training" className="space-y-6 mt-6" data-testid="tab-content-ojt-training">
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-semibold">On-the-Job Training Log</h3>
                  <p className="text-sm text-muted-foreground mt-1">
                    Document training sessions for Citation aircraft maintenance in accordance with Part 145 requirements
                  </p>
                </div>
                
                <OjtTrainingSection 
                  formId={formId} 
                  entries={ojtEntries}
                />
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}
