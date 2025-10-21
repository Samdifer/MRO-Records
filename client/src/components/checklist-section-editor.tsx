import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { insertChecklistSectionSchema, type ChecklistSection } from "@shared/schema";

const sectionFormSchema = insertChecklistSectionSchema.omit({ tabId: true }).extend({
  name: z.string().min(1, "Section name is required"),
});

type SectionFormValues = z.infer<typeof sectionFormSchema>;

interface ChecklistSectionEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  section?: ChecklistSection | null;
  tabId: string;
  checklistType: "maintenance_pp" | "onboarding" | "repair_station";
}

export function ChecklistSectionEditor({
  open,
  onOpenChange,
  section,
  tabId,
  checklistType,
}: ChecklistSectionEditorProps) {
  const { toast } = useToast();
  const isEditing = !!section;

  const form = useForm<SectionFormValues>({
    resolver: zodResolver(sectionFormSchema),
    defaultValues: {
      name: section?.name || "",
      description: section?.description ?? undefined,
      order: section?.order ?? 0,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: SectionFormValues) => {
      return await apiRequest("POST", "/api/checklists/sections", {
        ...data,
        tabId,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", checklistType] });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists/tabs", tabId, "sections"] });
      toast({
        title: "Success",
        description: "Section created successfully",
      });
      form.reset();
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create section",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: SectionFormValues) => {
      return await apiRequest("PATCH", `/api/checklists/sections/${section!.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/checklists", checklistType] });
      queryClient.invalidateQueries({ queryKey: ["/api/checklists/tabs", tabId, "sections"] });
      toast({
        title: "Success",
        description: "Section updated successfully",
      });
      onOpenChange(false);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update section",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: SectionFormValues) => {
    if (isEditing) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle data-testid="dialog-title-section-editor">
            {isEditing ? "Edit Section" : "Add Section"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the section details below."
              : "Create a new section for this checklist."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Section Name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g., Chapter 1 - Job Descriptions"
                      data-testid="input-section-name"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      value={field.value ?? ""}
                      placeholder="Brief description of this section"
                      rows={3}
                      data-testid="input-section-description"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="order"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Display Order</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="number"
                      min="0"
                      onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                      data-testid="input-section-order"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel-section"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                data-testid="button-save-section"
              >
                {createMutation.isPending || updateMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {isEditing ? "Updating..." : "Creating..."}
                  </>
                ) : (
                  <>{isEditing ? "Update Section" : "Create Section"}</>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
