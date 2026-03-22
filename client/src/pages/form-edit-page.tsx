import { useParams, useLocation } from "wouter";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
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
import { Loader2, Save, ArrowLeft, Plus, Trash2, Download, Check, X, Sparkles } from "lucide-react";
import { useState, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { DurationCalculation } from "@/components/DurationCalculation";
interface WorkHistoryForm {
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  apCertificateNumber?: string | null;
  iaStatus?: string | null;
  employmentScope?: string | null;
  additionalDuties?: string | null;
  [key: string]: any;
}

interface EmploymentEntry {
  id: string;
  _id?: string;
  entryNumber: number;
  companyName: string | null;
  positionTitle?: string | null;
  operationCategory?: string | null;
  workAddress?: string | null;
  startDate: string | null;
  endDate: string | null;
  responsibilities?: string | null;
  countAsAviationExperience?: boolean | null;
  [key: string]: any;
}

interface AirframeExperience {
  id?: string;
  _id?: string;
  aircraftMake?: string | null;
  aircraftModel?: string | null;
  aircraftSeries?: string | null;
  durationMonths?: number | null;
  sheetMetalRepair?: boolean | null;
  engineRuns?: boolean | null;
  taxi?: boolean | null;
  hasFactoryTraining?: boolean | null;
  selectedEmploymentIds?: string[] | null;
  includeCurrentEmployment?: boolean | null;
  useManualDuration?: boolean | null;
  manualYears?: number | null;
  manualMonths?: number | null;
  isSuggested?: boolean | null;
  suggestedFromCompany?: string | null;
  suggestionStatus?: "pending" | "accepted" | "dismissed" | null;
  [key: string]: any;
}

interface PowerplantExperience {
  id?: string;
  _id?: string;
  powerplantMake?: string | null;
  powerplantModel?: string | null;
  powerplantSeries?: string | null;
  durationMonths?: number | null;
  hotSectionInspection?: boolean | null;
  hasFactoryTraining?: boolean | null;
  selectedEmploymentIds?: string[] | null;
  includeCurrentEmployment?: boolean | null;
  useManualDuration?: boolean | null;
  manualYears?: number | null;
  manualMonths?: number | null;
  isSuggested?: boolean | null;
  suggestedFromCompany?: string | null;
  suggestionStatus?: "pending" | "accepted" | "dismissed" | null;
  [key: string]: any;
}

interface AvionicsExperience {
  id?: string;
  _id?: string;
  avionicsMake?: string | null;
  avionicsModel?: string | null;
  avionicsSeries?: string | null;
  durationMonths?: number | null;
  far91Checks?: boolean | null;
  rvsm?: boolean | null;
  installer?: boolean | null;
  lineMaintenance?: boolean | null;
  hasFactoryTraining?: boolean | null;
  selectedEmploymentIds?: string[] | null;
  includeCurrentEmployment?: boolean | null;
  useManualDuration?: boolean | null;
  manualYears?: number | null;
  manualMonths?: number | null;
  isSuggested?: boolean | null;
  suggestedFromCompany?: string | null;
  suggestionStatus?: "pending" | "accepted" | "dismissed" | null;
  [key: string]: any;
}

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
  form,
  employmentEntries,
  userHireDate
}: {
  formId: string;
  entries: AircraftExperienceEntry[];
  type: "airframe" | "powerplant" | "avionics";
  form: WorkHistoryForm;
  employmentEntries: EmploymentEntry[];
  userHireDate?: string | null;
}) {
  const { toast } = useToast();
  const { token } = useAuth();
  const [saveStatus, setSaveStatus] = useState<Record<string, "idle" | "saving" | "saved">>({});
  const [localEntries, setLocalEntries] = useState<Record<string, Partial<AircraftExperienceEntry>>>({});
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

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

  const createEntryFn = useMutation(
    type === "airframe" ? api.airframeExperience.create
    : type === "powerplant" ? api.powerplantExperience.create
    : api.avionicsExperience.create
  );

  const updateEntryFn = useMutation(
    type === "airframe" ? api.airframeExperience.update
    : type === "powerplant" ? api.powerplantExperience.update
    : api.avionicsExperience.update
  );

  const deleteEntryFn = useMutation(
    type === "airframe" ? api.airframeExperience.remove
    : type === "powerplant" ? api.powerplantExperience.remove
    : api.avionicsExperience.remove
  );

  const confirmSuggestionFn = useMutation(
    type === "airframe" ? api.airframeExperience.confirmSuggestion
    : type === "powerplant" ? api.powerplantExperience.confirmSuggestion
    : api.avionicsExperience.confirmSuggestion
  );
  const dismissSuggestionFn = useMutation(
    type === "airframe" ? api.airframeExperience.dismissSuggestion
    : type === "powerplant" ? api.powerplantExperience.dismissSuggestion
    : api.avionicsExperience.dismissSuggestion
  );
  const [showDismissed, setShowDismissed] = useState(false);

  const confirmedEntries = entries.filter(
    (e) => !e.isSuggested || e.suggestionStatus === "accepted"
  );
  const pendingSuggestions = entries.filter(
    (e) => e.isSuggested && e.suggestionStatus === "pending"
  );
  const dismissedSuggestions = entries.filter(
    (e) => e.isSuggested && e.suggestionStatus === "dismissed"
  );

  const handleCreate = async () => {
    if (!token) return;
    setIsCreating(true);
    try {
      await createEntryFn({
        token,
        formId: formId as any,
        entryNumber: entries.length + 1,
      });
      toast({
        title: "Success",
        description: `${type.charAt(0).toUpperCase() + type.slice(1)} entry created`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create entry",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!entryToDelete || !token) return;
    setIsDeleting(true);
    try {
      await deleteEntryFn({ token, id: entryToDelete as any });
      setDeleteDialogOpen(false);
      setEntryToDelete(null);
      toast({
        title: "Success",
        description: `${type.charAt(0).toUpperCase() + type.slice(1)} entry deleted`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete entry",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteClick = (id: string) => {
    setEntryToDelete(id);
    setDeleteDialogOpen(true);
  };

  const debouncedSave = useCallback(
    (() => {
      const timeouts: Record<string, NodeJS.Timeout> = {};
      return (id: string, data: Partial<AircraftExperienceEntry>) => {
        setLocalEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...data } }));
        if (timeouts[id]) clearTimeout(timeouts[id]);
        timeouts[id] = setTimeout(() => {
          setSaveStatus((prev) => ({ ...prev, [id]: "saving" }));
          if (!token) return;
          updateEntryFn({ token, id: id as any, ...data } as any)
            .then(() => {
              setSaveStatus((prev) => ({ ...prev, [id]: "saved" }));
              setTimeout(() => {
                setSaveStatus((prev) => ({ ...prev, [id]: "idle" }));
              }, 2000);
            })
            .catch(() => {
              setSaveStatus((prev) => ({ ...prev, [id]: "idle" }));
            });
        }, 300);
      };
    })(),
    [updateEntryFn, token, formId]
  );

  const getEffectiveEntry = (entry: AircraftExperienceEntry) => {
    const entryId = (entry as any)._id || (entry as any).id;
    const local = localEntries[entryId];
    return local ? { ...entry, ...local } : entry;
  };

  const handleConfirmSuggestion = async (entryId: string) => {
    if (!token) return;
    try {
      await confirmSuggestionFn({ token, id: entryId as any });
      toast({ title: "Experience confirmed", description: "You can now edit the details." });
    } catch {
      toast({ title: "Error", description: "Failed to confirm suggestion", variant: "destructive" });
    }
  };

  const handleDismissSuggestion = async (entryId: string) => {
    if (!token) return;
    try {
      await dismissSuggestionFn({ token, id: entryId as any });
    } catch {
      toast({ title: "Error", description: "Failed to dismiss suggestion", variant: "destructive" });
    }
  };

  const handleConfirmAll = async () => {
    await Promise.all(
      pendingSuggestions.filter((e) => e._id).map((e) => handleConfirmSuggestion(e._id!))
    );
  };

  const handleDismissAll = async () => {
    await Promise.all(
      pendingSuggestions.filter((e) => e._id).map((e) => handleDismissSuggestion(e._id!))
    );
  };

  return (
    <div className="space-y-6">
      {confirmedEntries.map((entry) => {
        const entryId = (entry as any)._id || (entry as any).id;
        const effectiveEntry = getEffectiveEntry(entry);
        return (
          <div key={entryId} className="border rounded-md p-6 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-medium">Entry #{entry.entryNumber}</h4>
              <div className="flex items-center gap-3">
                {saveStatus[entryId] === "saving" && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Saving...
                  </span>
                )}
                {saveStatus[entryId] === "saved" && (
                  <span className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                    <Save className="h-3 w-3" />
                    Saved
                  </span>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDeleteClick(entryId)}
                  disabled={isDeleting}
                  data-testid={`button-delete-${entryId}`}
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
                  onChange={(e) => debouncedSave(entryId, { [fields.make]: e.target.value } as any)}
                  placeholder={`Enter ${type} make`}
                  data-testid={`input-make-${entryId}`}
                />
              </div>

              <div className="space-y-2">
                <Label>Model</Label>
                <Input
                  value={(effectiveEntry as any)[fields.model] || ""}
                  onChange={(e) => debouncedSave(entryId, { [fields.model]: e.target.value } as any)}
                  placeholder={`Enter ${type} model`}
                  data-testid={`input-model-${entryId}`}
                />
              </div>

              <div className="space-y-2">
                <Label>Series</Label>
                <Input
                  value={(effectiveEntry as any)[fields.series] || ""}
                  onChange={(e) => debouncedSave(entryId, { [fields.series]: e.target.value } as any)}
                  placeholder={`Enter ${type} series`}
                  data-testid={`input-series-${entryId}`}
                />
              </div>

              <div className="space-y-2 md:col-span-3">
                <Label>Applicable Experience</Label>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-2">
                  {Object.entries(applicableExperience).map(([key, label]) => (
                    <Label key={key} className="flex items-center space-x-2 cursor-pointer">
                      <Checkbox
                        checked={(effectiveEntry as any)[key] || false}
                        onCheckedChange={(checked) => debouncedSave(entryId, { [key]: checked as boolean } as any)}
                        data-testid={`checkbox-${key}-${entryId}`}
                      />
                      <span className="text-sm">
                        {label}
                      </span>
                    </Label>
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
              onDurationChange={(data) => debouncedSave(entryId, data as any)}
            />
          </div>
        );
      })}

      {/* Suggested Experience Section */}
      {pendingSuggestions.length > 0 && (
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-500" />
              <h4 className="text-sm font-medium text-muted-foreground">
                Suggested from Company Research
              </h4>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleConfirmAll}>
                <Check className="h-3 w-3 mr-1" /> Confirm All
              </Button>
              <Button variant="outline" size="sm" onClick={handleDismissAll}>
                <X className="h-3 w-3 mr-1" /> Dismiss All
              </Button>
            </div>
          </div>
          {pendingSuggestions.map((entry) => (
            <div
              key={entry._id}
              className="rounded-lg border border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 p-4"
            >
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">
                      {entry[fields.make as keyof typeof entry] || "Unknown"}{" "}
                      {entry[fields.model as keyof typeof entry] || ""}
                    </span>
                    <span className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300 px-2 py-0.5 rounded-full">
                      Suggested
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Based on your employment at {entry.suggestedFromCompany}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-green-600 hover:text-green-700 hover:bg-green-50"
                    onClick={() => entry._id && handleConfirmSuggestion(entry._id)}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50"
                    onClick={() => entry._id && handleDismissSuggestion(entry._id)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Dismissed suggestions toggle */}
      {dismissedSuggestions.length > 0 && (
        <button
          className="mt-2 text-xs text-muted-foreground hover:underline"
          onClick={() => setShowDismissed(!showDismissed)}
        >
          {showDismissed ? "Hide" : "Show"} {dismissedSuggestions.length} dismissed suggestion{dismissedSuggestions.length > 1 ? "s" : ""}
        </button>
      )}
      {showDismissed && dismissedSuggestions.map((entry) => (
        <div key={entry._id} className="rounded-lg border border-dashed border-muted p-3 opacity-50 mt-2">
          <span className="text-sm">
            {entry[fields.make as keyof typeof entry]} {entry[fields.model as keyof typeof entry]}
          </span>
          <span className="text-xs text-muted-foreground ml-2">(dismissed)</span>
        </div>
      ))}

      <Button
        variant="outline"
        onClick={handleCreate}
        disabled={isCreating}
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
              onClick={handleDelete}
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
  const { token } = useAuth();
  const [saveStatus, setSaveStatus] = useState<Record<string, "idle" | "saving" | "saved">>({});
  const [localEntries, setLocalEntries] = useState<Record<string, Partial<EmploymentEntry>>>({});
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const createEntryFn = useMutation(api.employment.create);
  const updateEntryFn = useMutation(api.employment.update);
  const deleteEntryFn = useMutation(api.employment.remove);

  const handleCreate = async () => {
    if (!token) return;
    setIsCreating(true);
    try {
      await createEntryFn({
        token,
        formId: formId as any,
        entryNumber: entries.length + 1,
      });
      toast({
        title: "Success",
        description: "Employment entry created",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create entry",
        variant: "destructive",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!entryToDelete || !token) return;
    setIsDeleting(true);
    try {
      await deleteEntryFn({ token, id: entryToDelete as any });
      setDeleteDialogOpen(false);
      setEntryToDelete(null);
      toast({
        title: "Success",
        description: "Employment entry deleted",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to delete entry",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteClick = (id: string) => {
    setEntryToDelete(id);
    setDeleteDialogOpen(true);
  };

  const debouncedSave = useCallback(
    (() => {
      const timeouts: Record<string, NodeJS.Timeout> = {};
      return (id: string, data: Partial<EmploymentEntry>) => {
        setLocalEntries((prev) => ({ ...prev, [id]: { ...prev[id], ...data } }));
        if (timeouts[id]) clearTimeout(timeouts[id]);
        timeouts[id] = setTimeout(() => {
          setSaveStatus((prev) => ({ ...prev, [id]: "saving" }));
          if (!token) return;
          updateEntryFn({ token, id: id as any, ...data } as any)
            .then(() => {
              setSaveStatus((prev) => ({ ...prev, [id]: "saved" }));
              setTimeout(() => {
                setSaveStatus((prev) => ({ ...prev, [id]: "idle" }));
              }, 2000);
            })
            .catch(() => {
              setSaveStatus((prev) => ({ ...prev, [id]: "idle" }));
            });
        }, 300);
      };
    })(),
    [updateEntryFn, token, formId]
  );

  const getEffectiveEntry = (entry: EmploymentEntry) => {
    const entryId = (entry as any)._id || (entry as any).id;
    const local = localEntries[entryId];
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
        const entryId = (entry as any)._id || (entry as any).id;
        const effectiveEntry = getEffectiveEntry(entry);
        return (
          <div key={entryId} className="border rounded-md p-6 space-y-4 relative">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-medium">Entry #{entry.entryNumber}</h4>
              <div className="flex items-center gap-3">
                {saveStatus[entryId] === "saving" && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Saving...
                  </span>
                )}
                {saveStatus[entryId] === "saved" && (
                  <span className="text-xs text-green-600 dark:text-green-400 flex items-center gap-1">
                    <Save className="h-3 w-3" />
                    Saved
                  </span>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeleteClick(entryId)}
                  data-testid={`button-delete-entry-${entryId}`}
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
                  onChange={(e) => debouncedSave(entryId, { companyName: e.target.value })}
                  placeholder="Enter company name"
                  data-testid={`input-company-${entryId}`}
                />
              </div>

              <div className="space-y-2">
                <Label>Position Title</Label>
                <Input
                  value={effectiveEntry.positionTitle || ""}
                  onChange={(e) => debouncedSave(entryId, { positionTitle: e.target.value })}
                  placeholder="Enter position title"
                  data-testid={`input-position-${entryId}`}
                />
              </div>

              <div className="space-y-2">
                <Label>Operation Category</Label>
                <Select
                  value={effectiveEntry.operationCategory || undefined}
                  onValueChange={(value) => debouncedSave(entryId, { operationCategory: value as any })}
                >
                  <SelectTrigger data-testid={`select-operation-${entryId}`}>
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
                  onChange={(e) => debouncedSave(entryId, { workAddress: e.target.value })}
                  placeholder="Enter work address"
                  data-testid={`input-address-${entryId}`}
                />
              </div>

              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input
                  type="date"
                  value={effectiveEntry.startDate || ""}
                  onChange={(e) => debouncedSave(entryId, { startDate: e.target.value })}
                  data-testid={`input-start-date-${entryId}`}
                />
              </div>

              <div className="space-y-2">
                <Label>End Date</Label>
                <Input
                  type="date"
                  value={effectiveEntry.endDate || ""}
                  onChange={(e) => debouncedSave(entryId, { endDate: e.target.value })}
                  data-testid={`input-end-date-${entryId}`}
                />
              </div>

              {(effectiveEntry.startDate || effectiveEntry.endDate) && (
                <div className="space-y-2 flex items-end">
                  <div className="text-sm">
                    <span className="text-muted-foreground">Duration: </span>
                    <span className="font-medium" data-testid={`text-duration-${entryId}`}>
                      {calculateDuration(effectiveEntry.startDate, effectiveEntry.endDate)}
                    </span>
                  </div>
                </div>
              )}

              <div className="space-y-2 md:col-span-2">
                <Label>Responsibilities</Label>
                <Textarea
                  value={effectiveEntry.responsibilities || ""}
                  onChange={(e) => debouncedSave(entryId, { responsibilities: e.target.value })}
                  placeholder="Describe your responsibilities..."
                  rows={3}
                  data-testid={`textarea-responsibilities-${entryId}`}
                />
              </div>
            </div>

            <Label className="flex items-center space-x-2 pt-4 border-t cursor-pointer">
              <Checkbox
                checked={effectiveEntry.countAsAviationExperience ?? true}
                onCheckedChange={(checked) =>
                  debouncedSave(entryId, { countAsAviationExperience: checked === true })
                }
                data-testid={`checkbox-aviation-exp-${entryId}`}
              />
              <span className="text-sm font-normal">
                Count experience as aviation experience
              </span>
            </Label>
          </div>
        );
      })}

      <Button
        variant="outline"
        onClick={handleCreate}
        disabled={isCreating}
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
              onClick={handleDelete}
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
  const { user, token } = useAuth();
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [isDownloading, setIsDownloading] = useState(false);

  const form = useQuery(api.forms.getById, token && id ? { token, id: id as any } : "skip");
  const employmentEntries = useQuery(api.employment.listByForm, token && id ? { token, formId: id as any } : "skip");
  const airframeEntries = useQuery(api.airframeExperience.listByForm, token && id ? { token, formId: id as any } : "skip");
  const powerplantEntries = useQuery(api.powerplantExperience.listByForm, token && id ? { token, formId: id as any } : "skip");
  const avionicsEntries = useQuery(api.avionicsExperience.listByForm, token && id ? { token, formId: id as any } : "skip");

  const updateFormFn = useMutation(api.forms.update);
  const generatePdf = useAction(api.pdfExport.generateFormPdf);

  const formLoading = form === undefined;
  const employmentLoading = employmentEntries === undefined;

  const debouncedSave = useCallback(
    (() => {
      let timeout: NodeJS.Timeout;
      return (data: Partial<WorkHistoryForm>) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
          setSaveStatus("saving");
          if (!token || !id) return;
          updateFormFn({ token, id: id as any, ...data } as any)
            .then(() => {
              setSaveStatus("saved");
              setTimeout(() => setSaveStatus("idle"), 2000);
            })
            .catch(() => {
              toast({
                title: "Error",
                description: "Failed to save changes",
                variant: "destructive",
              });
              setSaveStatus("idle");
            });
        }, 300);
      };
    })(),
    [updateFormFn, token, id]
  );

  const handleFieldChange = (field: keyof WorkHistoryForm, value: any) => {
    debouncedSave({ [field]: value });
  };

  const handleDownloadPDF = async () => {
    if (!id || !token) return;

    setIsDownloading(true);
    try {
      const result = await generatePdf({ token, formId: id as any });

      const pdfUrl = typeof result === "string" ? result : result?.url;
      if (!pdfUrl) {
        throw new Error("No PDF URL returned");
      }

      // Fetch as blob to bypass cross-origin download restrictions
      const response = await fetch(pdfUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = (typeof result === "object" && result?.filename) || "work-history.pdf";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);

      toast({
        title: "Success",
        description: "PDF downloaded successfully",
      });
    } catch (error) {
      console.error("PDF download error:", error);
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
                    ({(employmentEntries || []).length} entries)
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-6">
                <EmploymentHistorySection formId={id!} entries={employmentEntries || []} />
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
                    ({(airframeEntries || []).length} entries)
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-6">
                <AircraftExperienceSection
                  formId={id!}
                  entries={airframeEntries || []}
                  type="airframe"
                  form={form!}
                  employmentEntries={employmentEntries || []}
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
                    ({(powerplantEntries || []).length} entries)
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-6">
                <AircraftExperienceSection
                  formId={id!}
                  entries={powerplantEntries || []}
                  type="powerplant"
                  form={form!}
                  employmentEntries={employmentEntries || []}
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
                    ({(avionicsEntries || []).length} entries)
                  </span>
                </div>
              </AccordionTrigger>
              <AccordionContent className="pt-4 pb-6">
                <AircraftExperienceSection
                  formId={id!}
                  entries={avionicsEntries || []}
                  type="avionics"
                  form={form!}
                  employmentEntries={employmentEntries || []}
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
