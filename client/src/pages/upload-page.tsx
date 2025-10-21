import { useState, useEffect, useRef } from "react";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Upload, FileText, BookOpen, AlertCircle, CheckCircle, XCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { DocumentsTable } from "@/components/documents-table";
import { useLocation } from "wouter";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProcessingModal } from "@/components/ProcessingModal";

export default function UploadPage() {
  const [documentType, setDocumentType] = useState<"resume" | "training">("resume");
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [showErrorDialog, setShowErrorDialog] = useState(false);
  const [errorMessage, setErrorMessage] = useState({ title: "", description: "" });
  const [showProcessingModal, setShowProcessingModal] = useState(false);
  const [processingDocumentId, setProcessingDocumentId] = useState<string | null>(null);
  const [processingDocumentType, setProcessingDocumentType] = useState<"resume" | "training" | null>(null);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [processingStatus, setProcessingStatus] = useState<"processing" | "completed" | "failed">("processing");
  const [processingError, setProcessingError] = useState<string | undefined>();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const previousDocumentsRef = useRef<any[]>([]);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Fetch uploaded documents
  const { data: documents = [], isLoading: documentsLoading } = useQuery<any[]>({
    queryKey: ["/api/uploads"],
    refetchInterval: (query) => {
      // Poll every 2 seconds if there are processing documents
      const hasProcessing = query.state.data?.some((doc: any) => 
        doc.task?.status === "processing" || doc.task?.status === "queued"
      );
      return hasProcessing ? 2000 : false;
    },
  });

  // Check if user has an active work history form
  const { data: activeForm } = useQuery<any>({
    queryKey: ["/api/work-history/active"],
  });

  // Poll for processing status when modal is open
  useEffect(() => {
    if (!showProcessingModal || !processingDocumentId || !processingDocumentType) {
      return;
    }

    // Initial poll
    const pollStatus = async () => {
      try {
        const response = await fetch(`/api/processing/status/${processingDocumentType}/${processingDocumentId}`, {
          credentials: 'include',
        });
        
        if (!response.ok) {
          // Task not found or error
          return;
        }
        
        const data = await response.json();
        setProcessingProgress(data.progress || 0);
        
        if (data.status === "completed") {
          setProcessingStatus("completed");
          setProcessingProgress(100); // Force to 100% for consistent UX
          // Clear polling
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
          // Redirect to forms page after 2 seconds
          setTimeout(() => {
            setShowProcessingModal(false);
            setProcessingDocumentId(null);
            setProcessingDocumentType(null);
            navigate("/forms");
            queryClient.invalidateQueries({ queryKey: ["/api/work-history/active"] });
            queryClient.invalidateQueries({ queryKey: ["/api/uploads"] });
          }, 2000);
        } else if (data.status === "failed") {
          setProcessingStatus("failed");
          setProcessingError(data.errorMessage || "Processing failed");
          // Clear polling
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
        }
      } catch (error) {
        console.error("Error polling status:", error);
      }
    };

    // Poll immediately
    pollStatus();
    
    // Then poll every 2 seconds
    pollingIntervalRef.current = setInterval(pollStatus, 2000);
    
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [showProcessingModal, processingDocumentId, processingDocumentType, navigate]);

  // Watch for processing completion (only when not using processing modal)
  useEffect(() => {
    // Skip this legacy flow if processing modal is active
    if (showProcessingModal || processingDocumentId) {
      return;
    }
    
    if (!documents || documents.length === 0) {
      previousDocumentsRef.current = [];
      return;
    }

    // Check if any document just completed processing
    documents.forEach((doc: any) => {
      const previousDoc = previousDocumentsRef.current.find((d: any) => d.id === doc.id);
      
      // Check if this is a resume that just completed
      if (
        doc.documentType === "resume" &&
        doc.task?.status === "completed" &&
        previousDoc?.task?.status === "processing"
      ) {
        setShowSuccessDialog(true);
      }
    });

    // Update reference
    previousDocumentsRef.current = documents;
  }, [documents, showProcessingModal, processingDocumentId]);

  // Validate file type
  const validateFileType = (file: File): { valid: boolean; error?: { title: string; description: string } } => {
    const allowedExtensions = ['.pdf', '.doc', '.docx', '.rtf', '.txt'];
    const fileName = file.name.toLowerCase();
    const fileExtension = '.' + fileName.split('.').pop();
    
    if (!allowedExtensions.includes(fileExtension)) {
      const isLegacyDoc = fileExtension === '.doc';
      return {
        valid: false,
        error: {
          title: "Unsupported File Type",
          description: isLegacyDoc 
            ? `The file "${file.name}" appears to be a legacy Word document. While .doc files are supported, please ensure it's a valid Microsoft Word 97-2003 document. If you continue to experience issues, try converting it to .docx or PDF format.`
            : `The file "${file.name}" has an unsupported file type (${fileExtension}). Please upload one of the following formats: PDF (.pdf), Word (.doc, .docx), RTF (.rtf), or plain text (.txt).`
        }
      };
    }
    
    return { valid: true };
  };

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      setUploading(true);
      setUploadProgress(0);
      setUploadStatus("uploading");

      try {
        // Step 1: Get presigned URL
        setUploadProgress(10);
        const response = await apiRequest("POST", "/api/upload/presigned-url", {
          filename: file.name,
          contentType: file.type,
        });
        const { url, objectPath } = await response.json();

        // Step 2: Upload to object storage
        setUploadProgress(30);
        const uploadResponse = await fetch(url, {
          method: "PUT",
          headers: { "Content-Type": file.type },
          body: file,
        });

        if (!uploadResponse.ok) {
          throw new Error("Failed to upload file to storage");
        }

        setUploadProgress(70);

        // Step 3: Complete upload and create processing task
        const completeResponse = await apiRequest("POST", "/api/upload/complete", {
          objectPath,
          filename: file.name,
          fileSize: file.size,
          mimeType: file.type,
          documentType,
        });
        const result = await completeResponse.json();

        setUploadProgress(100);
        setUploadStatus("success");
        return result;
      } catch (error: any) {
        setUploadStatus("error");
        
        // Check if this is a file type mismatch error
        if (error.message && error.message.includes('File type mismatch')) {
          // Extract the detailed message from the error
          try {
            const errorData = JSON.parse(error.message.split('400: ')[1] || '{}');
            if (errorData.message) {
              setErrorMessage({
                title: "File Type Mismatch",
                description: errorData.message
              });
              setShowErrorDialog(true);
            }
          } catch (parseError) {
            // Fallback if parsing fails
            setErrorMessage({
              title: "File Type Mismatch",
              description: "The uploaded file's actual content doesn't match its file extension. Please ensure the file has the correct extension or re-save it in the proper format."
            });
            setShowErrorDialog(true);
          }
        }
        
        throw error;
      } finally {
        setUploading(false);
      }
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/uploads"] });
      
      // For resume uploads, show processing modal
      if (documentType === "resume" && data.id) {
        setProcessingDocumentId(data.id);
        setProcessingDocumentType("resume");
        setProcessingProgress(10);
        setProcessingStatus("processing");
        setProcessingError(undefined);
        setShowProcessingModal(true);
      } else {
        // For training documents, just show toast
        toast({
          title: "Upload successful",
          description: `Your ${documentType === "training" ? "training document" : "document"} has been queued for processing.`,
        });
      }
      
      setTimeout(() => {
        setUploadStatus("idle");
        setUploadProgress(0);
      }, 3000);
    },
    onError: (error: any) => {
      // Only show toast if we didn't already show the error dialog
      if (!error.message || !error.message.includes('File type mismatch')) {
        toast({
          title: "Upload failed",
          description: error.message || "Failed to upload document",
          variant: "destructive",
        });
      }
      setTimeout(() => {
        setUploadStatus("idle");
        setUploadProgress(0);
      }, 3000);
    },
  });

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      
      // Validate file type first
      const validation = validateFileType(file);
      if (!validation.valid && validation.error) {
        setErrorMessage(validation.error);
        setShowErrorDialog(true);
        return;
      }
      
      if (file.size > 10 * 1024 * 1024) {
        setErrorMessage({
          title: "File Too Large",
          description: `The file "${file.name}" exceeds the maximum size limit of 10MB. Please reduce the file size or split it into smaller documents.`
        });
        setShowErrorDialog(true);
        return;
      }
      
      // For resume uploads, show confirmation if there's an active form
      if (documentType === "resume" && activeForm) {
        setPendingFile(file);
        setShowConfirmDialog(true);
      } else {
        uploadMutation.mutate(file);
      }
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      
      // Validate file type first
      const validation = validateFileType(file);
      if (!validation.valid && validation.error) {
        setErrorMessage(validation.error);
        setShowErrorDialog(true);
        e.target.value = '';
        return;
      }
      
      if (file.size > 10 * 1024 * 1024) {
        setErrorMessage({
          title: "File Too Large",
          description: `The file "${file.name}" exceeds the maximum size limit of 10MB. Please reduce the file size or split it into smaller documents.`
        });
        setShowErrorDialog(true);
        e.target.value = '';
        return;
      }
      
      // For resume uploads, show confirmation if there's an active form
      if (documentType === "resume" && activeForm) {
        setPendingFile(file);
        setShowConfirmDialog(true);
      } else {
        uploadMutation.mutate(file);
      }
    }
    // Reset file input
    e.target.value = '';
  };

  const handleConfirmUpload = () => {
    if (pendingFile) {
      uploadMutation.mutate(pendingFile);
      setPendingFile(null);
    }
    setShowConfirmDialog(false);
  };

  const handleCancelUpload = () => {
    setPendingFile(null);
    setShowConfirmDialog(false);
  };

  const handleBrowseClick = () => {
    const fileInput = document.getElementById("file-upload") as HTMLInputElement;
    if (fileInput) {
      fileInput.click();
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-6">
          <div>
            <h1 className="text-3xl font-medium mb-2">Upload Documents</h1>
            <p className="text-muted-foreground">
              Upload resumes or training documents for AI-powered extraction and processing
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Select Document Type</CardTitle>
              <CardDescription>
                Choose the type of document you want to upload to route it to the correct processing workflow
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RadioGroup
                value={documentType}
                onValueChange={(value) => setDocumentType(value as "resume" | "training")}
                className="grid grid-cols-1 md:grid-cols-2 gap-4"
              >
                <div>
                  <RadioGroupItem
                    value="resume"
                    id="resume"
                    className="peer sr-only"
                  />
                  <Label
                    htmlFor="resume"
                    className="flex flex-col items-center justify-between rounded-lg border-2 border-muted bg-card p-6 hover-elevate active-elevate-2 cursor-pointer peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 transition-all"
                    data-testid="radio-resume"
                  >
                    <FileText className="h-10 w-10 mb-3 text-primary" />
                    <div className="space-y-1 text-center">
                      <p className="font-medium">Resume / CV</p>
                      <p className="text-sm text-muted-foreground">
                        Extract work history, certifications, and skills
                      </p>
                    </div>
                  </Label>
                </div>

                <div className="relative">
                  <RadioGroupItem
                    value="training"
                    id="training"
                    className="peer sr-only"
                  />
                  <Label
                    htmlFor="training"
                    className="flex flex-col items-center justify-between rounded-lg border-2 border-muted bg-card p-6 hover-elevate active-elevate-2 cursor-pointer peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 transition-all"
                    data-testid="radio-training"
                  >
                    <Badge 
                      variant="secondary" 
                      className="mb-3 text-sm px-4 py-1"
                      data-testid="badge-under-construction"
                    >
                      Under Construction
                    </Badge>
                    <BookOpen className="h-10 w-10 mb-3 text-chart-3" />
                    <div className="space-y-1 text-center">
                      <p className="font-medium">Training Document</p>
                      <p className="text-sm text-muted-foreground">
                        Map to training checklists and track progress
                      </p>
                    </div>
                  </Label>
                </div>
              </RadioGroup>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Document Format Guidelines</CardTitle>
              <CardDescription>
                Follow these guidelines to ensure successful document processing
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h4 className="font-medium text-sm mb-2">Supported File Formats</h4>
                  <ul className="space-y-1.5 text-sm text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span><strong>PDF</strong> (.pdf) - Recommended for best results</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span><strong>Microsoft Word</strong> (.docx, .doc) - Modern and legacy formats</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span><strong>Rich Text Format</strong> (.rtf)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span><strong>Plain Text</strong> (.txt)</span>
                    </li>
                  </ul>
                </div>
                <div>
                  <h4 className="font-medium text-sm mb-2">Resume Content Requirements</h4>
                  <ul className="space-y-1.5 text-sm text-muted-foreground">
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>Include your full name and contact information</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>List employment history with company names, job titles, and dates</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>Specify aircraft types worked on (make, model, series)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-primary mt-0.5">•</span>
                      <span>Include A&P certificate number if applicable</span>
                    </li>
                  </ul>
                </div>
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="text-sm">
                    <strong>File Naming Tip:</strong> Ensure your file has the correct extension. 
                    Our system validates actual file content to prevent processing errors from misnamed files.
                  </AlertDescription>
                </Alert>
              </div>
            </CardContent>
          </Card>

          <Card data-tour-id="upload-section">
            <CardHeader>
              <CardTitle>Upload File</CardTitle>
              <CardDescription>
                Drag and drop your file or click to browse
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className={`border-2 border-dashed rounded-lg p-12 text-center transition-all ${
                  dragActive
                    ? "border-primary bg-primary/5"
                    : "border-muted bg-card hover:border-primary/50 hover:bg-primary/5"
                }`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                <input
                  type="file"
                  id="file-upload"
                  className="hidden"
                  accept=".pdf,.doc,.docx,.rtf,.txt"
                  onChange={handleFileSelect}
                  disabled={uploading}
                  data-testid="input-file-upload"
                />
                <label
                  htmlFor="file-upload"
                  className="cursor-pointer flex flex-col items-center gap-3"
                >
                  <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                    <Upload className="h-8 w-8 text-primary" />
                  </div>
                  <div>
                    <p className="text-base font-medium mb-1">
                      Drop your {documentType === "resume" ? "resume" : "training document"} here or click to browse
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Supports PDF, Word (DOC/DOCX), RTF, and TXT files (max 10MB)
                    </p>
                  </div>
                  <Button 
                    type="button" 
                    disabled={uploading} 
                    onClick={handleBrowseClick}
                    data-testid="button-browse-files"
                  >
                    {uploading ? "Uploading..." : "Browse Files"}
                  </Button>
                </label>
              </div>

              {uploadStatus !== "idle" && (
                <div className="mt-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">
                      {uploadStatus === "uploading" && "Uploading..."}
                      {uploadStatus === "success" && "Upload Complete"}
                      {uploadStatus === "error" && "Upload Failed"}
                    </span>
                    <span className="text-sm text-muted-foreground">{uploadProgress}%</span>
                  </div>
                  <Progress value={uploadProgress} className="h-2" data-testid="progress-upload" />
                  {uploadStatus === "success" && (
                    <Alert className="border-success bg-success/5">
                      <CheckCircle className="h-4 w-4 text-success" />
                      <AlertDescription className="text-success">
                        Document uploaded successfully and queued for processing
                      </AlertDescription>
                    </Alert>
                  )}
                  {uploadStatus === "error" && (
                    <Alert variant="destructive">
                      <XCircle className="h-4 w-4" />
                      <AlertDescription>
                        Failed to upload document. Please try again.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
              )}

              <Alert className="mt-6">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {documentType === "resume" ? (
                    <>
                      <strong>Resume Processing:</strong> Our AI will extract personal information, employment history,
                      certifications, education, and skills to populate your KA-310/TR-1005 work history form.
                      You'll have the opportunity to review and edit all extracted data.
                    </>
                  ) : (
                    <>
                      <strong>Training Document Processing:</strong> The document will be analyzed to identify
                      completed training items and automatically map them to your training checklists. Any ambiguous
                      matches will be flagged for manual review.
                    </>
                  )}
                </AlertDescription>
              </Alert>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Uploaded Documents</CardTitle>
              <CardDescription>
                View and manage your uploaded documents. You can delete documents or manually trigger processing.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DocumentsTable 
                documents={documents}
                onDocumentDeleted={() => queryClient.invalidateQueries({ queryKey: ["/api/uploads"] })}
                onProcessingStarted={() => queryClient.invalidateQueries({ queryKey: ["/api/uploads"] })}
              />
            </CardContent>
          </Card>

          <div className="bg-muted/50 rounded-lg p-6">
            <h3 className="font-medium mb-3">Processing Information</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li className="flex items-start gap-2">
                <span className="text-primary mt-0.5">•</span>
                <span>Documents are processed using OpenAI GPT-5 for high-accuracy data extraction</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary mt-0.5">•</span>
                <span>Extracted data will be applied to your account regardless of the name in the document</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary mt-0.5">•</span>
                <span>All extracted data is saved as drafts requiring your review before submission</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-primary mt-0.5">•</span>
                <span>Processing typically takes 30-60 seconds depending on document complexity</span>
              </li>
            </ul>
          </div>
        </div>
      </main>

      {/* Confirmation Dialog */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent data-testid="dialog-confirm-upload">
          <AlertDialogHeader>
            <AlertDialogTitle>Overwrite Existing Work History?</AlertDialogTitle>
            <AlertDialogDescription>
              Processing this document will replace your current work history form and all associated data 
              (employment entries, aircraft experience, etc.). This action cannot be undone.
            </AlertDialogDescription>
            {activeForm && (
              <div className="mt-3 p-3 bg-muted rounded-md">
                <p className="text-sm font-medium">Current active form:</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {activeForm.firstName} {activeForm.lastName}
                  {activeForm.dateOfHire && ` • Hired: ${new Date(activeForm.dateOfHire).toLocaleDateString()}`}
                </p>
              </div>
            )}
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleCancelUpload} data-testid="button-cancel-upload">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmUpload} data-testid="button-confirm-upload">
              Process & Overwrite
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Processing Complete Dialog */}
      {/* Processing Modal - Material Design */}
      <ProcessingModal
        isOpen={showProcessingModal}
        progress={processingProgress}
        status={processingStatus}
        errorMessage={processingError}
        onClose={() => {
          setShowProcessingModal(false);
          // Note: We don't clear processingDocumentId or stop polling
          // Processing continues in the background
        }}
      />

      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent data-testid="dialog-processing-complete">
          <DialogHeader>
            <div className="flex items-center justify-center mb-4">
              <div className="h-16 w-16 rounded-full bg-success/10 flex items-center justify-center">
                <CheckCircle className="h-10 w-10 text-success" />
              </div>
            </div>
            <DialogTitle className="text-center text-xl">Your resume has been processed</DialogTitle>
            <DialogDescription className="text-center">
              Your work history data has been successfully extracted and is ready for review.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="sm:justify-center">
            <Button 
              onClick={() => {
                setShowSuccessDialog(false);
                navigate("/forms");
              }}
              data-testid="button-view-work-history"
            >
              View Work History Form
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* File Validation Error Dialog */}
      <AlertDialog open={showErrorDialog} onOpenChange={setShowErrorDialog}>
        <AlertDialogContent data-testid="dialog-file-error">
          <AlertDialogHeader>
            <div className="flex items-center justify-center mb-4">
              <div className="h-16 w-16 rounded-full bg-destructive/10 flex items-center justify-center">
                <XCircle className="h-10 w-10 text-destructive" />
              </div>
            </div>
            <AlertDialogTitle className="text-center">{errorMessage.title}</AlertDialogTitle>
            <AlertDialogDescription className="text-center">
              {errorMessage.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:justify-center">
            <AlertDialogAction 
              onClick={() => setShowErrorDialog(false)}
              data-testid="button-close-error"
            >
              OK
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
