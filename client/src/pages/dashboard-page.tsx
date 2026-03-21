import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ExperienceSummaryCards } from "@/components/ExperienceSummaryCards";
import { EquipmentExperienceChart } from "@/components/dashboard/EquipmentExperienceChart";
import { SkillsExperienceChart } from "@/components/dashboard/SkillsExperienceChart";
import { calculateDurationInMonths, formatDuration } from "@/lib/durationUtils";
import {
  Award,
  GraduationCap,
  FileCheck,
  TrendingUp,
  Clock
} from "lucide-react";

export default function DashboardPage() {
  const { user, token } = useAuth();

  // Fetch dashboard stats via Convex
  const rawStats = useQuery(api.dashboard.getStats, token ? { token } : "skip");

  const stats = rawStats ?? {
    totalAviationMonths: 0,
    airframeMonths: 0,
    powerplantMonths: 0,
    avionicsMonths: 0,
    equipmentCount: 0,
    employmentCount: 0,
    formCount: 0,
  };

  // Compute derived stats for the UI
  const experienceYears = Math.floor(stats.totalAviationMonths / 12);
  const experienceRemainingMonths = stats.totalAviationMonths % 12;
  const experienceText = experienceRemainingMonths > 0
    ? `${experienceYears} yr ${experienceRemainingMonths} mo`
    : `${experienceYears} years`;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Hero Section */}
          <Card className="bg-gradient-to-br from-primary via-primary/95 to-primary/90 text-primary-foreground border-0">
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <CardTitle className="text-3xl">
                    {user?.fullName}
                    {user?.baseOfOperations && (
                      <span className="text-xl ml-3 text-primary-foreground/70" data-testid="text-base-of-operations">
                        ({user.baseOfOperations})
                      </span>
                    )}
                  </CardTitle>
                  <CardDescription className="text-primary-foreground/80 text-base">
                    Aviation Maintenance Professional
                  </CardDescription>
                </div>
                <div className="flex flex-col gap-2">
                  <Badge
                    variant="secondary"
                    className="bg-primary-foreground/10 text-primary-foreground border-primary-foreground/20 text-base px-4 py-2"
                    data-testid="badge-experience"
                  >
                    {experienceText} Experience
                  </Badge>
                  {user?.dateOfHire && (
                    <Badge
                      variant="secondary"
                      className="bg-primary-foreground/10 text-primary-foreground border-primary-foreground/20 text-base px-4 py-2 flex items-center gap-2"
                      data-testid="badge-time-employed"
                    >
                      <Clock className="h-4 w-4" />
                      {formatDuration(calculateDurationInMonths(user.dateOfHire, null))} at Elevate MRO
                    </Badge>
                  )}
                  <Badge
                    variant="secondary"
                    className="bg-primary-foreground/10 text-primary-foreground border-primary-foreground/20 text-base px-4 py-2"
                    data-testid="badge-billing-status"
                  >
                    {user?.billable ? 'Billable' : 'Non-Billable'}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div>
                  <p className="text-sm text-primary-foreground/80 mb-1">Job Title</p>
                  <p className="text-lg font-medium" data-testid="text-role-title">
                    {user?.roleTitle || "Not assigned"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-primary-foreground/80 mb-1">Technician Level</p>
                  <p className="text-lg font-medium" data-testid="text-technician-level">
                    {user?.technicianLevel || "Not assigned"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-primary-foreground/80 mb-1">Employee Number</p>
                  <p className="text-lg font-medium" data-testid="text-employee-number">
                    {user?.employeeNumber || "Not assigned"}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-primary-foreground/80 mb-1">Date of Hire</p>
                  <p className="text-lg font-medium" data-testid="text-date-of-hire">
                    {user?.dateOfHire ? new Date(user.dateOfHire).toLocaleDateString() : "Not assigned"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Experience Summary Cards */}
          <ExperienceSummaryCards />

          {/* Interactive Charts Section */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <EquipmentExperienceChart />
            <SkillsExperienceChart />
          </div>

          {/* Training Progress */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Training Progress
              </CardTitle>
              <CardDescription>Overall completion status</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium">Overall</span>
                  <span className="text-sm text-muted-foreground">0%</span>
                </div>
                <Progress value={0} className="h-2" />
              </div>
              <div className="pt-4 border-t">
                <p className="text-sm text-muted-foreground mb-3">Next up</p>
                <p className="text-sm">Complete training modules to increase your certification level</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
