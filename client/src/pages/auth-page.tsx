import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Redirect, useLocation, Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plane, Shield, BarChart3, CheckCircle2, Mail, AlertCircle } from "lucide-react";

const loginSchema = z.object({
  email: z.string().email("Valid email is required"),
  password: z.string().min(1, "Password is required"),
});

const insertUserSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  email: z.string().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  role: z.string().optional(),
});

const registerSchema = insertUserSchema.extend({
  confirmPassword: z.string().min(1, "Please confirm your password"),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type LoginFormData = z.infer<typeof loginSchema>;
type RegisterFormData = z.infer<typeof registerSchema>;

export default function AuthPage() {
  const { user, loginMutation, registerMutation } = useAuth();
  const [activeTab, setActiveTab] = useState("login");
  const [, setLocation] = useLocation();
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const registerForm = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
      fullName: "",
      email: "",
      role: "user",
    },
  });

  useEffect(() => {
    if (loginMutation.isSuccess || registerMutation.isSuccess) {
      loginForm.reset();
      registerForm.reset();
    }
  }, [loginMutation.isSuccess, registerMutation.isSuccess]);

  if (user) {
    return <Redirect to="/" />;
  }

  const onLogin = async (data: LoginFormData) => {
    setUnverifiedEmail(null); // Clear any previous unverified email state
    try {
      await loginMutation.mutateAsync(data);
    } catch (error: any) {
      // Check if the error is about unverified email
      const message = error.message?.toLowerCase() || "";
      if (message.includes("verify") || message.includes("not verified")) {
        setUnverifiedEmail(data.email);
      }
    }
  };

  const onRegister = async (data: RegisterFormData) => {
    const { confirmPassword, ...registerData } = data;
    try {
      await registerMutation.mutateAsync(registerData);
      // Store email in localStorage for verification page
      localStorage.setItem("pendingVerificationEmail", registerData.email);
      // Redirect to verification page
      setLocation(`/verify-email?email=${encodeURIComponent(registerData.email)}`);
    } catch {
      // Error handled by the mutation state
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left side - Form */}
      <div className="flex-1 flex items-center justify-center p-6 bg-background">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-primary text-primary-foreground">
                <Plane className="h-6 w-6" />
              </div>
            </div>
            <h1 className="text-3xl font-medium text-foreground">Elevate MRO Training Center</h1>
            <p className="text-base text-muted-foreground">
              AI-powered work history management for aviation professionals
            </p>
          </div>

          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login" data-testid="tab-login">Login</TabsTrigger>
              <TabsTrigger value="register" data-testid="tab-register">Register</TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <Card>
                <CardHeader>
                  <CardTitle>Welcome back</CardTitle>
                  <CardDescription>Enter your credentials to access your account</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={loginForm.handleSubmit(onLogin)} className="space-y-4">
                    {unverifiedEmail && (
                      <Alert className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950">
                        <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                        <AlertDescription className="text-amber-800 dark:text-amber-200">
                          Your email address is not verified yet.{" "}
                          <Link 
                            href={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`}
                            className="font-medium underline hover:no-underline"
                            data-testid="link-verify-from-error"
                          >
                            Click here to verify your email
                          </Link>
                        </AlertDescription>
                      </Alert>
                    )}
                    
                    <div className="space-y-2">
                      <Label htmlFor="login-email">Email</Label>
                      <Input
                        id="login-email"
                        type="email"
                        {...loginForm.register("email")}
                        placeholder="john@example.com"
                        data-testid="input-login-email"
                      />
                      {loginForm.formState.errors.email && (
                        <p className="text-sm text-destructive">{loginForm.formState.errors.email.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="login-password">Password</Label>
                      <Input
                        id="login-password"
                        type="password"
                        {...loginForm.register("password")}
                        placeholder="Enter password"
                        data-testid="input-login-password"
                      />
                      {loginForm.formState.errors.password && (
                        <p className="text-sm text-destructive">{loginForm.formState.errors.password.message}</p>
                      )}
                    </div>
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={loginMutation.isPending}
                      data-testid="button-login"
                    >
                      {loginMutation.isPending ? "Signing in..." : "Sign in"}
                    </Button>
                    
                    <div className="text-right">
                      <Link 
                        href="/forgot-password"
                        className="text-sm font-medium text-primary hover:underline"
                        data-testid="link-forgot-password"
                      >
                        Forgot password?
                      </Link>
                    </div>
                  </form>

                  <div className="mt-4 text-center">
                    <p className="text-sm text-muted-foreground">
                      Need to verify your email?{" "}
                      <Link 
                        href="/verify-email"
                        className="font-medium text-primary hover:underline"
                        data-testid="link-verify-email"
                      >
                        Complete verification
                      </Link>
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="register">
              <Card>
                <CardHeader>
                  <CardTitle>Create account</CardTitle>
                  <CardDescription>Register to start managing your work history</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={registerForm.handleSubmit(onRegister)} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="register-fullname">Full Name</Label>
                      <Input
                        id="register-fullname"
                        {...registerForm.register("fullName")}
                        placeholder="John Doe"
                        data-testid="input-register-fullname"
                      />
                      {registerForm.formState.errors.fullName && (
                        <p className="text-sm text-destructive">{registerForm.formState.errors.fullName.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="register-email">Email</Label>
                      <Input
                        id="register-email"
                        type="email"
                        {...registerForm.register("email")}
                        placeholder="john@example.com"
                        data-testid="input-register-email"
                      />
                      {registerForm.formState.errors.email && (
                        <p className="text-sm text-destructive">{registerForm.formState.errors.email.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="register-password">Password</Label>
                      <Input
                        id="register-password"
                        type="password"
                        {...registerForm.register("password")}
                        placeholder="Min. 8 characters"
                        data-testid="input-register-password"
                      />
                      {registerForm.formState.errors.password && (
                        <p className="text-sm text-destructive">{registerForm.formState.errors.password.message}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="register-confirm-password">Confirm Password</Label>
                      <Input
                        id="register-confirm-password"
                        type="password"
                        {...registerForm.register("confirmPassword")}
                        placeholder="Re-enter your password"
                        data-testid="input-register-confirm-password"
                      />
                      {registerForm.formState.errors.confirmPassword && (
                        <p className="text-sm text-destructive">{registerForm.formState.errors.confirmPassword.message}</p>
                      )}
                    </div>
                    <Button
                      type="submit"
                      className="w-full"
                      disabled={registerMutation.isPending}
                      data-testid="button-register"
                    >
                      {registerMutation.isPending ? "Creating account..." : "Create account"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Right side - Hero */}
      <div className="hidden lg:flex flex-1 bg-gradient-to-br from-primary via-primary/90 to-primary/80 p-12 items-center justify-center">
        <div className="max-w-lg text-primary-foreground space-y-8">
          <div>
            <h2 className="text-4xl font-medium mb-4">Aviation Maintenance Excellence</h2>
            <p className="text-lg text-primary-foreground/90">
              Streamline your KA-310/TR-1005 work history forms with AI-powered document processing
            </p>
          </div>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-primary-foreground/10 flex items-center justify-center">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-medium mb-1">Compliance Ready</h3>
                <p className="text-sm text-primary-foreground/80">Ensure accuracy for regulatory compliance with validated data extraction</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-primary-foreground/10 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-medium mb-1">Automated Processing</h3>
                <p className="text-sm text-primary-foreground/80">Extract structured data from resumes and training documents automatically</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-primary-foreground/10 flex items-center justify-center">
                <BarChart3 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-medium mb-1">Team Insights</h3>
                <p className="text-sm text-primary-foreground/80">Real-time analytics on team skills, experience, and certifications</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
