"use client";

import { useEffect } from "react";
import { useAuthStore } from "@/store/useAuthStore";
import { useAppStore } from "@/store/useAppStore";
import { AuthModal } from "./AuthModal";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { initializeAuth, user } = useAuthStore();
  const { hydrateLocalData, connectCloudSync, disconnectCloudSync } = useAppStore();

  useEffect(() => {
    hydrateLocalData();
  }, [hydrateLocalData]);

  useEffect(() => {
    const unsubscribe = initializeAuth();
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [initializeAuth]);

  useEffect(() => {
    if (!user?.uid) {
      disconnectCloudSync();
      return;
    }
    const unsubscribeCloud = connectCloudSync(user.uid);
    return () => {
      unsubscribeCloud();
      disconnectCloudSync();
    };
  }, [user?.uid, connectCloudSync, disconnectCloudSync]);

  return (
    <>
      {children}
      <AuthModal />
    </>
  );
}
