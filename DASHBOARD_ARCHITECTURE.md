# Team Dashboard Architecture Pattern

## Overview
This document describes the reusable architecture pattern for building interactive, filterable dashboards in the Elevate MRO application. Use this as a blueprint when adding new dashboard features or widgets.

## Core Architecture

### Backend API Pattern
All team dashboard endpoints follow a consistent pattern:

```
/api/team-dashboard/{metric}?baseOfOperations={filter}
```

**Example Endpoints:**
- `/api/team-dashboard/stats?baseOfOperations=SLC`
- `/api/team-dashboard/equipment-chart?baseOfOperations=BJC`

**Standard Response Structure:**
```typescript
{
  // Return aggregated data across all users
  // Filter by baseOfOperations if provided (SLC, BJC, or omit for ALL)
}
```

### Adding a New Backend Endpoint

1. **Location:** Add to `server/routes.ts` in the "Team Dashboard Routes" section
2. **Pattern:**
```typescript
app.get("/api/team-dashboard/{your-metric}", isAuthenticated, isAdmin, async (req, res, next) => {
  try {
    const baseOfOperations = req.query.baseOfOperations as string | undefined;
    
    // Get all users, filtered by base of operations if specified
    const allUsers = await storage.getAllUsers();
    const filteredUsers = baseOfOperations && baseOfOperations !== 'ALL'
      ? allUsers.filter(u => u.baseOfOperations === baseOfOperations)
      : allUsers;
    
    // Aggregate data across filtered users
    // ... your aggregation logic here
    
    res.json({
      // your response data
    });
  } catch (error) {
    next(error);
  }
});
```

## Frontend Pattern

### State Management
Use React `useState` for filter state management:

```typescript
const [baseOfOperations, setBaseOfOperations] = useState<"ALL" | "SLC" | "BJC">("ALL");
```

### Data Fetching Pattern
All dashboard queries include the filter in their query key:

```typescript
const { data, isLoading } = useQuery<YourDataType>({
  queryKey: ["/api/team-dashboard/your-metric", baseOfOperations],
  queryFn: async () => {
    const params = new URLSearchParams();
    if (baseOfOperations !== "ALL") {
      params.set("baseOfOperations", baseOfOperations);
    }
    const res = await fetch(`/api/team-dashboard/your-metric?${params}`);
    if (!res.ok) throw new Error("Failed to fetch data");
    return res.json();
  },
});
```

**Key Points:**
- Include `baseOfOperations` in the `queryKey` array
- TanStack Query automatically refetches when the filter changes
- Handle loading states with `isLoading`

### Adding a New Dashboard Widget

1. **Define TypeScript types** for your data:
```typescript
type YourMetricData = {
  // ... your data structure
};
```

2. **Add the query** using the pattern above

3. **Create the widget component:**
```typescript
<Card>
  <CardHeader>
    <CardTitle>Your Metric</CardTitle>
    <CardDescription>Description of what this shows</CardDescription>
  </CardHeader>
  <CardContent>
    {isLoading ? (
      <div>Loading...</div>
    ) : (
      // Your visualization/data display
    )}
  </CardContent>
</Card>
```

4. **Add to team page** in the appropriate location

## Filter Component Pattern

### Base of Operations Toggle
The standard filter toggle is implemented with shadcn's `ToggleGroup`:

```typescript
<ToggleGroup 
  type="single" 
  value={baseOfOperations} 
  onValueChange={(value) => value && setBaseOfOperations(value as BaseOfOperations)}
>
  <ToggleGroupItem value="ALL">All Locations</ToggleGroupItem>
  <ToggleGroupItem value="SLC">SLC</ToggleGroupItem>
  <ToggleGroupItem value="BJC">BJC</ToggleGroupItem>
</ToggleGroup>
```

### Adding New Filter Types
If you need additional filters (e.g., by role, by certification status):

1. Add state: `const [yourFilter, setYourFilter] = useState<YourType>("default")`
2. Include in query keys: `queryKey: ["/api/...", baseOfOperations, yourFilter]`
3. Add to API query params
4. Create a toggle/select component using shadcn components

## Chart Integration Pattern

### Using Recharts
All charts follow this pattern:

```typescript
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Cell } from "recharts";

// Define chart colors
const chartColors = ["#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b", "#10b981"];

// In your component:
<ResponsiveContainer width="100%" height={400}>
  <BarChart data={yourData} layout="vertical">
    <XAxis type="number" />
    <YAxis type="category" dataKey="name" width={200} />
    <Tooltip 
      formatter={(value: number) => [`${value} years`, 'Experience']}
      contentStyle={{ 
        backgroundColor: 'hsl(var(--card))', 
        border: '1px solid hsl(var(--border))'
      }}
    />
    <Bar dataKey="years" radius={[0, 4, 4, 0]}>
      {yourData.map((_, index) => (
        <Cell key={`cell-${index}`} fill={chartColors[index % chartColors.length]} />
      ))}
    </Bar>
  </BarChart>
</ResponsiveContainer>
```

### Tabs for Multiple Chart Views
Use shadcn's `Tabs` component:

