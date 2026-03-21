import { useQuery, useMutation, useConvex } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Eye, Download, Upload } from "lucide-react";
import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

interface UserChecklistStats {
  userId: string;
  userName: string | null;
  userEmail: string;
  totalItems: number;
  completedItems: number;
  percentComplete: number;
  lastUpdated: Date | null;
}

type ChecklistType = "maintenance_pp" | "onboarding" | "repair_station";

interface ChecklistDashboardProps {
  checklistType: ChecklistType;
  title: string;
  description: string;
  viewRoute: string;
}

function ChecklistDashboard({ checklistType, title, description, viewRoute }: ChecklistDashboardProps) {
  const [, setLocation] = useLocation();
  const [searchTerm, setSearchTerm] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const { token } = useAuth();
  const convex = useConvex();
  const uploadCsv = useMutation(api.checklists.uploadCsv);
  const [uploadPending, setUploadPending] = useState(false);

  const statsRaw = useQuery(
    api.checklists.getAllUsersStats,
    token ? { token, checklistType: checklistType as "maintenance_pp" | "onboarding" | "repair_station" } : "skip"
  );
  const rawStats = statsRaw ?? [];
  const isLoading = statsRaw === undefined;

  // Map Convex response shape to component's expected shape
  const stats: UserChecklistStats[] = rawStats.map((s: any) => ({
    userId: s.userId,
    userName: s.fullName,
    userEmail: s.email,
    totalItems: s.totalItems,
    completedItems: s.completedItems,
    percentComplete: s.percentage ?? (s.totalItems > 0 ? Math.round((s.completedItems / s.totalItems) * 100) : 0),
    lastUpdated: null,
  }));

  const handleDownloadTemplate = async () => {
    try {
      if (!token) throw new Error("Not authenticated");
      const csvString = await convex.query(api.checklists.downloadTemplate, { token, checklistType });
      const blob = new Blob([csvString], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${checklistType}_checklist_template.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Template downloaded",
        description: "CSV template downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: error instanceof Error ? error.message : "Failed to download template",
        variant: "destructive",
      });
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const csvData = e.target?.result as string;
      if (csvData) {
        setUploadPending(true);
        try {
          if (!token) throw new Error("Not authenticated");
          const data = await uploadCsv({ token, checklistType, csvData });
          toast({
            title: "Upload successful",
            description: `Created ${data.tabsCreated} tabs, ${data.sectionsCreated} sections, and ${data.itemsCreated} items`,
          });
        } catch (error: any) {
          toast({
            title: "Upload failed",
            description: error.message || "Failed to upload CSV",
            variant: "destructive",
          });
        } finally {
          setUploadPending(false);
        }
      }
    };
    reader.readAsText(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const [sortField, setSortField] = useState<keyof UserChecklistStats>("userName");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  const filteredStats = stats.filter((stat) => {
    const search = searchTerm.toLowerCase();
    return (
      stat.userName?.toLowerCase().includes(search) ||
      stat.userEmail.toLowerCase().includes(search)
    );
  });

  // Sort the filtered stats
  const sorted = [...filteredStats].sort((a, b) => {
    const aValue = a[sortField];
    const bValue = b[sortField];
    
    if (aValue === null || aValue === undefined) return 1;
    if (bValue === null || bValue === undefined) return -1;
    
    // Handle date sorting
    if (sortField === "lastUpdated") {
      const aTime = aValue ? new Date(aValue as Date).getTime() : 0;
      const bTime = bValue ? new Date(bValue as Date).getTime() : 0;
      return sortDirection === "asc" ? aTime - bTime : bTime - aTime;
    }
    
    if (typeof aValue === "string" && typeof bValue === "string") {
      return sortDirection === "asc" 
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue);
    }
    
    if (typeof aValue === "number" && typeof bValue === "number") {
      return sortDirection === "asc" ? aValue - bValue : bValue - aValue;
    }
    
    return 0;
  });

  const handleSort = (field: keyof UserChecklistStats) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const getStatusBadge = (percentComplete: number) => {
    if (percentComplete === 0) {
      return <Badge variant="secondary" data-testid="badge-not-started">Not Started</Badge>;
    } else if (percentComplete === 100) {
      return <Badge variant="default" data-testid="badge-complete">Complete</Badge>;
    } else {
      return <Badge variant="outline" data-testid="badge-in-progress">In Progress</Badge>;
    }
  };

  if (isLoading) {
    return (
      <Card data-testid={`card-loading-${checklistType}`}>
        <CardContent className="flex items-center justify-center py-12">
          <p>Loading...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid={`card-dashboard-${checklistType}`}>
      <CardHeader>
        <div className="flex flex-col gap-4">
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button
              onClick={handleDownloadTemplate}
              variant="outline"
              size="sm"
              data-testid={`button-download-template-${checklistType}`}
            >
              <Download className="h-4 w-4 mr-2" />
              Download Template
            </Button>
            <Button
              onClick={() => fileInputRef.current?.click()}
              variant="outline"
              size="sm"
              disabled={uploadPending}
              data-testid={`button-upload-csv-${checklistType}`}
            >
              <Upload className="h-4 w-4 mr-2" />
              {uploadPending ? "Uploading..." : "Upload CSV"}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="hidden"
              data-testid={`input-file-${checklistType}`}
            />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4">
          <Input
            placeholder="Search by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            data-testid={`input-search-${checklistType}`}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse" data-testid={`table-stats-${checklistType}`}>
            <thead>
              <tr className="border-b">
                <th className="text-left p-3">
                  <button
                    onClick={() => handleSort("userName")}
                    className="font-semibold hover:underline"
                    data-testid={`button-sort-name-${checklistType}`}
                  >
                    Name {sortField === "userName" && (sortDirection === "asc" ? "↑" : "↓")}
                  </button>
                </th>
                <th className="text-left p-3">
                  <button
                    onClick={() => handleSort("userEmail")}
                    className="font-semibold hover:underline"
                    data-testid={`button-sort-email-${checklistType}`}
                  >
                    Email {sortField === "userEmail" && (sortDirection === "asc" ? "↑" : "↓")}
                  </button>
                </th>
                <th className="text-center p-3">
                  <button
                    onClick={() => handleSort("completedItems")}
                    className="font-semibold hover:underline"
                    data-testid={`button-sort-completed-${checklistType}`}
                  >
                    Completed {sortField === "completedItems" && (sortDirection === "asc" ? "↑" : "↓")}
                  </button>
                </th>
                <th className="text-center p-3">Total Items</th>
                <th className="text-center p-3">
                  <button
                    onClick={() => handleSort("percentComplete")}
                    className="font-semibold hover:underline"
                    data-testid={`button-sort-percent-${checklistType}`}
                  >
                    % Complete {sortField === "percentComplete" && (sortDirection === "asc" ? "↑" : "↓")}
                  </button>
                </th>
                <th className="text-center p-3">Status</th>
                <th className="text-left p-3">
                  <button
                    onClick={() => handleSort("lastUpdated")}
                    className="font-semibold hover:underline"
                    data-testid={`button-sort-updated-${checklistType}`}
                  >
                    Last Updated {sortField === "lastUpdated" && (sortDirection === "asc" ? "↑" : "↓")}
                  </button>
                </th>
                <th className="text-center p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {sorted.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center p-8 text-muted-foreground">
                    No users found
                  </td>
                </tr>
              ) : (
                sorted.map((stat) => (
                  <tr key={stat.userId} className="border-b hover-elevate" data-testid={`row-user-${stat.userId}`}>
                    <td className="p-3" data-testid={`cell-name-${stat.userId}`}>
                      {stat.userName || "-"}
                    </td>
                    <td className="p-3" data-testid={`cell-email-${stat.userId}`}>
                      {stat.userEmail}
                    </td>
                    <td className="p-3 text-center" data-testid={`cell-completed-${stat.userId}`}>
                      {stat.completedItems}
                    </td>
                    <td className="p-3 text-center" data-testid={`cell-total-${stat.userId}`}>
                      {stat.totalItems}
                    </td>
                    <td className="p-3 text-center" data-testid={`cell-percent-${stat.userId}`}>
                      {stat.percentComplete}%
                    </td>
                    <td className="p-3 text-center" data-testid={`cell-status-${stat.userId}`}>
                      {getStatusBadge(stat.percentComplete)}
                    </td>
                    <td className="p-3" data-testid={`cell-updated-${stat.userId}`}>
                      {stat.lastUpdated ? format(new Date(stat.lastUpdated), "MM/dd/yyyy") : "-"}
                    </td>
                    <td className="p-3 text-center" data-testid={`cell-actions-${stat.userId}`}>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setLocation(`${viewRoute}/${stat.userId}`)}
                        data-testid={`button-view-${stat.userId}`}
                      >
                        <Eye className="h-4 w-4 mr-1" />
                        View
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 text-sm text-muted-foreground" data-testid={`text-summary-${checklistType}`}>
          Showing {sorted.length} of {stats.length} users
        </div>
      </CardContent>
    </Card>
  );
}

export default function AdminChecklistsDashboard() {
  return (
    <div className="container mx-auto py-8" data-testid="container-admin-checklists-dashboard">
      <div className="mb-6">
        <h1 className="text-3xl font-bold mb-2" data-testid="heading-page-title">
          Checklist Management Dashboard
        </h1>
        <p className="text-muted-foreground">
          View and manage checklist completions for all users
        </p>
      </div>

      <Tabs defaultValue="maintenance_pp" className="w-full" data-testid="tabs-checklist-types">
        <TabsList className="mb-4" data-testid="tabs-list">
          <TabsTrigger value="maintenance_pp" data-testid="tab-maintenance-pp">
            Maintenance P&P
          </TabsTrigger>
          <TabsTrigger value="onboarding" data-testid="tab-onboarding">
            Onboarding
          </TabsTrigger>
          <TabsTrigger value="repair_station" data-testid="tab-repair-station">
            Repair Station
          </TabsTrigger>
        </TabsList>

        <TabsContent value="maintenance_pp" data-testid="tab-content-maintenance-pp">
          <ChecklistDashboard
            checklistType="maintenance_pp"
            title="Maintenance Policies & Procedures"
            description="User self-attestation checklists"
            viewRoute="/checklists"
          />
        </TabsContent>

        <TabsContent value="onboarding" data-testid="tab-content-onboarding">
          <ChecklistDashboard
            checklistType="onboarding"
            title="Onboarding Checklists"
            description="Admin-managed onboarding checklists"
            viewRoute="/onboarding"
          />
        </TabsContent>

        <TabsContent value="repair_station" data-testid="tab-content-repair-station">
          <ChecklistDashboard
            checklistType="repair_station"
            title="Repair Station Documentation"
            description="User completable with admin override"
            viewRoute="/repair-station"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
