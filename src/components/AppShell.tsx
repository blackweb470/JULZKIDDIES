"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { ShellProvider } from "@/components/ShellProvider";
import { Sidebar } from "@/components/Sidebar";
import { TopGuardrailBar } from "@/components/TopGuardrailBar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isPublic =
    pathname === "/" ||
    pathname?.startsWith("/store") ||
    pathname?.startsWith("/login");
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    if (isPublic) {
      setAuthChecked(true);
      return;
    }
    let active = true;
    const check = async () => {
      try {
        const res = await fetch("/api/auth/admin/me", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        if (json.authenticated) {
          setAuthenticated(true);
          setAuthChecked(true);
        } else {
          setAuthenticated(false);
          setAuthChecked(true);
          router.replace("/login");
        }
      } catch {
        if (active) {
          setAuthChecked(true);
        }
      }
    };
    void check();
    return () => {
      active = false;
    };
  }, [isPublic, pathname, router]);

  if (isPublic) {
    return <>{children}</>;
  }

  if (!authChecked || !authenticated) {
    return (
      <div className="min-h-screen bg-[#09090b] text-zinc-400 flex items-center justify-center text-xs font-mono">
        {!authChecked ? "Verifying admin session..." : "Redirecting to sign in..."}
      </div>
    );
  }

  return (
    <ShellProvider>
      <div className="flex min-h-screen">
        <Sidebar />
        <div className="flex flex-1 flex-col min-w-0">
          <TopGuardrailBar />
          <main className="flex-1 p-5 lg:p-7 max-w-[1440px] w-full mx-auto">
            {children}
          </main>
        </div>
      </div>
    </ShellProvider>
  );
}
