"use client";

import { useAppStore } from "@/store/useAppStore";
import { ShowcaseView } from "@/components/views/ShowcaseView";
import { TerminalView } from "@/components/views/TerminalView";
import { MemberHub } from "@/components/hub/MemberHub";
import { LegalModal } from "@/components/layout/LegalModal";
import { Footer } from "@/components/layout/Footer";

export default function Home() {
  const { activeView } = useAppStore();

  return (
    <div className="w-full min-h-screen transition-all duration-500 flex flex-col">
      <div className="flex-1">
        {activeView === 'TERMINAL' && <TerminalView />}
        {activeView === 'SHOWCASE' && <ShowcaseView />}
        {activeView === 'HUB' && <MemberHub />}
      </div>
      <Footer />
      <LegalModal />
    </div>
  );
}
