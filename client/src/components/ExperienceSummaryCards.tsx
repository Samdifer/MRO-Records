import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Plane, Cog, Radio } from "lucide-react";
import { formatDuration } from "@/lib/durationUtils";

interface ExperienceSummary {
  airframeTotalMonths: number;
  powerplantTotalMonths: number;
  avionicsTotalMonths: number;
}

export function ExperienceSummaryCards() {
  const { data: summary, isLoading } = useQuery<ExperienceSummary>({
    queryKey: ["/api/experience-summary"],
  });

  if (isLoading) {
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

  const airframeTime = summary ? formatDuration(summary.airframeTotalMonths) : "0 months";
  const powerplantTime = summary ? formatDuration(summary.powerplantTotalMonths) : "0 months";
  const avionicsTime = summary ? formatDuration(summary.avionicsTotalMonths) : "0 months";

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card data-testid="card-airframe-experience">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Plane className="h-5 w-5 text-primary" />
            </div>
            Airframe Experience
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-3xl font-medium" data-testid="text-airframe-duration">
            {airframeTime}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Total aircraft structure experience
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
          <p className="text-3xl font-medium" data-testid="text-powerplant-duration">
            {powerplantTime}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Total engine maintenance experience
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
          <p className="text-3xl font-medium" data-testid="text-avionics-duration">
            {avionicsTime}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Total avionics systems experience
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
