"use client";

import { useAuthStore } from "@/store/useAuthStore";
import { GraduationCap, Shield, Download, FileText, Lock, ChevronRight, PlayCircle } from "lucide-react";

export function MemberHub() {
  const { user } = useAuthStore();

  if (!user) return null;

  const isStudent = user.role === 'STUDENT' || user.role === 'ADMIN';

  return (
    <div className="max-w-[1200px] mx-auto p-6 animate-in fade-in duration-500">
      
      {/* HEADER */}
      <div className="mb-10 flex flex-col items-start gap-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-bold tracking-widest uppercase">
          {isStudent ? <GraduationCap className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
          Espace {isStudent ? 'Élève' : 'Membre'}
        </div>
        <h1 className="text-4xl md:text-5xl font-bold text-white tracking-tighter">
          Bienvenue, <span className="text-zinc-500">{user.displayName || user.email?.split('@')[0]}</span>
        </h1>
        <p className="text-zinc-400 text-lg max-w-2xl">
          {isStudent 
            ? "Retrouve ici toutes les ressources exclusives, téléchargements, templates TradingView et outils premium réservés aux élèves de l'académie."
            : "En tant que membre standard, tu as accès à tous nos outils en ligne de la salle de marché. Pour débloquer les templates, les indicateurs personnalisés et les cours, rejoins le programme Élève."}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        
        {/* RESOURCE 1: INDICATORS */}
        <div className={`glass-panel p-6 rounded-3xl border \${isStudent ? 'border-blue-500/30 bg-blue-500/5' : 'border-white/5 opacity-70'}`}>
          <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center mb-6">
            <Download className={`w-6 h-6 \${isStudent ? 'text-blue-400' : 'text-zinc-500'}`} />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Indicateurs Custom</h3>
          <p className="text-zinc-400 text-sm mb-6 leading-relaxed">
            Télécharge mes indicateurs exclusifs (Orderflow, Liquidité, Profils Volume) conçus pour NinjaTrader et Sierra Chart.
          </p>
          
          {isStudent ? (
            <button className="w-full flex items-center justify-between px-4 py-3 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-colors">
              <span>Télécharger .ZIP</span>
              <Download className="w-4 h-4" />
            </button>
          ) : (
            <div className="w-full flex items-center justify-between px-4 py-3 bg-black/50 text-zinc-500 font-bold rounded-xl border border-white/5">
              <span>Verrouillé (Élèves)</span>
              <Lock className="w-4 h-4" />
            </div>
          )}
        </div>

        {/* RESOURCE 2: TEMPLATES */}
        <div className={`glass-panel p-6 rounded-3xl border \${isStudent ? 'border-green-500/30 bg-green-500/5' : 'border-white/5 opacity-70'}`}>
          <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center mb-6">
            <FileText className={`w-6 h-6 \${isStudent ? 'text-green-400' : 'text-zinc-500'}`} />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Templates TradingView</h3>
          <p className="text-zinc-400 text-sm mb-6 leading-relaxed">
            Mes templates graphiques professionnels avec les bonnes couleurs, configurations et mises en page prêts à importer.
          </p>
          
          {isStudent ? (
            <button className="w-full flex items-center justify-between px-4 py-3 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-colors">
              <span>Ouvrir dans TV</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <div className="w-full flex items-center justify-between px-4 py-3 bg-black/50 text-zinc-500 font-bold rounded-xl border border-white/5">
              <span>Verrouillé (Élèves)</span>
              <Lock className="w-4 h-4" />
            </div>
          )}
        </div>

        {/* RESOURCE 3: COURS */}
        <div className={`glass-panel p-6 rounded-3xl border \${isStudent ? 'border-violet-500/30 bg-violet-500/5' : 'border-white/5 opacity-70'}`}>
          <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center mb-6">
            <PlayCircle className={`w-6 h-6 \${isStudent ? 'text-violet-400' : 'text-zinc-500'}`} />
          </div>
          <h3 className="text-xl font-bold text-white mb-2">Cours Orderflow</h3>
          <p className="text-zinc-400 text-sm mb-6 leading-relaxed">
            Accède à l'intégralité du module d'apprentissage vidéo "De Retail à Institutionnel".
          </p>
          
          {isStudent ? (
            <button className="w-full flex items-center justify-between px-4 py-3 bg-white text-black font-bold rounded-xl hover:bg-zinc-200 transition-colors">
              <span>Visionner</span>
              <PlayCircle className="w-4 h-4" />
            </button>
          ) : (
            <div className="w-full flex items-center justify-between px-4 py-3 bg-black/50 text-zinc-500 font-bold rounded-xl border border-white/5">
              <span>Verrouillé (Élèves)</span>
              <Lock className="w-4 h-4" />
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
