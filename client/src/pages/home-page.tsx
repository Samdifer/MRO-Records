import { useAuth } from "@/hooks/use-auth";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { 
  Upload, 
  FileText, 
  BarChart3, 
  CheckSquare,
  Clock,
  TrendingUp,
  Users
} from "lucide-react";

export default function HomePage() {
  const { user } = useAuth();

  const quickActions = [
    {
      title: "Upload Documents",
      description: "Upload resumes or training documents for AI processing",
      icon: Upload,
      href: "/upload",
      color: "text-primary",
    },
    {
      title: "Work History Forms",
      description: "View and edit your KA-310/TR-1005 forms",
      icon: FileText,
      href: "/forms",
      color: "text-chart-2",
    },
    {
      title: "Training Checklists",
      description: "Track your training progress and certifications",
      icon: CheckSquare,
      href: "/checklists",
      color: "text-chart-3",
    },
    {
      title: "Personal Dashboard",
      description: "View your stats, certifications, and progress",
      icon: BarChart3,
      href: "/dashboard",
      color: "text-chart-4",
    },
  ];

  const stats = [
    { label: "Forms", value: "0", icon: FileText, color: "bg-primary/10 text-primary" },
    { label: "Pending", value: "0", icon: Clock, color: "bg-chart-3/10 text-chart-3" },
    { label: "Completed", value: "0", icon: CheckSquare, color: "bg-chart-2/10 text-chart-2" },
  ];

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Welcome Section */}
          <div className="space-y-2">
            <h1 className="text-3xl md:text-4xl font-medium text-foreground">
              Welcome back, {user?.fullName?.split(' ')[0]}
            </h1>
            <p className="text-lg text-muted-foreground">
              Manage your aviation maintenance work history and training records
            </p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <Card key={stat.label} className="hover-elevate transition-all duration-200">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm text-muted-foreground mb-1">{stat.label}</p>
                        <p className="text-3xl font-medium">{stat.value}</p>
                      </div>
                      <div className={`h-12 w-12 rounded-lg ${stat.color} flex items-center justify-center`}>
                        <Icon className="h-6 w-6" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Quick Actions */}
          <div>
            <h2 className="text-2xl font-medium mb-4">Quick Actions</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <Link key={action.href} href={action.href}>
                    <Card className="h-full hover-elevate active-elevate-2 transition-all duration-200 cursor-pointer">
                      <CardHeader>
                        <div className="flex items-start gap-4">
                          <div className={`h-12 w-12 rounded-lg bg-card flex items-center justify-center ${action.color}`}>
                            <Icon className="h-6 w-6" />
                          </div>
                          <div className="flex-1">
                            <CardTitle className="text-xl">{action.title}</CardTitle>
                            <CardDescription className="mt-1.5">{action.description}</CardDescription>
                          </div>
                        </div>
                      </CardHeader>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Admin Section */}
          {user?.role === "admin" && (
            <div>
              <h2 className="text-2xl font-medium mb-4">Admin Tools</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Link href="/team">
                  <Card className="hover-elevate active-elevate-2 transition-all duration-200 cursor-pointer">
                    <CardHeader>
                      <div className="flex items-start gap-4">
                        <div className="h-12 w-12 rounded-lg bg-card flex items-center justify-center text-chart-1">
                          <Users className="h-6 w-6" />
                        </div>
                        <div className="flex-1">
                          <CardTitle className="text-xl">Team Dashboard</CardTitle>
                          <CardDescription className="mt-1.5">View team analytics, skills matrix, and certifications</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                </Link>
                <Link href="/admin">
                  <Card className="hover-elevate active-elevate-2 transition-all duration-200 cursor-pointer">
                    <CardHeader>
                      <div className="flex items-start gap-4">
                        <div className="h-12 w-12 rounded-lg bg-card flex items-center justify-center text-chart-5">
                          <TrendingUp className="h-6 w-6" />
                        </div>
                        <div className="flex-1">
                          <CardTitle className="text-xl">Admin Panel</CardTitle>
                          <CardDescription className="mt-1.5">User management, batch processing, and system settings</CardDescription>
                        </div>
                      </div>
                    </CardHeader>
                  </Card>
                </Link>
              </div>
            </div>
          )}

          {/* Getting Started Guide */}
          <Card className="bg-gradient-to-br from-primary/5 to-primary/10 border-primary/20">
            <CardHeader>
              <CardTitle>Getting Started</CardTitle>
              <CardDescription>Follow these steps to set up your work history</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium">
                  1
                </div>
                <p className="text-sm">Upload your resume to automatically extract work history and certifications</p>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium">
                  2
                </div>
                <p className="text-sm">Review and edit the extracted data in your work history form</p>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-medium">
                  3
                </div>
                <p className="text-sm">Upload training documents to track checklist progress and generate compliance reports</p>
              </div>
              <div className="pt-2">
                <Link href="/upload">
                  <Button data-testid="button-get-started">
                    Get Started
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
