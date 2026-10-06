"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { AuthModal } from "./AuthModal";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { initializeAuth } = useAuthStore();

  useEffect(() => {
    const unsubscribe = initializeAuth();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [initializeAuth]);

  return (
    <>
      {children}
      <AuthModal />
    </>
  );
}
