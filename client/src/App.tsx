import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/hooks/use-auth";
import { ProtectedRoute } from "@/lib/protected-route";
import { ProductTourProvider } from "@/contexts/ProductTourContext";
import { ProductTour } from "@/components/tour/ProductTour";

import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import VerifyEmailPage from "@/pages/verify-email-page";
import ForgotPasswordPage from "@/pages/forgot-password-page";
import ResetPasswordPage from "@/pages/reset-password-page";
import HomePage from "@/pages/home-page";
import UploadPage from "@/pages/upload-page";
import FormsPage from "@/pages/forms-page";
import FormEditPage from "@/pages/form-edit-page";
import ChecklistsPage from "@/pages/checklists-page";
import OnboardingChecklistPage from "@/pages/onboarding-checklist-page";
import RepairStationChecklistPage from "@/pages/repair-station-checklist-page";
import AdminChecklistsDashboard from "@/pages/admin-checklists-dashboard";
import DashboardPage from "@/pages/dashboard-page";
import TeamPage from "@/pages/team-page";
import AdminPage from "@/pages/admin-page";

function Router() {
  return (
    <Switch>
      <Route path="/auth" component={AuthPage} />
      <Route path="/verify-email" component={VerifyEmailPage} />
      <Route path="/forgot-password" component={ForgotPasswordPage} />
      <Route path="/reset-password" component={ResetPasswordPage} />
      <ProtectedRoute path="/" component={HomePage} />
      <ProtectedRoute path="/upload" component={UploadPage} />
      <ProtectedRoute path="/forms" component={FormsPage} />
      <ProtectedRoute path="/forms/:id" component={FormEditPage} />
      <ProtectedRoute path="/checklists" component={ChecklistsPage} />
      <ProtectedRoute path="/onboarding/:userId" component={OnboardingChecklistPage} />
      <ProtectedRoute path="/onboarding" component={OnboardingChecklistPage} />
      <ProtectedRoute path="/repair-station/:userId" component={RepairStationChecklistPage} />
      <ProtectedRoute path="/repair-station" component={RepairStationChecklistPage} />
      <ProtectedRoute path="/admin/checklists" component={AdminChecklistsDashboard} />
      <ProtectedRoute path="/dashboard" component={DashboardPage} />
      <ProtectedRoute path="/team" component={TeamPage} />
      <ProtectedRoute path="/admin" component={AdminPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <AuthProvider>
          <ProductTourProvider>
            <Toaster />
            <ProductTour />
            <Router />
          </ProductTourProvider>
        </AuthProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
