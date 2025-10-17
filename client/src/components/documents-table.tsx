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
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface DocumentUpload {
  id: string;
  filename: string;
  fileSize: number;
  uploadedAt: string;
  processingStatus: "queued" | "processing" | "completed" | "failed";
  documentType: "resume" | "training";
  errorMessage?: string | null;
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
  const { toast } = useToast();

  const deleteMutation = useMutation({
    mutationFn: async (doc: DocumentUpload) => {
      await apiRequest("DELETE", `/api/uploads/${doc.documentType}/${doc.id}`, {});
    },
    onSuccess: () => {
      toast({
        title: "Document deleted",
        description: "The document has been removed successfully.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/uploads"] });
      onDocumentDeleted?.();
      setDeleteDialogOpen(false);
      setDocumentToDelete(null);
    },
    onError: (error: any) => {
      toast({
        title: "Delete failed",
        description: error.message || "Failed to delete document",
        variant: "destructive",
      });
    },
  });

  const processMutation = useMutation({
    mutationFn: async (doc: DocumentUpload) => {
      const response = await apiRequest("POST", `/api/uploads/${doc.documentType}/${doc.id}/process`, {});
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Processing started",
        description: "The document has been queued for AI processing.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/uploads"] });
      onProcessingStarted?.();
    },
    onError: (error: any) => {
      toast({
        title: "Processing failed",
        description: error.message || "Failed to start processing",
        variant: "destructive",
      });
    },
  });

  const handleDeleteClick = (doc: DocumentUpload) => {
    setDocumentToDelete(doc);
    setDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = () => {
    if (documentToDelete) {
      deleteMutation.mutate(documentToDelete);
    }
  };

  const handleProcessClick = (doc: DocumentUpload) => {
    processMutation.mutate(doc);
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
    return status === "failed" || !doc.task;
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
            {documents.map((doc) => (
              <TableRow key={doc.id} data-testid={`row-document-${doc.id}`}>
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
                <TableCell className="font-medium max-w-xs truncate" data-testid={`text-filename-${doc.id}`}>
                  {doc.filename}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {formatFileSize(doc.fileSize)}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {format(new Date(doc.uploadedAt), "MMM d, yyyy")}
                </TableCell>
                <TableCell data-testid={`status-${doc.id}`}>
                  {getStatusBadge(doc)}
                </TableCell>
                <TableCell>
                  {doc.task && doc.task.status === "processing" && (
                    <div className="flex items-center gap-2 min-w-32">
                      <Progress value={doc.task.progress} className="h-2 progress-processing" data-testid={`progress-${doc.id}`} />
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {doc.task.progress}%
                      </span>
                    </div>
                  )}
                  {doc.task?.status === "failed" && doc.task.errorMessage && (
                    <span className="text-xs text-destructive" title={doc.task.errorMessage}>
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
                        disabled={processMutation.isPending}
                        data-testid={`button-process-${doc.id}`}
                      >
                        <Play className="h-3 w-3 mr-1" />
                        Process
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeleteClick(doc)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-${doc.id}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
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
