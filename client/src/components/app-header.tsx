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
  Shield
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

export function AppHeader() {
  const { user, logoutMutation } = useAuth();
  const [location] = useLocation();

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const navItems = [
    { path: "/", icon: Home, label: "Home" },
    { path: "/upload", icon: Upload, label: "Upload" },
    { path: "/forms", icon: FileText, label: "Work History" },
    { path: "/checklists", icon: CheckSquare, label: "Checklists" },
    { path: "/dashboard", icon: BarChart3, label: "Dashboard" },
    ...(user?.role === "admin" ? [{ path: "/team", icon: Users, label: "Team" }] : []),
    ...(user?.role === "admin" ? [{ path: "/admin", icon: Settings, label: "Admin" }] : []),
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

        <nav className="hidden md:flex items-center gap-1 ml-6 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.path;
            return (
              <Link key={item.path} href={item.path}>
                <Button
                  variant="ghost"
                  size="sm"
                  className={`gap-2 hover-elevate ${
                    isActive 
                      ? "bg-primary-foreground/10 text-primary-foreground" 
                      : "text-primary-foreground/80 hover:text-primary-foreground"
                  }`}
                  data-testid={`nav-${item.label.toLowerCase()}`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Button>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 ml-auto">
          {user && (
            <>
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
                  {user.role === "admin" && (
                    <>
                      <Link href="/admin">
                        <DropdownMenuItem
                          className="cursor-pointer"
                          data-testid="menu-item-admin"
                        >
                          <Shield className="mr-2 h-4 w-4" />
                          Admin Panel
                        </DropdownMenuItem>
                      </Link>
                      <DropdownMenuSeparator />
                    </>
                  )}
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
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.path;
            return (
              <Link key={item.path} href={item.path}>
                <Button
                  variant="ghost"
                  size="sm"
                  className={`gap-1.5 text-xs hover-elevate ${
                    isActive 
                      ? "bg-primary-foreground/10 text-primary-foreground" 
                      : "text-primary-foreground/80"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </Button>
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
