import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
import { FileText, BookOpen, Trash2, Play } from "lucide-react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface DocumentUpload {
  _id?: string;
  id?: string;
  filename: string;
  fileSize: number;
  _creationTime?: number;
  uploadedAt?: string;
  processingStatus: "queued" | "processing" | "completed" | "failed";
  documentType: "resume" | "training";
  errorMessage?: string | null;
  processingProgress?: number;
  task?: {
    id: string;
    status: string;
    progress: number;
    errorMessage?: string | null;
  } | null;
}

interface DocumentsTableProps {
  documents: DocumentUpload[];
  onDocumentDeleted?: () => void;
  onProcessingStarted?: () => void;
}

export function DocumentsTable({ documents, onDocumentDeleted, onProcessingStarted }: DocumentsTableProps) {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [documentToDelete, setDocumentToDelete] = useState<DocumentUpload | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const { token } = useAuth();
  const { toast } = useToast();

  const removeResume = useMutation(api.uploads.removeResume);
  const removeTraining = useMutation(api.uploads.removeTraining);
  const reprocessResume = useMutation(api.uploads.reprocessResume);
  const reprocessTraining = useMutation(api.uploads.reprocessTraining);

  const getDocId = (doc: DocumentUpload) => doc._id || doc.id || "";

  const handleDeleteClick = (doc: DocumentUpload) => {
    setDocumentToDelete(doc);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!documentToDelete || !token) return;
    setIsDeleting(true);
    try {
      const docId = getDocId(documentToDelete);
      if (documentToDelete.documentType === "resume") {
        await removeResume({ token, id: docId as any });
      } else {
        await removeTraining({ token, id: docId as any });
      }
      toast({
        title: "Document deleted",
        description: "The document has been removed successfully.",
      });
      onDocumentDeleted?.();
      setDeleteDialogOpen(false);
      setDocumentToDelete(null);
    } catch (error: any) {
      toast({
        title: "Delete failed",
        description: error.message || "Failed to delete document",
        variant: "destructive",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const handleProcessClick = async (doc: DocumentUpload) => {
    if (!token) return;
    setIsProcessing(true);
    try {
      const docId = getDocId(doc);
      if (doc.documentType === "resume") {
        await reprocessResume({ token, id: docId as any });
      } else {
        await reprocessTraining({ token, id: docId as any });
      }
      toast({
        title: "Processing started",
        description: "The document has been queued for AI processing.",
      });
      onProcessingStarted?.();
    } catch (error: any) {
      toast({
        title: "Processing failed",
        description: error.message || "Failed to start processing",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const getStatusBadge = (doc: DocumentUpload) => {
    const status = doc.task?.status || doc.processingStatus;

    if (status === "completed") {
      return <Badge variant="default" className="bg-success text-success-foreground">Completed</Badge>;
    } else if (status === "processing") {
      return <Badge variant="default" className="bg-chart-1 text-white">Processing</Badge>;
    } else if (status === "queued") {
      return <Badge variant="secondary">Queued</Badge>;
    } else if (status === "failed") {
      return <Badge variant="destructive">Failed</Badge>;
    }
    return <Badge variant="outline">Unknown</Badge>;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  };

  const canProcess = (doc: DocumentUpload) => {
    const status = doc.task?.status || doc.processingStatus;
    return status === "failed";
  };

  if (documents.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>No documents uploaded yet</p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Filename</TableHead>
              <TableHead>Size</TableHead>
              <TableHead>Uploaded</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Progress</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((doc) => {
              const docId = getDocId(doc);
              const uploadDate = doc._creationTime
                ? new Date(doc._creationTime)
                : doc.uploadedAt
                ? new Date(doc.uploadedAt)
                : new Date();
              const progress = doc.task?.progress ?? doc.processingProgress ?? 0;
              const status = doc.task?.status || doc.processingStatus;
              const errorMsg = doc.task?.errorMessage || doc.errorMessage;

              return (
                <TableRow key={docId} data-testid={`row-document-${docId}`}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      {doc.documentType === "resume" ? (
                        <FileText className="h-4 w-4 text-primary" />
                      ) : (
                        <BookOpen className="h-4 w-4 text-chart-3" />
                      )}
                      <span className="text-sm capitalize">{doc.documentType}</span>
                    </div>
                  </TableCell>
                  <TableCell className="font-medium max-w-xs truncate" data-testid={`text-filename-${docId}`}>
                    {doc.filename}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatFileSize(doc.fileSize)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {format(uploadDate, "MMM d, yyyy")}
                  </TableCell>
                  <TableCell data-testid={`status-${docId}`}>
                    {getStatusBadge(doc)}
                  </TableCell>
                  <TableCell>
                    {status === "processing" && (
                      <div className="flex items-center gap-2 min-w-32">
                        <Progress value={progress} className="h-2 progress-processing" data-testid={`progress-${docId}`} />
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {progress}%
                        </span>
                      </div>
                    )}
                    {status === "failed" && errorMsg && (
                      <span className="text-xs text-destructive" title={errorMsg}>
                        Error
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      {canProcess(doc) && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleProcessClick(doc)}
                          disabled={isProcessing}
                          data-testid={`button-process-${docId}`}
                        >
                          <Play className="h-3 w-3 mr-1" />
                          Process
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeleteClick(doc)}
                        disabled={isDeleting}
                        data-testid={`button-delete-${docId}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Document</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{documentToDelete?.filename}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
