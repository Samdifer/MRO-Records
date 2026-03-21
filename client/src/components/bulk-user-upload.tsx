import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { Download, Upload, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import Papa from "papaparse";
import * as XLSX from "xlsx";

type ParsedUser = {
  Email?: string;
  Password?: string;
  "Full Name"?: string;
  Role?: string;
  "Job Title"?: string;
  "Technician Level"?: string;
  "Employee Number"?: string;
  "Date of Hire"?: string;
  "Base of Operations"?: string;
  // Support camelCase versions too
  email?: string;
  password?: string;
  fullName?: string;
  role?: string;
  jobTitle?: string;
  technicianLevel?: string;
  employeeNumber?: string;
  dateOfHire?: string;
  baseOfOperations?: string;
};

type UploadResult = {
  successful: Array<{ row: number; email: string; fullName: string }>;
  failed: Array<{ row: number; email: string; error: string }>;
};

type ValidationError = {
  row: number;
  field: string;
  error: string;
};

export function BulkUserUpload({ open, onOpenChange, onSuccess }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const { toast } = useToast();
  const { token } = useAuth();
  const createUser = useAction(api.admin.createUser);
  const [file, setFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<ParsedUser[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const validateCSVData = (data: ParsedUser[]): ValidationError[] => {
    const errors: ValidationError[] = [];
    const emailSet = new Set<string>();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // Check if required columns exist in first row (check property existence, not value truthiness)
    if (data.length > 0) {
      const firstRow = data[0];
      const hasEmail = 'Email' in firstRow || 'email' in firstRow;
      const hasPassword = 'Password' in firstRow || 'password' in firstRow;
      const hasFullName = 'Full Name' in firstRow || 'fullName' in firstRow;

      if (!hasEmail) {
        errors.push({
          row: 0,
          field: "Email",
          error: "Missing required column: Email",
        });
      }
      if (!hasPassword) {
        errors.push({
          row: 0,
          field: "Password",
          error: "Missing required column: Password",
        });
      }
      if (!hasFullName) {
        errors.push({
          row: 0,
          field: "Full Name",
          error: "Missing required column: Full Name",
        });
      }

      // If required columns are missing, don't validate rows
      if (!hasEmail || !hasPassword || !hasFullName) {
        return errors;
      }
    }

    // Validate each row
    data.forEach((row, index) => {
      const rowNumber = index + 2; // +2 because row 1 is headers
      const email = row.Email || row.email;
      const password = row.Password || row.password;
      const fullName = row["Full Name"] || row.fullName;

      // Check required fields
      if (!email || email.trim() === "") {
        errors.push({
          row: rowNumber,
          field: "Email",
          error: "Email is required",
        });
      } else {
        // Validate email format
        if (!emailRegex.test(email.trim())) {
          errors.push({
            row: rowNumber,
            field: "Email",
            error: "Invalid email format",
          });
        }
        // Check for duplicate emails
        const normalizedEmail = email.trim().toLowerCase();
        if (emailSet.has(normalizedEmail)) {
          errors.push({
            row: rowNumber,
            field: "Email",
            error: "Duplicate email in CSV",
          });
        } else {
          emailSet.add(normalizedEmail);
        }
      }

      if (!password || password.trim() === "") {
        errors.push({
          row: rowNumber,
          field: "Password",
          error: "Password is required",
        });
      } else if (password.trim().length < 8) {
        errors.push({
          row: rowNumber,
          field: "Password",
          error: "Password must be at least 8 characters",
        });
      }

      if (!fullName || fullName.trim() === "") {
        errors.push({
          row: rowNumber,
          field: "Full Name",
          error: "Full Name is required",
        });
      }
    });

    return errors;
  };

  const getUserTemplateAction = useAction(api.admin.getUserTemplate);

  const handleDownloadTemplate = async () => {
    try {
      if (!token) throw new Error("Not authenticated");
      const csvString = await getUserTemplateAction({ token });
      const blob = new Blob([csvString], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "user-upload-template.csv";
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Template Downloaded",
        description: "Fill in the template with your user data and upload it back.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to download template",
        variant: "destructive",
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setParsedData([]);
    setValidationErrors([]);
    setUploadResult(null);

    // Parse the file
    const fileExtension = selectedFile.name.split(".").pop()?.toLowerCase();

    if (fileExtension === "csv") {
      // Parse CSV
      Papa.parse(selectedFile, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const data = results.data as ParsedUser[];
          setParsedData(data);
          const errors = validateCSVData(data);
          setValidationErrors(errors);
          
          if (errors.length > 0) {
            toast({
              title: "Validation Errors Found",
              description: `Found ${errors.length} error${errors.length > 1 ? "s" : ""} in the CSV file`,
              variant: "destructive",
            });
          }
        },
        error: (error) => {
          toast({
            title: "Error",
            description: `Failed to parse CSV: ${error.message}`,
            variant: "destructive",
          });
        },
      });
    } else if (fileExtension === "xlsx" || fileExtension === "xls") {
      // Parse Excel
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: "array" });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const jsonData = XLSX.utils.sheet_to_json(firstSheet) as ParsedUser[];
          setParsedData(jsonData);
          const errors = validateCSVData(jsonData);
          setValidationErrors(errors);
          
          if (errors.length > 0) {
            toast({
              title: "Validation Errors Found",
              description: `Found ${errors.length} error${errors.length > 1 ? "s" : ""} in the file`,
              variant: "destructive",
            });
          }
        } catch (error) {
          toast({
            title: "Error",
            description: "Failed to parse Excel file",
            variant: "destructive",
          });
        }
      };
      reader.readAsArrayBuffer(selectedFile);
    } else {
      toast({
        title: "Error",
        description: "Please upload a CSV or Excel file",
        variant: "destructive",
      });
    }
  };

  const handleUpload = async () => {
    if (parsedData.length === 0) {
      toast({
        title: "Error",
        description: "No data to upload",
        variant: "destructive",
      });
      return;
    }

    // Preflight check: block upload if validation errors exist
    if (validationErrors.length > 0) {
      toast({
        title: "Validation Errors",
        description: `Please fix ${validationErrors.length} error${validationErrors.length > 1 ? "s" : ""} before uploading`,
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);
    try {
      // Transform data to match API expectations
      const users = parsedData.map((row) => ({
        email: (row.Email || row.email) as string,
        password: (row.Password || row.password) as string,
        fullName: (row["Full Name"] || row.fullName) as string,
        role: ((row.Role || row.role)?.toLowerCase() || "user") as string,
        roleTitle: row["Job Title"] || row.jobTitle || null,
        technicianLevel: row["Technician Level"] || row.technicianLevel || null,
        employeeNumber: row["Employee Number"] || row.employeeNumber || null,
        dateOfHire: row["Date of Hire"] || row.dateOfHire || null,
        baseOfOperations: row["Base of Operations"] || row.baseOfOperations || null,
      }));

      const successful: UploadResult["successful"] = [];
      const failed: UploadResult["failed"] = [];

      // Create each user individually via Convex action
      for (let i = 0; i < users.length; i++) {
        const user = users[i];
        try {
          await createUser({
            token: token!,
            email: user.email,
            password: user.password,
            fullName: user.fullName,
            role: user.role,
            roleTitle: user.roleTitle || undefined,
            technicianLevel: user.technicianLevel || undefined,
            employeeNumber: user.employeeNumber || undefined,
            dateOfHire: user.dateOfHire || undefined,
            baseOfOperations: user.baseOfOperations || undefined,
          });
          successful.push({ row: i + 2, email: user.email, fullName: user.fullName });
        } catch (err: any) {
          failed.push({ row: i + 2, email: user.email, error: err.message || "Failed to create user" });
        }
      }

      const normalizedResult: UploadResult = { successful, failed };
      setUploadResult(normalizedResult);

      // Convex is reactive, but call onSuccess to signal completion
      onSuccess();

      if (normalizedResult.successful.length > 0) {
        toast({
          title: "Upload Complete",
          description: `Successfully created ${normalizedResult.successful.length} user${normalizedResult.successful.length > 1 ? "s" : ""}`,
        });
      }

      if (normalizedResult.failed.length > 0) {
        toast({
          title: normalizedResult.successful.length > 0 ? "Partial Success" : "Upload Failed",
          description: normalizedResult.successful.length > 0
            ? `${normalizedResult.successful.length} user${normalizedResult.successful.length > 1 ? "s" : ""} created, ${normalizedResult.failed.length} failed`
            : `${normalizedResult.failed.length} user${normalizedResult.failed.length > 1 ? "s" : ""} failed validation`,
          variant: "destructive",
        });
      }

      if (normalizedResult.successful.length === 0 && normalizedResult.failed.length === 0) {
        toast({
          title: "No Results",
          description: "No users were processed",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to upload users",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setParsedData([]);
    setValidationErrors([]);
    setUploadResult(null);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Bulk User Upload</DialogTitle>
          <DialogDescription>
            Upload multiple users at once using a CSV or Excel file
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Step 1: Download Template */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-medium text-primary">
                  1
                </div>
                <div className="flex-1">
                  <h4 className="font-medium mb-2">Download Template</h4>
                  <p className="text-sm text-muted-foreground mb-3">
                    Download the template file with required columns and example data
                  </p>
                  <Button onClick={handleDownloadTemplate} variant="outline" size="sm" data-testid="button-download-template">
                    <Download className="h-4 w-4 mr-2" />
                    Download Template
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Step 2: Upload File */}
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-medium text-primary">
                  2
                </div>
                <div className="flex-1">
                  <h4 className="font-medium mb-2">Upload Completed File</h4>
                  <p className="text-sm text-muted-foreground mb-3">
                    Fill in the template and upload it (CSV or XLSX format)
                  </p>
                  <input
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleFileChange}
                    className="block w-full text-sm text-muted-foreground
                      file:mr-4 file:py-2 file:px-4
                      file:rounded-md file:border-0
                      file:text-sm file:font-medium
                      file:bg-primary file:text-primary-foreground
                      hover:file:bg-primary/90
                      file:cursor-pointer cursor-pointer"
                    data-testid="input-upload-file"
                  />
                  {file && (
                    <p className="text-sm text-muted-foreground mt-2">
                      Selected: {file.name} ({parsedData.length} users found)
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Validation Errors */}
          {validationErrors.length > 0 && !uploadResult && (
            <Card className="border-destructive">
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    <XCircle className="h-6 w-6 text-destructive" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium mb-2 text-destructive">
                      Validation Errors ({validationErrors.length})
                    </h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Please fix these errors in your CSV file before uploading
                    </p>
                    <div className="bg-destructive/10 rounded-md p-4 max-h-64 overflow-y-auto" data-testid="validation-errors-list">
                      <div className="space-y-2">
                        {validationErrors.map((error, index) => (
                          <div key={index} className="text-sm flex items-start gap-2">
                            <Badge variant="outline" className="font-mono text-xs flex-shrink-0">
                              {error.row === 0 ? "File" : `Row ${error.row}`}
                            </Badge>
                            <div className="flex-1">
                              <span className="font-medium">{error.field}:</span>{" "}
                              <span className="text-destructive">{error.error}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Step 3: Preview & Upload */}
          {parsedData.length > 0 && !uploadResult && validationErrors.length === 0 && (
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-medium text-primary">
                    3
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium mb-2">Preview & Confirm</h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Review the parsed data before uploading
                    </p>
                    <div className="bg-muted/50 rounded-md p-4 mb-3 max-h-48 overflow-y-auto">
                      <div className="text-sm space-y-1">
                        {parsedData.slice(0, 5).map((user, index) => (
                          <div key={index} className="flex items-center gap-2">
                            <Badge variant="outline" className="font-mono text-xs">
                              {index + 2}
                            </Badge>
                            <span className="font-medium">{user["Full Name"]}</span>
                            <span className="text-muted-foreground">({user.Email})</span>
                          </div>
                        ))}
                        {parsedData.length > 5 && (
                          <p className="text-muted-foreground italic">
                            ... and {parsedData.length - 5} more
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Results */}
          {uploadResult && (
            <Card>
              <CardContent className="pt-6">
                <h4 className="font-medium mb-4">Upload Results</h4>
                <div className="space-y-4">
                  {uploadResult.successful && uploadResult.successful.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle2 className="h-5 w-5 text-green-600" />
                        <h5 className="font-medium">Successfully Created ({uploadResult.successful.length})</h5>
                      </div>
                      <div className="bg-green-50 dark:bg-green-950/20 rounded-md p-3 max-h-32 overflow-y-auto">
                        {uploadResult.successful.map((result) => (
                          <div key={result.row} className="text-sm flex items-center gap-2">
                            <Badge variant="outline" className="font-mono text-xs">
                              Row {result.row}
                            </Badge>
                            <span>{result.fullName} ({result.email})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {uploadResult.failed && uploadResult.failed.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <XCircle className="h-5 w-5 text-red-600" />
                        <h5 className="font-medium">Failed ({uploadResult.failed.length})</h5>
                      </div>
                      <div className="bg-red-50 dark:bg-red-950/20 rounded-md p-3 max-h-32 overflow-y-auto">
                        {uploadResult.failed.map((result) => (
                          <div key={result.row} className="text-sm space-y-1 mb-2">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="font-mono text-xs">
                                Row {result.row}
                              </Badge>
                              <span>{result.email}</span>
                            </div>
                            <div className="flex items-center gap-2 text-red-600">
                              <AlertCircle className="h-3 w-3" />
                              <span className="text-xs">{result.error}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose} data-testid="button-cancel-upload">
            {uploadResult ? "Close" : "Cancel"}
          </Button>
          {!uploadResult && parsedData.length > 0 && (
            <Button 
              onClick={handleUpload} 
              disabled={isUploading || validationErrors.length > 0} 
              data-testid="button-confirm-upload"
            >
              <Upload className="h-4 w-4 mr-2" />
              {isUploading 
                ? "Uploading..." 
                : validationErrors.length > 0
                  ? `Fix ${validationErrors.length} Error${validationErrors.length > 1 ? "s" : ""} First`
                  : `Upload ${parsedData.length} User${parsedData.length > 1 ? "s" : ""}`
              }
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
