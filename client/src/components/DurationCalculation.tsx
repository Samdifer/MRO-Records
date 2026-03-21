import { useEffect, useState, useRef } from "react";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { calculateDurationInMonths, formatDuration } from "@/lib/durationUtils";
interface EmploymentEntry {
  id: string;
  _id?: string;
  companyName: string | null;
  startDate: string | null;
  endDate: string | null;
  countAsAviationExperience?: boolean | null;
  [key: string]: any;
}

interface DurationCalculationProps {
  employmentEntries: EmploymentEntry[];
  currentEmploymentHireDate?: string | null;
  selectedEmploymentIds?: string[] | null;
  includeCurrentEmployment?: boolean;
  useManualDuration?: boolean;
  manualYears?: number;
  manualMonths?: number;
  onDurationChange: (data: {
    selectedEmploymentIds?: string[];
    includeCurrentEmployment?: boolean;
    useManualDuration?: boolean;
    manualYears?: number;
    manualMonths?: number;
    calculatedDurationMonths: number;
  }) => void;
}

export function DurationCalculation({
  employmentEntries,
  currentEmploymentHireDate,
  selectedEmploymentIds = [],
  includeCurrentEmployment = false,
  useManualDuration = false,
  manualYears = 0,
  manualMonths = 0,
  onDurationChange,
}: DurationCalculationProps) {
  const [localSelectedIds, setLocalSelectedIds] = useState<string[]>(selectedEmploymentIds || []);
  const [localIncludeCurrent, setLocalIncludeCurrent] = useState(includeCurrentEmployment);
  const [localUseManual, setLocalUseManual] = useState(useManualDuration);
  const [localManualYears, setLocalManualYears] = useState(manualYears);
  const [localManualMonths, setLocalManualMonths] = useState(manualMonths);

  const onDurationChangeRef = useRef(onDurationChange);
  const employmentEntriesRef = useRef(employmentEntries);
  const currentEmploymentHireDateRef = useRef(currentEmploymentHireDate);
  
  onDurationChangeRef.current = onDurationChange;
  employmentEntriesRef.current = employmentEntries;
  currentEmploymentHireDateRef.current = currentEmploymentHireDate;

  const hasEmploymentHistory = employmentEntries.length > 0;
  const hasCurrentEmployment = !!currentEmploymentHireDate;

  useEffect(() => {
    const newIds = selectedEmploymentIds || [];
    setLocalSelectedIds((current) => {
      const idsMatch = 
        newIds.length === current.length &&
        newIds.every((id) => current.includes(id));
      
      return idsMatch ? current : newIds;
    });
  }, [selectedEmploymentIds]);

  useEffect(() => {
    setLocalIncludeCurrent((current) => 
      includeCurrentEmployment === current ? current : includeCurrentEmployment
    );
  }, [includeCurrentEmployment]);

  useEffect(() => {
    setLocalUseManual((current) => 
      useManualDuration === current ? current : useManualDuration
    );
  }, [useManualDuration]);

  useEffect(() => {
    setLocalManualYears((current) => 
      manualYears === current ? current : manualYears
    );
  }, [manualYears]);

  useEffect(() => {
    setLocalManualMonths((current) => 
      manualMonths === current ? current : manualMonths
    );
  }, [manualMonths]);

  useEffect(() => {
    let totalMonths = 0;

    if (localUseManual) {
      totalMonths = (localManualYears * 12) + localManualMonths;
    } else {
      if (localIncludeCurrent && currentEmploymentHireDateRef.current) {
        totalMonths += calculateDurationInMonths(currentEmploymentHireDateRef.current, null);
      }

      localSelectedIds.forEach((employmentId) => {
        const employment = employmentEntriesRef.current.find((e) => e.id === employmentId);
        // Only count employment entries that are marked to count as aviation experience
        if (employment && (employment.countAsAviationExperience ?? true)) {
          totalMonths += calculateDurationInMonths(employment.startDate, employment.endDate);
        }
      });
    }

    onDurationChangeRef.current({
      selectedEmploymentIds: localSelectedIds,
      includeCurrentEmployment: localIncludeCurrent,
      useManualDuration: localUseManual,
      manualYears: localManualYears,
      manualMonths: localManualMonths,
      calculatedDurationMonths: totalMonths,
    });
  }, [
    localSelectedIds,
    localIncludeCurrent,
    localUseManual,
    localManualYears,
    localManualMonths,
  ]);

  const handleEmploymentToggle = (employmentId: string, checked: boolean) => {
    setLocalSelectedIds((prev) =>
      checked ? [...prev, employmentId] : prev.filter((id) => id !== employmentId)
    );
  };

  const handleCurrentEmploymentToggle = (checked: boolean) => {
    setLocalIncludeCurrent(checked);
  };

  const handleOtherToggle = (checked: boolean) => {
    setLocalUseManual(checked);
    if (checked) {
      setLocalSelectedIds([]);
      setLocalIncludeCurrent(false);
    }
  };

  const calculateTotalMonths = () => {
    if (localUseManual) {
      return (localManualYears * 12) + localManualMonths;
    }

    let totalMonths = 0;
    if (localIncludeCurrent && currentEmploymentHireDate) {
      totalMonths += calculateDurationInMonths(currentEmploymentHireDate, null);
    }
    localSelectedIds.forEach((employmentId) => {
      const employment = employmentEntries.find((e) => e.id === employmentId);
      // Only count employment entries that are marked to count as aviation experience
      if (employment && (employment.countAsAviationExperience ?? true)) {
        totalMonths += calculateDurationInMonths(employment.startDate, employment.endDate);
      }
    });
    return totalMonths;
  };

  const totalMonths = calculateTotalMonths();

  return (
    <div className="space-y-4 border-t pt-4 mt-4">
      <div>
        <h5 className="font-medium text-sm mb-3">Duration Calculation (Optional)</h5>
        <p className="text-xs text-muted-foreground mb-3">
          Select previous employers to automatically calculate experience duration for this entry
        </p>
      </div>

      <div className="space-y-3">
        {hasCurrentEmployment && (
          <div className="flex items-center space-x-2">
            <Checkbox
              id="current-employment"
              checked={localIncludeCurrent}
              onCheckedChange={handleCurrentEmploymentToggle}
              disabled={localUseManual}
              data-testid="checkbox-current-employment"
            />
            <div className="flex-1 flex items-center gap-2">
              <Label htmlFor="current-employment" className="cursor-pointer text-sm font-normal">
                Current Employment (Elevate MRO)
              </Label>
              {currentEmploymentHireDate && (
                <span className="text-xs text-muted-foreground">
                  ({formatDuration(calculateDurationInMonths(currentEmploymentHireDate, null))})
                </span>
              )}
            </div>
          </div>
        )}

        {hasEmploymentHistory && employmentEntries.map((employment) => {
          const duration = calculateDurationInMonths(employment.startDate, employment.endDate);
          const countsAsAviation = employment.countAsAviationExperience ?? true;
          return (
            <div key={employment.id} className="flex items-center space-x-2">
              <Checkbox
                id={`employment-${employment.id}`}
                checked={localSelectedIds.includes(employment.id)}
                onCheckedChange={(checked) => handleEmploymentToggle(employment.id, checked as boolean)}
                disabled={localUseManual || !countsAsAviation}
                data-testid={`checkbox-employment-${employment.id}`}
              />
              <div className="flex-1 flex items-center gap-2">
                <Label 
                  htmlFor={`employment-${employment.id}`} 
                  className={`cursor-pointer text-sm font-normal ${!countsAsAviation ? 'line-through text-muted-foreground' : ''}`}
                >
                  {employment.companyName || "Unnamed Company"}
                  {!countsAsAviation && <span className="ml-1 text-xs">(excluded from aviation experience)</span>}
                </Label>
                <span className={`text-xs text-muted-foreground whitespace-nowrap ${!countsAsAviation ? 'line-through' : ''}`}>
                  ({formatDuration(duration)})
                </span>
              </div>
            </div>
          );
        })}

        {(!hasEmploymentHistory && hasCurrentEmployment) && (
          <p className="text-xs text-muted-foreground italic">
            No previous employment history available
          </p>
        )}

        <div className="border-t pt-3 mt-3">
          <div className="flex items-start space-x-2 mb-3">
            <Checkbox
              id="manual-duration"
              checked={localUseManual}
              onCheckedChange={handleOtherToggle}
              data-testid="checkbox-manual-duration"
            />
            <Label htmlFor="manual-duration" className="cursor-pointer text-sm font-normal">
              Other (Manual Entry)
            </Label>
          </div>

          {localUseManual && (
            <div className="grid grid-cols-2 gap-3 ml-6">
              <div className="space-y-2">
                <Label className="text-xs">Years</Label>
                <Input
                  type="number"
                  min="0"
                  value={localManualYears}
                  onChange={(e) => setLocalManualYears(parseInt(e.target.value) || 0)}
                  data-testid="input-manual-years"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Months</Label>
                <Input
                  type="number"
                  min="0"
                  max="11"
                  value={localManualMonths}
                  onChange={(e) => setLocalManualMonths(parseInt(e.target.value) || 0)}
                  data-testid="input-manual-months"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="bg-muted/50 rounded-md p-3 mt-4">
        <p className="text-sm font-medium">
          Total experience duration: <span className="text-primary">{formatDuration(totalMonths)}</span>
        </p>
      </div>
    </div>
  );
}
