import { AppHeader } from "@/components/app-header";
import { Card, CardContent } from "@/components/ui/card";
import { Construction } from "lucide-react";

export default function ChecklistsPage() {
  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <main className="py-8 px-4 md:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-6">
            <h1 className="text-3xl font-medium mb-2">Training Checklists</h1>
            <p className="text-muted-foreground">
              Track your training progress and certification requirements
            </p>
          </div>

          <Card>
            <CardContent className="flex flex-col items-center justify-center py-24">
              <div className="h-24 w-24 rounded-full bg-muted flex items-center justify-center mb-6">
                <Construction className="h-12 w-12 text-muted-foreground" />
              </div>
              <h2 className="text-2xl font-medium mb-2" data-testid="text-under-construction-title">
                Under Construction
              </h2>
              <p className="text-muted-foreground text-center max-w-md" data-testid="text-under-construction-message">
                The training checklist feature is currently being developed. Check back soon!
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
