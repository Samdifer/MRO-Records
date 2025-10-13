import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Users, Award, Briefcase, TrendingUp } from "lucide-react";

export default function TeamPage() {
  // Placeholder data
  const teamStats = {
    totalMembers: 0,
    avgCertifications: 0,
    avgExperience: 0,
    avgTrainingCompletion: 0,
  };

  const teamMembers = [];

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          <div>
            <h1 className="text-3xl font-medium mb-2">Team Dashboard</h1>
            <p className="text-muted-foreground">
              View team analytics, skills matrix, and certification status
            </p>
          </div>

          {/* Team Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Team Members</p>
                    <p className="text-3xl font-medium">{teamStats.totalMembers}</p>
                  </div>
                  <div className="h-12 w-12 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <Users className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Avg Certifications</p>
                    <p className="text-3xl font-medium">{teamStats.avgCertifications.toFixed(1)}</p>
                  </div>
                  <div className="h-12 w-12 rounded-lg bg-chart-2/10 text-chart-2 flex items-center justify-center">
                    <Award className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Avg Experience</p>
                    <p className="text-3xl font-medium">{teamStats.avgExperience.toFixed(1)}y</p>
                  </div>
                  <div className="h-12 w-12 rounded-lg bg-chart-4/10 text-chart-4 flex items-center justify-center">
                    <Briefcase className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">Avg Training</p>
                    <p className="text-3xl font-medium">{teamStats.avgTrainingCompletion}%</p>
                  </div>
                  <div className="h-12 w-12 rounded-lg bg-chart-3/10 text-chart-3 flex items-center justify-center">
                    <TrendingUp className="h-6 w-6" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Team Members List */}
          <Card>
            <CardHeader>
              <CardTitle>Team Members</CardTitle>
              <CardDescription>Overview of all team members and their progress</CardDescription>
            </CardHeader>
            <CardContent>
              {teamMembers.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No team members to display</p>
                  <p className="text-sm mt-1">Team member data will appear here</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {teamMembers.map((member: any) => (
                    <div
                      key={member.id}
                      className="flex items-center gap-4 p-4 rounded-lg border hover-elevate transition-all"
                      data-testid={`team-member-${member.id}`}
                    >
                      <Avatar className="h-12 w-12">
                        <AvatarFallback className="bg-primary/10 text-primary font-medium">
                          {getInitials(member.fullName)}
                        </AvatarFallback>
                      </Avatar>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="font-medium">{member.fullName}</h4>
                          <Badge variant="secondary" className="text-xs">
                            {member.role}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{member.email}</p>
                      </div>

                      <div className="hidden md:flex items-center gap-6">
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground mb-1">Certs</p>
                          <p className="font-medium">{member.certCount || 0}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-sm text-muted-foreground mb-1">Experience</p>
                          <p className="font-medium">{member.experience || 0}y</p>
                        </div>
                        <div className="min-w-[120px]">
                          <p className="text-sm text-muted-foreground mb-1">Training</p>
                          <Progress value={member.trainingCompletion || 0} className="h-2" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Skills Matrix Placeholder */}
          <Card>
            <CardHeader>
              <CardTitle>Skills Matrix</CardTitle>
              <CardDescription>Team capability overview across different skill areas</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-12 text-muted-foreground">
                <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Skills matrix will be displayed here</p>
                <p className="text-sm mt-1">Visualize team expertise across aviation maintenance disciplines</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}

function BarChart3({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  );
}
