import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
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
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2 } from "lucide-react";
interface ChecklistItem {
  id?: string;
  _id?: string;
  sectionId: string;
  itemCode?: string | null;
  content: string;
  revisionNumber?: string | null;
  date?: string | number | null;
  rescinded?: boolean | null;
  adminOnly?: boolean | null;
  order: number;
  [key: string]: any;
}

const itemFormSchema = z.object({
  itemCode: z.string().optional(),
  content: z.string().min(1, "Content is required"),
  revisionNumber: z.string().optional(),
  date: z.string().optional(),
  rescinded: z.boolean().optional(),
  adminOnly: z.boolean().optional(),
  order: z.number().int().min(0).default(0),
});

type ItemFormValues = z.infer<typeof itemFormSchema>;

interface ChecklistItemEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item?: ChecklistItem | null;
  sectionId: string;
  checklistType: "maintenance_pp" | "onboarding" | "repair_station";
}

export function ChecklistItemEditor({
  open,
  onOpenChange,
  item,
  sectionId,
  checklistType,
}: ChecklistItemEditorProps) {
  const { toast } = useToast();
  const { token } = useAuth();
  const isEditing = !!item;
  const [isPending, setIsPending] = useState(false);

  const createItem = useMutation(api.checklists.createItem);
  const updateItem = useMutation(api.checklists.updateItem);

  const form = useForm<ItemFormValues>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: {
      itemCode: item?.itemCode ?? undefined,
      content: item?.content || "",
      revisionNumber: item?.revisionNumber ?? undefined,
      date: item?.date ? new Date(item.date).toISOString().split("T")[0] : undefined,
      rescinded: item?.rescinded ?? false,
      adminOnly: item?.adminOnly ?? false,
      order: item?.order ?? 0,
    },
  });

  const createMutation = {
    isPending,
  };

  const updateMutation = {
    isPending,
  };

  const onSubmit = async (data: ItemFormValues) => {
    setIsPending(true);
    try {
      const payload = {
        ...data,
        date: data.date || undefined,
      };
      if (isEditing) {
        const itemId = (item as any)._id || item!.id;
        await updateItem({
          token: token!,
          itemId,
          ...payload,
        });
        toast({
          title: "Success",
          description: "Item updated successfully",
        });
        onOpenChange(false);
      } else {
        await createItem({
          token: token!,
          sectionId,
          ...payload,
        });
        toast({
          title: "Success",
          description: "Item created successfully",
        });
        form.reset();
        onOpenChange(false);
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || `Failed to ${isEditing ? "update" : "create"} item`,
        variant: "destructive",
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle data-testid="dialog-title-item-editor">
            {isEditing ? "Edit Item" : "Add Item"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update the item details below."
              : "Create a new checklist item."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="itemCode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Item Code (Optional)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="e.g., MMP-001, RSM, 1, 2"
                      maxLength={50}
                      data-testid="input-item-code"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="content"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Content</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Item description or policy statement"
                      rows={4}
                      data-testid="input-item-content"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="revisionNumber"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Revision Number (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="e.g., 2, Original, N/A"
                        data-testid="input-item-revision"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="date"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date (Optional)</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        type="date"
                        data-testid="input-item-date"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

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
                      data-testid="input-item-order"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="space-y-3">
              <FormField
                control={form.control}
                name="rescinded"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start gap-3 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value ?? false}
                        onCheckedChange={field.onChange}
                        data-testid="checkbox-item-rescinded"
                      />
                    </FormControl>
                    <div className="space-y-1">
                      <FormLabel>Rescinded</FormLabel>
                      <FormDescription>
                        Mark this item as rescinded (will appear grayed out)
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="adminOnly"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start gap-3 space-y-0">
                    <FormControl>
                      <Checkbox
                        checked={field.value ?? false}
                        onCheckedChange={field.onChange}
                        data-testid="checkbox-item-admin-only"
                      />
                    </FormControl>
                    <div className="space-y-1">
                      <FormLabel>Admin Only</FormLabel>
                      <FormDescription>
                        Only admins can mark this item as complete (for Onboarding checklist)
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                data-testid="button-cancel-item"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                data-testid="button-save-item"
              >
                {createMutation.isPending || updateMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {isEditing ? "Updating..." : "Creating..."}
                  </>
                ) : (
                  <>{isEditing ? "Update Item" : "Create Item"}</>
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
