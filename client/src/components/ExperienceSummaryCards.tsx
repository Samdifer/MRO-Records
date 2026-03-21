import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, Plane, Cog, Radio } from "lucide-react";

interface ExperienceSummary {
  airframeCount: number;
  powerplantCount: number;
  avionicsCount: number;
}

export function ExperienceSummaryCards() {
  const { token } = useAuth();
  const summary = useQuery(api.dashboard.getExperienceSummary, token ? { token } : "skip");

  if (summary === undefined) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const airframeCount = summary?.airframeCount ?? 0;
  const powerplantCount = summary?.powerplantCount ?? 0;
  const avionicsCount = summary?.avionicsCount ?? 0;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card data-testid="card-airframe-experience">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Plane className="h-5 w-5 text-primary" />
            </div>
            Airframe Aircraft
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-medium" data-testid="text-airframe-count">
            {airframeCount}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {airframeCount === 1 ? 'Aircraft entry' : 'Aircraft entries'}
          </p>
        </CardContent>
      </Card>

      <Card data-testid="card-powerplant-experience">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Cog className="h-5 w-5 text-primary" />
            </div>
            Powerplant Experience
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-medium" data-testid="text-powerplant-count">
            {powerplantCount}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {powerplantCount === 1 ? 'Engine entry' : 'Engine entries'}
          </p>
        </CardContent>
      </Card>

      <Card data-testid="card-avionics-experience">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Radio className="h-5 w-5 text-primary" />
            </div>
            Avionics Experience
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-medium" data-testid="text-avionics-count">
            {avionicsCount}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {avionicsCount === 1 ? 'Avionics entry' : 'Avionics entries'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
