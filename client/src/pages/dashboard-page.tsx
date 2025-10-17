import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ExperienceSummaryCards } from "@/components/ExperienceSummaryCards";
import { 
  Award, 
  Briefcase, 
  GraduationCap, 
  FileCheck,
  TrendingUp,
  Calendar
} from "lucide-react";

export default function DashboardPage() {
  const { user } = useAuth();

  // Fetch dashboard stats
  const { data: stats = {
    totalCertifications: 0,
    activeCertifications: 0,
    experienceYears: 0,
    experienceText: "0 years",
    trainingCompletion: 0,
    formsCompleted: 0,
    totalForms: 0,
  }, isLoading } = useQuery<{
    totalCertifications: number;
    activeCertifications: number;
    experienceYears: number;
    experienceText: string;
    trainingCompletion: number;
    formsCompleted: number;
    totalForms: number;
  }>({
    queryKey: ["/api/dashboard/stats"],
  });

  const recentCertifications: any[] = [];
  const recentForms: any[] = [];

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Hero Section */}
          <Card className="bg-gradient-to-br from-primary via-primary/95 to-primary/90 text-primary-foreground border-0">
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="space-y-2">
                  <CardTitle className="text-3xl">
                    {user?.fullName}
                  </CardTitle>
                  <CardDescription className="text-primary-foreground/80 text-base">
                    Aviation Maintenance Professional
                  </CardDescription>
                </div>
                <Badge 
                  variant="secondary" 
                  className="bg-primary-foreground/10 text-primary-foreground border-primary-foreground/20 text-base px-4 py-2"
                  data-testid="badge-experience"
                >
                  {stats.experienceText} Experience
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-lg bg-primary-foreground/10 flex items-center justify-center">
                    <Award className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-sm text-primary-foreground/80">Certifications</p>
                    <p className="text-2xl font-medium">{stats.activeCertifications}/{stats.totalCertifications}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-lg bg-primary-foreground/10 flex items-center justify-center">
                    <GraduationCap className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-sm text-primary-foreground/80">Training Progress</p>
                    <p className="text-2xl font-medium">{stats.trainingCompletion}%</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-lg bg-primary-foreground/10 flex items-center justify-center">
                    <FileCheck className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-sm text-primary-foreground/80">Forms Completed</p>
                    <p className="text-2xl font-medium">{stats.formsCompleted}/{stats.totalForms}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Experience Summary Cards */}
          <ExperienceSummaryCards />

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Recent Forms */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5" />
                  Recent Work History Forms
                </CardTitle>
                <CardDescription>Your latest KA-310/TR-1005 submissions</CardDescription>
              </CardHeader>
              <CardContent>
                {recentForms.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>No forms created yet</p>
                    <p className="text-sm mt-1">Upload a resume to get started</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {recentForms.map((form: any) => (
                      <div
                        key={form.id}
                        className="flex items-center justify-between p-3 rounded-lg border hover-elevate transition-all"
                        data-testid={`form-item-${form.id}`}
                      >
                        <div className="flex-1">
                          <p className="font-medium">{form.title}</p>
                          <p className="text-sm text-muted-foreground">
                            {new Date(form.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge>{form.status}</Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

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
                    <span className="text-sm text-muted-foreground">{stats.trainingCompletion}%</span>
                  </div>
                  <Progress value={stats.trainingCompletion} className="h-2" />
                </div>
                <div className="pt-4 border-t">
                  <p className="text-sm text-muted-foreground mb-3">Next up</p>
                  <p className="text-sm">Complete training modules to increase your certification level</p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Certifications */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Award className="h-5 w-5" />
                Certifications & Licenses
              </CardTitle>
              <CardDescription>Your active certifications and upcoming renewals</CardDescription>
            </CardHeader>
            <CardContent>
              {recentCertifications.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No certifications on record</p>
                  <p className="text-sm mt-1">Upload a resume to import your certifications</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {recentCertifications.map((cert: any) => (
                    <div
                      key={cert.id}
                      className="p-4 rounded-lg border hover-elevate transition-all"
                      data-testid={`cert-item-${cert.id}`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-medium">{cert.name}</h4>
                        <Badge variant={cert.isExpired ? "destructive" : "secondary"} className="text-xs">
                          {cert.isExpired ? "Expired" : "Active"}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-1">{cert.issuer}</p>
                      {cert.expiryDate && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
                          <Calendar className="h-3 w-3" />
                          <span>Expires: {new Date(cert.expiryDate).toLocaleDateString()}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
