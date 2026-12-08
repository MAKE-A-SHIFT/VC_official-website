"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { TradingChecklists } from "@/components/tools/TradingChecklists";

function ChecklistsContent() {
  const searchParams = useSearchParams();
  const playbookParam = searchParams.get("playbook") || undefined;

  return (
    <div className="-mt-24 min-h-screen bg-[#0B0D10] p-3 sm:p-5">
      <div className="max-w-xl mx-auto">
        <TradingChecklists initialPlaybookId={playbookParam} standalone />
      </div>
    </div>
  );
}

export default function ChecklistsPage() {
  return (
    <Suspense
      fallback={
        <div className="-mt-24 min-h-screen bg-[#0B0D10] p-4 flex items-center justify-center text-slate-400 text-sm">
          Chargement des checklists...
        </div>
      }
    >
      <ChecklistsContent />
    </Suspense>
  );
}
