import { createContext, ReactNode, useContext, useState, useCallback } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { getSessionToken, setSessionToken, clearSessionToken } from "../lib/convex";
import { useToast } from "@/hooks/use-toast";
import { Id } from "../../../convex/_generated/dataModel";

type User = {
  _id: Id<"users">;
  fullName: string;
  email: string;
  role: "admin" | "user";
  emailVerified: boolean;
  verifiedAt?: number;
  roleTitle?: string;
  technicianLevel?: string;
  employeeNumber?: string;
  dateOfHire?: string;
  baseOfOperations?: string;
  billable: boolean;
  onboardingCompleted: boolean;
  skipOnboardingTour: boolean;
  _creationTime: number;
  isImpersonating?: boolean;
  realAdminId?: Id<"users">;
};

type LoginData = { email: string; password: string };
type RegisterData = { fullName: string; email: string; password: string };

type AuthContextType = {
  user: User | null;
  isLoading: boolean;
  error: Error | null;
  token: string | null;
  loginMutation: {
    mutate: (data: LoginData) => void;
    mutateAsync: (data: LoginData) => Promise<any>;
    isPending: boolean;
    isSuccess: boolean;
    isError: boolean;
    error: Error | null;
  };
  logoutMutation: {
    mutate: () => void;
    mutateAsync: () => Promise<void>;
    isPending: boolean;
    isSuccess: boolean;
    isError: boolean;
    error: Error | null;
  };
  registerMutation: {
    mutate: (data: RegisterData) => void;
    mutateAsync: (data: RegisterData) => Promise<any>;
    isPending: boolean;
    isSuccess: boolean;
    isError: boolean;
    error: Error | null;
  };
};

export const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { toast } = useToast();
  const [token, setToken] = useState<string | null>(getSessionToken());
  const [loginState, setLoginState] = useState({ isPending: false, isSuccess: false, isError: false, error: null as Error | null });
  const [registerState, setRegisterState] = useState({ isPending: false, isSuccess: false, isError: false, error: null as Error | null });
  const [logoutState, setLogoutState] = useState({ isPending: false, isSuccess: false, isError: false, error: null as Error | null });

  // Query current user using session token
  const user = useQuery(
    api.authQueries.getUser,
    token ? { token } : "skip"
  );

  const loginAction = useAction(api.auth.login);
  const logoutAction = useAction(api.auth.logout);
  const registerAction = useAction(api.auth.register);

  const loginMutate = useCallback(async (credentials: LoginData) => {
    setLoginState({ isPending: true, isSuccess: false, isError: false, error: null });
    try {
      const result = await loginAction(credentials);
      setSessionToken(result.token);
      setToken(result.token);
      setLoginState({ isPending: false, isSuccess: true, isError: false, error: null });
      return result;
    } catch (e: any) {
      const error = new Error(e.data?.message || e.message || "Login failed");
      setLoginState({ isPending: false, isSuccess: false, isError: true, error });
      toast({
        title: "Login failed",
        description: error.message,
        variant: "destructive",
      });
      throw error;
    }
  }, [loginAction, toast]);

  const registerMutate = useCallback(async (data: RegisterData) => {
    setRegisterState({ isPending: true, isSuccess: false, isError: false, error: null });
    try {
      const result = await registerAction(data);
      setRegisterState({ isPending: false, isSuccess: true, isError: false, error: null });
      return result;
    } catch (e: any) {
      const error = new Error(e.data?.message || e.message || "Registration failed");
      setRegisterState({ isPending: false, isSuccess: false, isError: true, error });
      toast({
        title: "Registration failed",
        description: error.message,
        variant: "destructive",
      });
      throw error;
    }
  }, [registerAction, toast]);

  const logoutMutate = useCallback(async () => {
    setLogoutState({ isPending: true, isSuccess: false, isError: false, error: null });
    try {
      if (token) {
        await logoutAction({ token });
      }
      clearSessionToken();
      setToken(null);
      setLogoutState({ isPending: false, isSuccess: true, isError: false, error: null });
    } catch (e: any) {
      clearSessionToken();
      setToken(null);
      const error = new Error(e.message || "Logout failed");
      setLogoutState({ isPending: false, isSuccess: false, isError: true, error });
    }
  }, [token, logoutAction]);

  return (
    <AuthContext.Provider
      value={{
        user: (user as User) ?? null,
        isLoading: user === undefined && token !== null,
        error: null,
        token,
        loginMutation: {
          mutate: (data: LoginData) => { loginMutate(data).catch(() => {}); },
          mutateAsync: loginMutate,
          ...loginState,
        },
        logoutMutation: {
          mutate: () => { logoutMutate().catch(() => {}); },
          mutateAsync: logoutMutate,
          ...logoutState,
        },
        registerMutation: {
          mutate: (data: RegisterData) => { registerMutate(data).catch(() => {}); },
          mutateAsync: registerMutate,
          ...registerState,
        },
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
