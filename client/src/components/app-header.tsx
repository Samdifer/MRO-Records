import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  LogOut, 
  Home, 
  Upload, 
  FileText, 
  BarChart3, 
  Users,
  Settings,
  CheckSquare,
  Shield,
  UserCog,
  X,
  ChevronDown,
  FolderOpen,
  Key,
  MapPin
} from "lucide-react";
import { Link, useLocation } from "wouter";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { User } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { PasswordChangeDialog } from "@/components/PasswordChangeDialog";

export function AppHeader() {
  const { user, logoutMutation } = useAuth();
  const [location, setLocation] = useLocation();
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const isImpersonating = (user as any)?.isImpersonating === true;
  const isRealAdmin = isImpersonating || user?.role === "admin";

  // Fetch all users for admin impersonation (only fetch if real admin)
  const { data: allUsers = [] } = useQuery<Omit<User, 'password'>[]>({
    queryKey: ['/api/admin/users'],
    enabled: isRealAdmin,
  });

  // Impersonation mutations
  const impersonateMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiRequest('POST', `/api/admin/impersonate/${userId}`, undefined);
      return await res.json();
    },
    onSuccess: (impersonatedUser) => {
      queryClient.setQueryData(['/api/user'], impersonatedUser);
      // Invalidate all data queries to ensure clean state for impersonated user
      queryClient.invalidateQueries({ queryKey: ['/api/forms'] });
      queryClient.invalidateQueries({ queryKey: ['/api/uploads'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/skills-chart'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/equipment-chart'] });
      queryClient.invalidateQueries({ queryKey: ['/api/experience-summary'] });
      queryClient.invalidateQueries({ queryKey: ['/api/employment-entries'] });
      queryClient.invalidateQueries({ queryKey: ['/api/airframe-experience'] });
      queryClient.invalidateQueries({ queryKey: ['/api/powerplant-experience'] });
      queryClient.invalidateQueries({ queryKey: ['/api/avionics-experience'] });
      queryClient.invalidateQueries({ queryKey: ['/api/processing-queue'] });
      // Navigate to home page to avoid showing stale data
      setLocation('/');
    },
  });

  const stopImpersonationMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/admin/stop-impersonation', undefined);
      return await res.json();
    },
    onSuccess: (adminUser) => {
      queryClient.setQueryData(['/api/user'], adminUser);
      // Invalidate all data queries to ensure clean state when returning to admin
      queryClient.invalidateQueries({ queryKey: ['/api/forms'] });
      queryClient.invalidateQueries({ queryKey: ['/api/uploads'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/stats'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/skills-chart'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dashboard/equipment-chart'] });
      queryClient.invalidateQueries({ queryKey: ['/api/experience-summary'] });
      queryClient.invalidateQueries({ queryKey: ['/api/employment-entries'] });
      queryClient.invalidateQueries({ queryKey: ['/api/airframe-experience'] });
      queryClient.invalidateQueries({ queryKey: ['/api/powerplant-experience'] });
      queryClient.invalidateQueries({ queryKey: ['/api/avionics-experience'] });
      queryClient.invalidateQueries({ queryKey: ['/api/processing-queue'] });
      // Navigate to home page to avoid showing stale data
      setLocation('/');
    },
  });

  const handleImpersonation = (userId: string) => {
    if (userId === 'stop') {
      stopImpersonationMutation.mutate();
    } else {
      impersonateMutation.mutate(userId);
    }
  };

  type NavItem = {
    path: string;
    icon: any;
    label: string;
    type?: 'link';
  } | {
    label: string;
    icon: any;
    type: 'dropdown';
    items: { path: string; icon: any; label: string }[];
  };

  const navItems: NavItem[] = [
    { path: "/", icon: Home, label: "Home", type: "link" },
    {
      label: "Record Tools",
      icon: FolderOpen,
      type: "dropdown",
      items: [
        { path: "/upload", icon: Upload, label: "Upload" },
        { path: "/forms", icon: FileText, label: "Work History" },
      ],
    },
    {
      label: "Checklists",
      icon: CheckSquare,
      type: "dropdown",
      items: [
        { path: "/checklists", icon: CheckSquare, label: "Maintenance P&P" },
        { path: "/onboarding", icon: UserCog, label: "Onboarding" },
        { path: "/repair-station", icon: FileText, label: "Repair Station" },
      ],
    },
    {
      label: "Dashboards",
      icon: BarChart3,
      type: "dropdown",
      items: [
        { path: "/dashboard", icon: BarChart3, label: "Personal Dashboard" },
        { path: "/team", icon: Users, label: "Team Dashboard" },
      ],
    },
    ...(isRealAdmin ? [{
      label: "Admin",
      icon: Settings,
      type: "dropdown" as const,
      items: [
        { path: "/admin", icon: Settings, label: "Admin Panel" },
        { path: "/admin/checklists", icon: CheckSquare, label: "Checklist Management" },
      ],
    }] : []),
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-primary text-primary-foreground shadow-md shrink-0">
      <div className="flex h-16 items-center px-4 md:px-6 gap-4">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center h-10 w-10 rounded-md bg-primary-foreground/10">
            <span className="text-xl font-bold">✈</span>
          </div>
          <div className="hidden sm:block">
            <h1 className="text-lg font-medium">Elevate MRO</h1>
            <p className="text-xs text-primary-foreground/80">Training Center</p>
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-1 ml-6 flex-1" data-tour-id="navigation">
          {navItems.map((item, index) => {
            const Icon = item.icon;
            
            if (item.type === 'dropdown') {
              const isAnyActive = item.items.some(subItem => {
                // Handle exact matches and parameterized routes (e.g., /onboarding/:userId)
                return location === subItem.path || location.startsWith(subItem.path + '/');
              });
              return (
                <DropdownMenu key={index}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={`gap-2 hover-elevate ${
                        isAnyActive 
                          ? "bg-primary-foreground/10 text-primary-foreground" 
                          : "text-primary-foreground/80 hover:text-primary-foreground"
                      }`}
                      data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <Icon className="h-4 w-4" />
                      {item.label}
                      <ChevronDown className="h-3 w-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                    {item.items.map((subItem) => {
                      const SubIcon = subItem.icon;
                      return (
                        <DropdownMenuItem 
                          key={subItem.path}
                          asChild
                          className="cursor-pointer"
                          data-testid={`nav-${subItem.label.toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          <Link href={subItem.path}>
                            <SubIcon className="mr-2 h-4 w-4" />
                            {subItem.label}
                          </Link>
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuContent>
                </DropdownMenu>
              );
            } else {
              const isActive = location === item.path;
              return (
                <Button
                  key={item.path}
                  asChild
                  variant="ghost"
                  size="sm"
                  className={`gap-2 hover-elevate ${
                    isActive 
                      ? "bg-primary-foreground/10 text-primary-foreground" 
                      : "text-primary-foreground/80 hover:text-primary-foreground"
                  }`}
                  data-testid={`nav-${item.label.toLowerCase()}`}
                >
                  <Link href={item.path}>
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                </Button>
              );
            }
          })}
          
          {/* Admin Impersonation Selector */}
          {isRealAdmin && user && (
            <div className="ml-4 flex items-center gap-2">
              <Select
                value={isImpersonating ? user.id : 'none'}
                onValueChange={handleImpersonation}
                disabled={impersonateMutation.isPending || stopImpersonationMutation.isPending}
              >
                <SelectTrigger 
                  className="w-[200px] bg-primary-foreground/10 text-primary-foreground border-primary-foreground/20 hover-elevate"
                  data-testid="select-impersonate-user"
                >
                  <UserCog className="h-4 w-4 mr-2" />
                  <SelectValue placeholder="Select user..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none" disabled>
                    Select user to impersonate
                  </SelectItem>
                  {isImpersonating && (
                    <SelectItem value="stop" data-testid="option-stop-impersonation">
                      Stop Impersonating
                    </SelectItem>
                  )}
                  {allUsers
                    .filter(u => u.role !== 'admin')
                    .sort((a, b) => a.fullName.localeCompare(b.fullName))
                    .map((u) => (
                      <SelectItem 
                        key={u.id} 
                        value={u.id}
                        data-testid={`option-impersonate-${u.id}`}
                      >
                        {u.fullName} ({u.email})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </nav>

        <div className="flex items-center gap-3 ml-auto">
          {user && (
            <>
              {/* Impersonation Warning Badge */}
              {isImpersonating && (
                <Badge 
                  variant="destructive"
                  className="hidden sm:inline-flex gap-1.5 animate-pulse"
                  data-testid="badge-impersonating"
                >
                  <Shield className="h-3 w-3" />
                  Viewing as {user.fullName}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-4 w-4 ml-1 hover:bg-destructive-foreground/20"
                    onClick={() => stopImpersonationMutation.mutate()}
                    data-testid="button-stop-impersonating-inline"
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </Badge>
              )}
              
              <Badge 
                variant="secondary" 
                className="hidden sm:inline-flex bg-primary-foreground/10 text-primary-foreground border-primary-foreground/20"
                data-testid="badge-user-role"
              >
                {user.role.charAt(0).toUpperCase() + user.role.slice(1)}
              </Badge>
              
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="ghost" 
                    className="relative h-10 w-10 rounded-full hover-elevate"
                    data-testid="button-user-menu"
                  >
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-primary-foreground/10 text-primary-foreground font-medium">
                        {getInitials(user.fullName)}
                      </AvatarFallback>
                    </Avatar>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel>
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium">{user.fullName}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {isRealAdmin && (
                    <>
                      <DropdownMenuItem
                        asChild
                        className="cursor-pointer"
                        data-testid="menu-item-admin"
                      >
                        <Link href="/admin">
                          <Shield className="mr-2 h-4 w-4" />
                          Admin Panel
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  <DropdownMenuItem
                    onClick={() => setPasswordDialogOpen(true)}
                    className="cursor-pointer"
                    data-testid="menu-item-password"
                  >
                    <Key className="mr-2 h-4 w-4" />
                    Password Management
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => {
                      const event = new CustomEvent('start-product-tour');
                      window.dispatchEvent(event);
                    }}
                    className="cursor-pointer"
                    data-testid="menu-item-tour"
                  >
                    <MapPin className="mr-2 h-4 w-4" />
                    Product Tour
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => logoutMutation.mutate()}
                    className="text-destructive focus:text-destructive cursor-pointer"
                    data-testid="menu-item-logout"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )}
        </div>
      </div>

      {/* Mobile Navigation */}
      <div className="md:hidden border-t border-primary-foreground/10">
        <nav className="flex items-center gap-1 px-2 py-2 overflow-x-auto">
          {navItems.flatMap((item, index) => {
            if (item.type === 'dropdown') {
              return item.items.map((subItem) => {
                const SubIcon = subItem.icon;
                const isActive = location === subItem.path;
                return (
                  <Link key={subItem.path} href={subItem.path}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={`gap-1.5 text-xs hover-elevate whitespace-nowrap ${
                        isActive 
                          ? "bg-primary-foreground/10 text-primary-foreground" 
                          : "text-primary-foreground/80"
                      }`}
                    >
                      <SubIcon className="h-3.5 w-3.5" />
                      {subItem.label}
                    </Button>
                  </Link>
                );
              });
            } else {
              const Icon = item.icon;
              const isActive = location === item.path;
              return [
                <Link key={item.path} href={item.path}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={`gap-1.5 text-xs hover-elevate whitespace-nowrap ${
                      isActive 
                        ? "bg-primary-foreground/10 text-primary-foreground" 
                        : "text-primary-foreground/80"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {item.label}
                  </Button>
                </Link>
              ];
            }
          })}
        </nav>
      </div>

      {/* Password Change Dialog */}
      <PasswordChangeDialog 
        open={passwordDialogOpen} 
        onOpenChange={setPasswordDialogOpen} 
      />
    </header>
  );
}
