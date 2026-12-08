"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAppStore, Language } from "@/store/useAppStore";
import { useAuthStore } from "@/store/useAuthStore";
import { translations } from "@/i18n";
import { Terminal, LayoutDashboard, UserCircle, LogOut, ChevronDown, GraduationCap, Shield, Compass } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";

export function Navbar() {
  const pathname = usePathname();
  const { activeView, setActiveView, isTerminalMode, toggleTerminalMode, language, setLanguage } = useAppStore();
  const { user, loading, setAuthModalOpen } = useAuthStore();
  const t = (translations as any)[language];
  const isFirstLoad = useRef(true);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Auto-détection de la langue du navigateur
  useEffect(() => {
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
      const browserLang = navigator.language.split('-')[0].toLowerCase();
      const supported: Language[] = ['en', 'fr', 'it', 'es', 'de', 'ru', 'ja'];
      if (supported.includes(browserLang as Language)) {
        setLanguage(browserLang as Language);
      }
    }
  }, [setLanguage]);

  const handleLogout = async () => {
    await signOut(auth);
    setIsDropdownOpen(false);
    setActiveView('SHOWCASE');
  };

  const isStudent = user?.role === 'STUDENT' || user?.role === 'ADMIN';

  if (pathname === '/checklists') {
    return null;
  }

  return (
    <nav className="fixed top-0 w-full z-50 glass-panel px-6 py-4 transition-colors duration-300">
      <div className="max-w-[1600px] mx-auto flex justify-between items-center">
        {/* Logo */}
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => setActiveView('SHOWCASE')}>
          <span className="text-xl font-bold tracking-tighter text-white">
            VALHALLA<span className="text-zinc-500">CAPITAL</span>
          </span>
        </div>

        {/* Right Side */}
        <div className="flex items-center gap-6">
          <div className="relative flex items-center">
            <select 
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="bg-transparent text-white/70 text-sm font-bold tracking-wider outline-none cursor-pointer hover:text-white transition-colors border-none appearance-none pr-4 uppercase"
            >
              <option value="en" className="bg-black text-white">EN</option>
              <option value="fr" className="bg-black text-white">FR</option>
              <option value="it" className="bg-black text-white">IT</option>
              <option value="es" className="bg-black text-white">ES</option>
              <option value="de" className="bg-black text-white">DE</option>
              <option value="ru" className="bg-black text-white">RU</option>
              <option value="ja" className="bg-black text-white">JA</option>
            </select>
            <div className="absolute right-0 pointer-events-none">
              <svg className="w-3 h-3 text-white/50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
            </div>
          </div>

          <button
            onClick={() => setActiveView(activeView === 'TERMINAL' ? 'SHOWCASE' : 'TERMINAL')}
            className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all duration-300 ${
              activeView === 'TERMINAL' 
                ? "bg-green-500/10 border-green-500/30 hover:bg-green-500/20 text-green-400" 
                : "bg-white/5 border-white/10 hover:bg-white/10 text-white"
            }`}
          >
            <motion.div
              initial={false}
              animate={{ rotate: activeView === 'TERMINAL' ? 180 : 0 }}
              transition={{ duration: 0.3 }}
            >
              {activeView === 'TERMINAL' ? (
                <Terminal className="w-4 h-4" />
              ) : (
                <LayoutDashboard className="w-4 h-4" />
              )}
            </motion.div>
            <span className="text-xs font-bold tracking-widest">
              {activeView === 'TERMINAL' ? t.navTerminal : t.navShowcase}
            </span>
          </button>

          {/* Auth Section */}
          {!loading && (
            <div className="relative">
              {user ? (
                <div>
                  <button 
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 transition-colors"
                  >
                    <UserCircle className="w-5 h-5 text-blue-400" />
                    <span className="text-sm font-bold text-white truncate max-w-[100px]">
                      {user.displayName || user.email?.split('@')[0]}
                    </span>
                    <ChevronDown className="w-3 h-3 text-zinc-400" />
                  </button>

                  <AnimatePresence>
                    {isDropdownOpen && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute right-0 mt-2 w-56 bg-[#09090b] border border-white/10 rounded-2xl shadow-2xl overflow-hidden"
                      >
                        <div className="p-4 border-b border-white/5">
                          <p className="text-xs text-zinc-500">Connecté en tant que</p>
                          <p className="text-sm text-white font-bold truncate">{user.email}</p>
                          <div className="mt-2 inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-blue-500/20 text-blue-400 text-xs font-bold uppercase tracking-wider border border-blue-500/20">
                            {isStudent ? <GraduationCap className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                            {user.role}
                          </div>
                        </div>
                        <div className="p-2">
                          <button 
                            onClick={() => {
                              setActiveView('HUB');
                              setIsDropdownOpen(false);
                            }}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-white hover:bg-white/10 rounded-xl transition-colors"
                          >
                            <Compass className="w-4 h-4 text-blue-400" />
                            Espace {isStudent ? 'Élève' : 'Membre'}
                          </button>
                          
                          <button 
                            onClick={handleLogout}
                            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-red-400 hover:bg-red-500/10 rounded-xl transition-colors mt-1"
                          >
                            <LogOut className="w-4 h-4" />
                            Déconnexion
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <button 
                  onClick={() => setAuthModalOpen(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold rounded-full transition-colors"
                >
                  <UserCircle className="w-4 h-4" />
                  Connexion
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </nav>
  );
}