```typescript
<Tabs defaultValue="view1">
  <TabsList className="grid w-full grid-cols-3">
    <TabsTrigger value="view1">View 1</TabsTrigger>
    <TabsTrigger value="view2">View 2</TabsTrigger>
    <TabsTrigger value="view3">View 3</TabsTrigger>
  </TabsList>
  
  <TabsContent value="view1">
    {/* Your chart */}
  </TabsContent>
  {/* More tabs */}
</Tabs>
```

## Styling Consistency

### KPI Cards
```typescript
<Card>
  <CardContent className="p-6">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-muted-foreground mb-1">Metric Label</p>
        <p className="text-4xl font-medium">{value}</p>
      </div>
      <div className="h-14 w-14 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
        <Icon className="h-7 w-7" />
      </div>
    </div>
  </CardContent>
</Card>
```

### Loading States
Always include loading states:
```typescript
{isLoading ? (
  <div className="h-10 w-20 bg-muted animate-pulse rounded" />
) : (
  <p>{data.value}</p>
)}
```

## Data Aggregation Patterns

### Aggregating by Equipment
```typescript
const equipmentMap = new Map<string, { name: string; count: number; months: number }>();

for (const user of filteredUsers) {
  const activeForm = await storage.getActiveWorkHistoryForm(user.id);
  if (!activeForm) continue;
  
  const entries = await storage.getExperienceByForm(activeForm.id);
  
  for (const entry of entries) {
    const key = `${entry.make}|${entry.series}|${entry.model}`;
    const existing = equipmentMap.get(key) || { 
      name: [entry.make, entry.series, entry.model].filter(Boolean).join(' - '), 
      count: 0, 
      months: 0 
    };
    existing.count += 1;
    existing.months += entry.calculatedDurationMonths || 0;
    equipmentMap.set(key, existing);
  }
}

// Convert to sorted array
const result = Array.from(equipmentMap.values())
  .sort((a, b) => b.months - a.months)
  .slice(0, 15); // Limit to top 15
```

## Testing

When testing new dashboard features:

1. **Test with different filters:**
   - ALL locations
   - SLC only
   - BJC only

2. **Test data scenarios:**
   - Users with no data
   - Users with partial data
   - Users with complete data

3. **Test reactivity:**
   - Change filters and verify all widgets update
   - Verify loading states appear during fetch
   - Verify data refreshes correctly

## Example: Adding a "Certification Status" Widget

### 1. Backend (`server/routes.ts`)
```typescript
app.get("/api/team-dashboard/certifications", isAuthenticated, isAdmin, async (req, res, next) => {
  try {
    const baseOfOperations = req.query.baseOfOperations as string | undefined;
    const allUsers = await storage.getAllUsers();
    const filteredUsers = baseOfOperations && baseOfOperations !== 'ALL'
      ? allUsers.filter(u => u.baseOfOperations === baseOfOperations)
      : allUsers;
    
    // Aggregate certification data
    let totalCertifications = 0;
    let activeCertifications = 0;
    
    for (const user of filteredUsers) {
      // ... your aggregation logic
    }
    
    res.json({
      totalCertifications,
      activeCertifications,
      percentageActive: (activeCertifications / totalCertifications * 100) || 0,
    });
  } catch (error) {
    next(error);
  }
});
```

### 2. Frontend (`client/src/pages/team-page.tsx`)
```typescript
// Add type
type CertificationStats = {
  totalCertifications: number;
  activeCertifications: number;
  percentageActive: number;
};

// Add query
const { data: certStats, isLoading: certLoading } = useQuery<CertificationStats>({
  queryKey: ["/api/team-dashboard/certifications", baseOfOperations],
  queryFn: async () => {
    const params = new URLSearchParams();
    if (baseOfOperations !== "ALL") {
      params.set("baseOfOperations", baseOfOperations);
    }
    const res = await fetch(`/api/team-dashboard/certifications?${params}`);
    if (!res.ok) throw new Error("Failed to fetch certifications");
    return res.json();
  },
});

// Add widget in JSX
<Card>
  <CardContent className="p-6">
    <div className="flex items-center justify-between">
      <div>
        <p className="text-sm text-muted-foreground mb-1">Active Certifications</p>
        {certLoading ? (
          <div className="h-10 w-20 bg-muted animate-pulse rounded" />
        ) : (
          <>
            <p className="text-4xl font-medium">
              {certStats?.activeCertifications || 0}
            </p>
            <p className="text-sm text-muted-foreground mt-1">
              {certStats?.percentageActive.toFixed(1)}% active
            </p>
          </>
        )}
      </div>
      <div className="h-14 w-14 rounded-lg bg-chart-2/10 text-chart-2 flex items-center justify-center">
        <Award className="h-7 w-7" />
      </div>
    </div>
  </CardContent>
</Card>
```

## Benefits of This Architecture

1. **Consistency:** All dashboard widgets follow the same pattern
2. **Maintainability:** Easy to understand and modify
3. **Scalability:** Simple to add new widgets without refactoring
4. **Reactivity:** Filters automatically update all components
5. **Type Safety:** TypeScript types throughout the stack
6. **Performance:** TanStack Query handles caching and refetching

## Next Steps

When adding new dashboard features:
1. Follow the backend API pattern
2. Use the frontend data fetching pattern
3. Include filters in query keys
4. Maintain consistent styling
5. Add proper loading states
6. Test with different filter combinations
