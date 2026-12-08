"use client";
import React, { useState, useEffect, useMemo } from "react";
import { AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from "recharts";
import { useAppStore, Trade } from "@/store/useAppStore";
import { translations } from "@/i18n";
import { Crosshair, Edit2, AlertCircle, BookOpen, TrendingUp, Filter, Activity, Plus, X, Calendar, ArrowRight, Tag, Trash2, LayoutDashboard, Target, HelpCircle, Copy, Cloud, CloudOff, ExternalLink, CheckCircle2, ShieldAlert } from "lucide-react";
import { useAuthStore } from "@/store/useAuthStore";
import { TradingChecklists, computePlaybookStatus } from "./TradingChecklists";
import { driver } from "driver.js";
import "driver.js/dist/driver.css";


// --- CONSTANTES ---
const AVAILABLE_MISTAKES = ["FOMO", "Revenge Trading", "Overleveraged", "Hesitation", "Moved Stop Loss", "Traded outside Killzone"];

export function TradingJournal() {
  const { language } = useAppStore();
  const t = (translations[language].terminal as any) || {}; const tRoot = translations[language] as any;

  const startTour = () => {
    const d = driver({
      showProgress: true,
      animate: true,
      allowClose: true,
      doneBtnText: 'Commencer !',
      nextBtnText: 'Suivant ➔',
      prevBtnText: '⬅ Précédent',
      steps: [
        {
          element: '#tour-header',
          popover: {
            title: 'Bienvenue dans ton Journal Pro 🚀',
            description: 'Cet outil remplace les vieux journaux Excel. Il calcule automatiquement tes stats et repère tes mauvaises habitudes.',
            side: 'bottom', align: 'start'
          }
        },
        {
          element: '#tour-account-switcher',
          popover: {
            title: 'Filtre par Compte',
            description: 'Sépare tes trades Funded, Challenge ou Perso pour analyser tes performances sans les mélanger.',
            side: 'bottom', align: 'center'
          }
        },
        {
          element: '#tour-kpis',
          popover: {
            title: 'KPIs en Temps Réel',
            description: 'Ton PnL Net, Win Rate et Profit Factor s\'actualisent instantanément à chaque nouveau trade.',
            side: 'bottom', align: 'start'
          }
        },
        {
          element: '#tour-rpg-stats',
          popover: {
            title: 'Ton Profil Psychologique',
            description: 'C\'est ici qu\'on gamifie. Fais une erreur (ex: FOMO), et tes statistiques de discipline baisseront. Gère bien ton risque, et ton niveau montera.',
            side: 'left', align: 'start'
          }
        },
        {
          element: '#tour-tabs',
          popover: {
            title: 'Navigue dans tes Données',
            description: 'Explore tes Rapports, évalue tes Stratégies (Playbooks) et consulte ton registre complet de trades.',
            side: 'top', align: 'center'
          }
        },
        {
          element: '#tour-tab-LOGBOOK',
          popover: {
            title: 'Ajoute ton Premier Trade !',
            description: 'Clique sur cet onglet, puis sur "Add Trade" pour démarrer. Déclare tes profits, tes Drawdowns (MFE/MAE) et laisse la magie opérer.',
            side: 'bottom', align: 'center'
          }
        }
      ]
    });
    
    setActiveTab('DASHBOARD');
    setTimeout(() => d.drive(), 300);
  };


  // --- ÉTATS ---
  const [isMounted, setIsMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<'DASHBOARD' | 'LOGBOOK' | 'PLAYBOOKS' | 'REPORTS'>('DASHBOARD');
  const [openPlaybookId, setOpenPlaybookId] = useState<string | null>(null);
  const { user, setAuthModalOpen } = useAuthStore();
  const {
    trades,
    setTrades,
    addTrade,
    deleteTrade: removeTradeById,
    activeAccount,
    setActiveAccount,
    accounts,
    addAccount,
    removeAccount,
    playbooks,
    playbookModels,
    createPlaybookModel,
    duplicatePlaybookModel,
    deletePlaybookModel,
    renameAccount,
    syncStatus,
  } = useAppStore();
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAccMgrOpen, setIsAccMgrOpen] = useState(false);
  const [dashLeftFilter, setDashLeftFilter] = useState("ALL");
  const [dashRightFilter, setDashRightFilter] = useState("ALL");
  useEffect(() => {
    setDashRightFilter(activeAccount === "ALL" ? "ALL" : "ACC_" + activeAccount);
  }, [activeAccount]);
  const handleNewPlaybook = () => {
    const name = window.prompt(tRoot.tjNewPbPrompt || "Nom de la nouvelle méthode (Playbook) :");
    if (name && name.trim()) {
      const created = createPlaybookModel(name.trim());
      setOpenPlaybookId(created.id);
    }
  };
  // removed old prompt: m�thode 
  const handleNewAccount = () => {
    const name = window.prompt(tRoot.tjNewAccPrompt);
    if (name && name.trim()) {
      addAccount(name.trim());
    }
  };

  // Formulaire d'ajout
  const [formData, setFormData] = useState<Partial<Trade>>({
    direction: "LONG",
    asset: "NQ100",
    date: new Date().toISOString().split('T')[0],
    account: "FUNDED_1",
    playbook: playbooks[0] || "PBD-AMT (Zones HTF)",
    mistakes: [],
    pnl: 0,
    mfe: 0,
    mae: 0
  });

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (playbooks.length > 0 && (!formData.playbook || !playbooks.includes(formData.playbook))) {
      setFormData((prev) => ({ ...prev, playbook: playbooks[0] }));
    }
  }, [playbooks, formData.playbook]);

  // --- LOGIQUE DE CALCUL DYNAMIQUE ---
  const filteredTrades = useMemo(() => {
    return activeAccount === 'ALL' ? trades : trades.filter(t => t.account === activeAccount);
  }, [trades, activeAccount]);

  
  // Stats Account Specifique
  const stats = useMemo(() => {
    const totalPnL = filteredTrades.reduce((sum, t) => sum + t.pnl, 0);
    const wins = filteredTrades.filter(t => t.pnl > 0);
    const losses = filteredTrades.filter(t => t.pnl < 0);
    const winRate = filteredTrades.length ? (wins.length / filteredTrades.length) * 100 : 0;
    
    const grossProfit = wins.reduce((sum, t) => sum + t.pnl, 0);
    const grossLoss = Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0));
    const profitFactor = grossLoss === 0 ? (grossProfit > 0 ? 99 : 0) : (grossProfit / grossLoss);
    
    const avgWin = wins.length ? grossProfit / wins.length : 0;
    const avgLoss = losses.length ? grossLoss / losses.length : 0;
    const edge = (winRate/100 * avgWin) - ((1 - winRate/100) * avgLoss);

    let cumulative = 0;
    const xpData = [...filteredTrades].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()).map(t => {
      cumulative += t.pnl;
      return { date: t.date, pnl: cumulative };
    });

    const mistakesCost: Record<string, number> = {};
    losses.forEach(t => {
      t.mistakes.forEach(m => {
        mistakesCost[m] = (mistakesCost[m] || 0) + Math.abs(t.pnl);
      });
    });
    const mistakesData = Object.keys(mistakesCost).map(k => ({ name: k, lost: mistakesCost[k] })).sort((a, b) => b.lost - a.lost);

    const playbooks: Record<string, { wins: number, total: number, pnl: number }> = {};
    filteredTrades.forEach(t => {
      if (!playbooks[t.playbook]) playbooks[t.playbook] = { wins: 0, total: 0, pnl: 0 };
      playbooks[t.playbook].total += 1;
      if (t.pnl > 0) playbooks[t.playbook].wins += 1;
      playbooks[t.playbook].pnl += t.pnl;
    });

    return { totalPnL, winRate, profitFactor, edge, xpData, mistakesData, playbooks, winCount: wins.length, lossCount: losses.length };
  }, [filteredTrades]);

  // Stats Globales (GENERAL)
  
  const calculateDashboardStats = (filter: string) => {
    let targetTrades = trades;
    if (filter !== "ALL") {
      if (filter.startsWith("ACC_")) {
        const acc = filter.replace("ACC_", "");
        targetTrades = trades.filter(t => t.account === acc);
      } else if (filter.startsWith("PB_")) {
        const pb = filter.replace("PB_", "");
        targetTrades = trades.filter(t => t.playbook === pb);
      }
    }
    const totalPnL = targetTrades.reduce((sum, t) => sum + t.pnl, 0);
    const wins = targetTrades.filter(t => t.pnl > 0);
    const losses = targetTrades.filter(t => t.pnl < 0);
    const winRate = targetTrades.length ? (wins.length / targetTrades.length) * 100 : 0;
    const grossProfit = wins.reduce((sum, t) => sum + t.pnl, 0);
    const grossLoss = Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0));
    const profitFactor = grossLoss === 0 ? (grossProfit > 0 ? 99 : 0) : (grossProfit / grossLoss);
    const avgWin = wins.length ? grossProfit / wins.length : 0;
    const avgLoss = losses.length ? grossLoss / losses.length : 0;
    const edge = (winRate/100 * avgWin) - ((1 - winRate/100) * avgLoss);
    return { totalPnL, winRate, profitFactor, edge, winCount: wins.length, lossCount: losses.length, targetTrades };
  };

  const leftStats = useMemo(() => calculateDashboardStats(dashLeftFilter), [trades, dashLeftFilter]);
  const rightStats = useMemo(() => calculateDashboardStats(dashRightFilter), [trades, dashRightFilter]);
  
  

  // --- ACTIONS ---
  const handleAddTrade = (e: React.FormEvent) => {
    e.preventDefault();
    const newTrade: Trade = {
      id: Date.now().toString(),
      date: formData.date || new Date().toISOString().split('T')[0],
      asset: formData.asset || 'UNKNOWN',
      direction: formData.direction as "LONG" | "SHORT",
      pnl: Number(formData.pnl) || 0,
      playbook: formData.playbook || 'Uncategorized',
      mistakes: formData.mistakes || [],
      mfe: Number(formData.mfe) || 0,
      mae: -Math.abs(Number(formData.mae) || 0),
      account: formData.account || 'FUNDED_1'
    };
    addTrade(newTrade);
    setIsAddModalOpen(false);
    // Reset Form
    setFormData({ ...formData, pnl: 0, mfe: 0, mae: 0, mistakes: [] });
  };

  const deleteTrade = (id: string) => {
    if(confirm("Supprimer ce trade ?")) {
      removeTradeById(id);
    }
  };

  const toggleMistake = (m: string) => {
    const current = formData.mistakes || [];
    if (current.includes(m)) setFormData({ ...formData, mistakes: current.filter(x => x !== m) });
    else setFormData({ ...formData, mistakes: [...current, m] });
  };

  if (!isMounted) return null;

  // -------------------------------------------------------------
  // RENDERS
  // -------------------------------------------------------------

  
  const renderDashboard = () => (
    <div className="space-y-8 animate-in fade-in duration-500">
      
      {/* Jumeaux: GENERAL vs SELECTED ACCOUNT */}
      <div className="flex items-center gap-4 mb-2">
        <h3 className="font-bold text-white text-lg">{tRoot.tjCompPerf}</h3>
      </div>
      
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        
        {/* DASHBOARD GENERAL */}
        <div className="bg-[#111113]/50 border border-white/5 rounded-2xl p-6 relative">
          
  <select value={dashLeftFilter} onChange={e => setDashLeftFilter(e.target.value)} className="absolute -top-3 right-4 bg-zinc-800 text-white text-[10px] font-bold px-2 py-1 rounded outline-none cursor-pointer">
    <option value="ALL">GENERAL (ALL)</option>
    <optgroup label="Comptes">
      {accounts.map(acc => <option key={acc} value={"ACC_"+acc}>COMPTE: {acc}</option>)}
    </optgroup>
    <optgroup label="Méthodes">
      {playbooks.map(pb => <option key={pb} value={"PB_"+pb}>METHODE: {pb}</option>)}
    </optgroup>
  </select>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#09090b] border border-white/5 rounded-xl p-4 flex flex-col justify-between">
              <p className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase">Net PnL</p>
              <p className={`text-2xl font-black tracking-tighter ${leftStats.totalPnL >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {leftStats.totalPnL >= 0 ? '+' : ''}${leftStats.totalPnL.toLocaleString()}
              </p>
            </div>
            <div className="bg-[#09090b] border border-white/5 rounded-xl p-4 flex flex-col justify-between">
              <p className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase">Win Rate</p>
              <div className="flex items-end gap-2">
                <p className="text-2xl font-black text-white tracking-tighter">{leftStats.winRate.toFixed(1)}%</p>
                <p className="text-[10px] text-zinc-500 mb-1">{leftStats.winCount}W - {leftStats.lossCount}L</p>
              </div>
            </div>
            <div className="bg-[#09090b] border border-white/5 rounded-xl p-4 flex flex-col justify-between">
              <p className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase">Profit Factor</p>
              <p className="text-2xl font-black text-white tracking-tighter">{leftStats.profitFactor.toFixed(2)}</p>
            </div>
            <div className="bg-blue-900/10 border border-blue-500/20 rounded-xl p-4 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute -right-4 -top-4 w-16 h-16 bg-blue-500/20 blur-2xl rounded-full"></div>
              <p className="text-[10px] text-blue-300/50 font-bold tracking-widest uppercase">Trading Edge</p>
              <p className={`text-xl font-black ${leftStats.edge >= 0 ? 'text-blue-400' : 'text-red-400'}`}>
                {leftStats.edge >= 0 ? '+' : ''}${leftStats.edge.toFixed(2)}/trade
              </p>
            </div>
          </div>
        </div>

        {/* DASHBOARD SELECTED ACCOUNT */}
        <div className="bg-[#111113] border border-white/10 rounded-2xl p-6 relative shadow-[0_0_20px_rgba(139,92,246,0.05)]">
          
  <select value={dashRightFilter} onChange={e => setDashRightFilter(e.target.value)} className="absolute -top-3 right-4 bg-violet-600 text-white text-[10px] font-bold px-2 py-1 rounded outline-none cursor-pointer">
    <option value="ALL">GENERAL (ALL)</option>
    <optgroup label="Comptes">
      {accounts.map(acc => <option key={acc} value={"ACC_"+acc}>COMPTE: {acc}</option>)}
    </optgroup>
    <optgroup label="Méthodes">
      {playbooks.map(pb => <option key={pb} value={"PB_"+pb}>METHODE: {pb}</option>)}
    </optgroup>
  </select>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-[#09090b] border border-white/5 rounded-xl p-4 flex flex-col justify-between">
              <p className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase">Net PnL</p>
              <p className={`text-2xl font-black tracking-tighter ${rightStats.totalPnL >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                {rightStats.totalPnL >= 0 ? '+' : ''}${rightStats.totalPnL.toLocaleString()}
              </p>
            </div>
            <div className="bg-[#09090b] border border-white/5 rounded-xl p-4 flex flex-col justify-between">
              <p className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase">Win Rate</p>
              <div className="flex items-end gap-2">
                <p className="text-2xl font-black text-white tracking-tighter">{rightStats.winRate.toFixed(1)}%</p>
                <p className="text-[10px] text-zinc-500 mb-1">{rightStats.winCount}W - {rightStats.lossCount}L</p>
              </div>
            </div>
            <div className="bg-[#09090b] border border-white/5 rounded-xl p-4 flex flex-col justify-between">
              <p className="text-[10px] text-zinc-500 font-bold tracking-widest uppercase">Profit Factor</p>
              <p className="text-2xl font-black text-white tracking-tighter">{rightStats.profitFactor.toFixed(2)}</p>
            </div>
            <div className="bg-violet-900/10 border border-violet-500/20 rounded-xl p-4 flex flex-col justify-between relative overflow-hidden">
              <div className="absolute -right-4 -top-4 w-16 h-16 bg-violet-500/20 blur-2xl rounded-full"></div>
              <p className="text-[10px] text-violet-300/50 font-bold tracking-widest uppercase">Trading Edge</p>
              <p className={`text-xl font-black ${rightStats.edge >= 0 ? 'text-violet-400' : 'text-red-400'}`}>
                {rightStats.edge >= 0 ? '+' : ''}${rightStats.edge.toFixed(2)}/trade
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* Charts: Equity Curve & Radar */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div id="tour-xp-curve" className="xl:col-span-2 bg-[#111113] border border-white/5 rounded-2xl p-6">
          <div className="flex justify-between items-center mb-8">
            <h4 className="text-sm font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-zinc-400" /> Equity Curve
            </h4>
          </div>
          <div className="h-[300px] w-full">
            {stats.xpData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.xpData}>
                  <defs>
                    <linearGradient id="colorPnL" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#22c55e" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#22c55e" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" stroke="#3f3f46" fontSize={10} tickMargin={10} minTickGap={30} />
                  <YAxis stroke="#3f3f46" fontSize={10} tickFormatter={(val) => `${val}`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', borderRadius: '12px' }}
                    itemStyle={{ color: '#22c55e', fontWeight: 'bold' }}
                  />
                  <Area type="step" dataKey="pnl" stroke="#22c55e" strokeWidth={2} fillOpacity={1} fill="url(#colorPnL)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-zinc-600 text-sm">Pas assez de données.</div>
            )}
          </div>
        </div>

        <div id="tour-rpg-stats" className="bg-[#111113] border border-white/5 rounded-2xl p-6">
          <h4 className="text-sm font-bold text-white mb-6 flex items-center gap-2">
            <Activity className="w-4 h-4 text-zinc-400" /> Your Traders Stats
          </h4>
          <div className="h-[250px] w-full mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="65%" data={[
                { subject: "Psychologie", A: stats.mistakesData.some(m => m.name === "FOMO" || m.name === "Revenge Trading") ? 50 : 90 },
                { subject: "Risk Mgmt", A: stats.mistakesData.some(m => m.name === "Overleveraged") ? 40 : 100 },
                { subject: "Patience", A: stats.mistakesData.some(m => m.name === "Hesitation") ? 60 : 85 },
                { subject: "Exécution", A: 90 },
                { subject: "Analyse", A: rightStats.winRate },
              ]}>
                <PolarGrid stroke="#27272a" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: '#71717a', fontSize: 10 }} />
                <Radar name="Trader" dataKey="A" stroke="#8b5cf6" strokeWidth={2} fill="#8b5cf6" fillOpacity={0.2} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );


  const renderLogbook = () => (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-xl text-white">Trades</h3>
        <button 
          onClick={() => setIsAddModalOpen(true)}
          className="bg-white text-black px-4 py-2 rounded-xl text-sm font-bold hover:bg-zinc-200 transition-colors flex items-center gap-2 shadow-[0_0_15px_rgba(255,255,255,0.2)]"
        >
          <Plus className="w-4 h-4" /> Add Trade
        </button>
      </div>

      <div className="bg-[#111113] border border-white/5 rounded-2xl overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="border-b border-white/5 text-[10px] uppercase tracking-widest text-zinc-500 bg-white/[0.02]">
                <th className="py-4 pl-6 font-bold w-40">Date / Asset</th>
                <th className="py-4 font-bold w-32">Setup</th>
                <th className="py-4 font-bold w-48">MFE / MAE (Drawdown)</th>
                <th className="py-4 font-bold">Mistakes</th>
                <th className="py-4 font-bold text-right pr-6 w-32">Net PnL</th>
                <th className="py-4 font-bold w-12 text-center"></th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {filteredTrades.length === 0 && (
                <tr><td colSpan={6} className="text-center py-12 text-zinc-500">Aucun trade enregistré.</td></tr>
              )}
              {filteredTrades.map((t) => (
                <tr key={t.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                  <td className="py-4 pl-6">
                    <div className="font-bold text-white flex items-center gap-2 text-sm">
                      <span className={`w-2 h-2 rounded-full shadow-[0_0_8px] ${t.direction === 'LONG' ? 'bg-green-500 shadow-green-500/50' : 'bg-red-500 shadow-red-500/50'}`}></span>
                      {t.asset}
                    </div>
                    <div className="text-xs text-zinc-500 mt-1">{t.date}</div>
                  </td>
                  <td className="py-4">
                    <span className="text-[10px] px-2 py-1 bg-zinc-800 text-zinc-300 rounded-md font-bold uppercase tracking-wider">
                      {t.playbook}
                    </span>
                  </td>
                  <td className="py-4 pr-6">
                    {/* Tradezella style MFE/MAE */}
                    <div className="relative h-1.5 w-full bg-black rounded-full overflow-hidden flex items-center">
                      <div className="absolute left-0 h-full bg-red-500/50" style={{ width: `${Math.min(100, Math.abs(t.mae) / (Math.max(t.mfe, Math.abs(t.mae)) || 1) * 100)}%` }}></div>
                      <div className="absolute left-[50%] h-3 w-0.5 bg-zinc-400 z-10"></div>
                      <div className="absolute left-[50%] h-full bg-green-500/50" style={{ width: `${Math.min(50, (t.mfe / (Math.max(t.mfe, Math.abs(t.mae)) || 1)) * 50)}%` }}></div>
                    </div>
                    <div className="flex justify-between mt-1 text-[9px] font-mono font-bold">
                      <span className="text-red-500/70">MAE: {t.mae}$</span>
                      <span className="text-green-500/70">MFE: {t.mfe}$</span>
                    </div>
                  </td>
                  <td className="py-4">
                    <div className="flex flex-wrap gap-1.5">
                      {t.mistakes.length === 0 ? <span className="text-xs text-zinc-700">-</span> : t.mistakes.map(m => (
                        <span key={m} className="text-[9px] px-1.5 py-0.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded uppercase font-bold">
                          {m}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-4 text-right pr-6">
                    <span className={`font-mono text-base font-black tracking-tighter ${t.pnl > 0 ? 'text-green-500' : t.pnl < 0 ? 'text-red-500' : 'text-zinc-500'}`}>
                      {t.pnl > 0 ? '+' : ''}{t.pnl}$
                    </span>
                  </td>
                  <td className="py-4 text-center">
                    <button onClick={() => deleteTrade(t.id)} className="text-zinc-600 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderPlaybooks = () => {
    if (openPlaybookId !== null) {
      return (
        <div className="animate-in fade-in duration-300">
          <TradingChecklists
            initialPlaybookId={openPlaybookId}
            onBackToGrid={() => setOpenPlaybookId(null)}
          />
        </div>
      );
    }

    const legacyPlaybooks = Object.entries(stats.playbooks).filter(
      ([name]) => !playbookModels.some((pb) => pb.name === name)
    );

    return (
      <div className="space-y-6 animate-in fade-in duration-500">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <div>
            <h3 className="font-bold text-xl text-white">Playbooks & Méthodes</h3>
            <p className="text-xs text-zinc-400 mt-0.5">
              Vue d&apos;ensemble de tes méthodes et performances. Clique sur un playbook pour ouvrir sa checklist.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] text-xs font-bold">
                <Cloud className="w-3.5 h-3.5" />
                {syncStatus === "syncing" ? "Sync..." : "Firebase synchronisé"}
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-zinc-300 hover:text-white text-xs font-bold transition-colors"
              >
                <CloudOff className="w-3.5 h-3.5 text-amber-400" />
                Connecter Firebase
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                window.open(
                  `/checklists?playbook=${encodeURIComponent(playbookModels[0]?.id || "")}`,
                  "valhalla_checklist_sidebar",
                  "width=420,height=880"
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#14181F] border border-[#222834] text-xs font-bold text-slate-300 hover:text-white transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Sidebar 400px
            </button>
            <button
              type="button"
              onClick={handleNewPlaybook}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#10B981] text-[#0B0D10] text-xs font-extrabold hover:brightness-110 transition-all"
            >
              <Plus className="w-4 h-4" />
              Nouveau Playbook
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {playbookModels.map((pb) => {
            const p = stats.playbooks[pb.name];
            const st = computePlaybookStatus(pb);
            const volumePct =
              p && filteredTrades.length > 0
                ? (p.total / filteredTrades.length) * 100
                : 0;

            return (
              <div
                key={pb.id}
                onClick={() => setOpenPlaybookId(pb.id)}
                className="bg-[#111113] border border-white/5 p-6 rounded-2xl relative overflow-hidden group hover:border-[#10B981]/40 transition-all cursor-pointer flex flex-col justify-between gap-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center">
                        <BookOpen className="w-5 h-5 text-zinc-300" />
                      </div>
                      <div
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase tracking-wider border ${
                          st.isGo
                            ? "bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]"
                            : "bg-[#EF4444]/10 border-[#EF4444]/30 text-[#EF4444]"
                        }`}
                      >
                        {st.isGo ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <ShieldAlert className="w-3 h-3" />
                        )}
                        {st.isGo ? "GO" : "NO-GO"}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => duplicatePlaybookModel(pb.id)}
                        className="p-1.5 rounded-lg bg-[#0B0D10] border border-[#222834] text-slate-400 hover:text-white transition-colors"
                        title="Dupliquer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {playbookModels.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Supprimer le playbook "${pb.name}" ?`)) {
                              deletePlaybookModel(pb.id);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-[#0B0D10] border border-[#222834] text-slate-400 hover:text-[#EF4444] transition-colors"
                          title="Supprimer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h4 className="text-lg font-bold text-white group-hover:text-[#10B981] transition-colors">
                    {pb.name}
                  </h4>
                  {pb.description && (
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                      {pb.description}
                    </p>
                  )}

                  {/* Checklist session progress */}
                  <div className="mt-4">
                    <div className="flex justify-between text-[11px] font-semibold text-slate-400 mb-1.5">
                      <span>
                        Checklist : {st.checkedItems}/{st.totalItems} étapes
                      </span>
                      <span>
                        {st.checkedCritical}/{st.totalCritical} critiques
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-black rounded-full overflow-hidden border border-white/5">
                      <div
                        className="h-full bg-[#10B981] transition-all"
                        style={{ width: `${st.progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Journal Performance Metrics (Win Rate, Net PnL, Volume) */}
                <div className="pt-4 border-t border-white/5">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">
                        Win Rate
                      </p>
                      <p className="text-xl font-black text-white">
                        {p && p.total > 0 ? `${((p.wins / p.total) * 100).toFixed(0)}%` : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">
                        Net PnL
                      </p>
                      <p
                        className={`text-xl font-black ${
                          !p || p.pnl === 0
                            ? "text-zinc-400"
                            : p.pnl > 0
                              ? "text-[#10B981]"
                              : "text-[#EF4444]"
                        }`}
                      >
                        {p ? `${p.pnl > 0 ? "+" : ""}${p.pnl}$` : "0$"}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest mb-2">
                        Volume
                      </p>
                      <div className="h-1.5 w-full bg-black rounded-full overflow-hidden">
                        <div
                          className="h-full bg-violet-500/50 transition-all"
                          style={{ width: `${volumePct}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-zinc-500 mt-1 font-bold">
                        {p ? p.total : 0} trades enregistrés
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs font-extrabold text-[#10B981]">
                    <span>Ouvrir la checklist</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </div>
            );
          })}

          {legacyPlaybooks.map(([name, p]) => (
            <div
              key={name}
              onClick={() => {
                const created = createPlaybookModel(name);
                setOpenPlaybookId(created.id);
              }}
              className="bg-[#111113] border border-white/5 p-6 rounded-2xl relative overflow-hidden group hover:border-violet-500/30 transition-all cursor-pointer flex flex-col justify-between gap-4"
            >
              <div>
                <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center mb-4">
                  <BookOpen className="w-5 h-5 text-zinc-300" />
                </div>
                <h4 className="text-lg font-bold text-white mb-4">{name}</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">Win Rate</p>
                    <p className="text-xl font-black text-white">{((p.wins / p.total) * 100).toFixed(0)}%</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest">Net PnL</p>
                    <p className={`text-xl font-black ${p.pnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                      {p.pnl > 0 ? '+' : ''}{p.pnl}$
                    </p>
                  </div>
                  <div className="col-span-2 mt-2">
                    <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-widest mb-2">Volume</p>
                    <div className="h-1.5 w-full bg-black rounded-full overflow-hidden">
                      <div className="h-full bg-violet-500/50" style={{ width: `${(p.total / (filteredTrades.length || 1)) * 100}%` }} />
                    </div>
                    <p className="text-[10px] text-zinc-500 mt-1 font-bold">{p.total} trades enregistrés</p>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs font-bold text-violet-400 pt-2 border-t border-white/5">
                <span>Créer sa checklist</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderReports = () => (
    <div className="space-y-6 animate-in fade-in duration-500">
      <h3 className="font-bold text-xl text-white mb-2">Data-Driven Insights</h3>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mistakes Cost */}
        <div className="bg-[#111113] border border-white/5 rounded-2xl p-6">
          <h4 className="text-sm font-bold text-white mb-8 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-500" /> Combien te coûtent tes erreurs ?
          </h4>
          <div className="h-[300px] w-full">
            {stats.mistakesData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.mistakesData} layout="vertical" margin={{ left: 60, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" horizontal={false} />
                  <XAxis type="number" stroke="#3f3f46" fontSize={10} tickFormatter={(val) => `-$${val}`} />
                  <YAxis dataKey="name" type="category" stroke="#a1a1aa" fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: '#18181b' }} contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', borderRadius: '8px' }} />
                  <Bar dataKey="lost" fill="#ef4444" radius={[0, 4, 4, 0]} barSize={20}>
                    {stats.mistakesData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill="#ef4444" fillOpacity={0.8} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-zinc-500">
                <div className="w-12 h-12 bg-green-500/10 rounded-full flex items-center justify-center mb-4">
                  <TrendingUp className="w-6 h-6 text-green-500" />
                </div>
                <p className="text-sm font-bold text-white">Zéro erreur !</p>
                <p className="text-xs">Ton mental est d'acier.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="w-full relative">
      
      {/* HEADER TABS - Clean & Intuitive */}
      <div id="tour-tabs" className="flex border-b border-white/5 mb-8 overflow-x-auto hide-scrollbar gap-2">
        {[
          { id: 'DASHBOARD', icon: LayoutDashboard, label: 'Dashboard' },
          { id: 'LOGBOOK', icon: BookOpen, label: 'Logbook' },
          { id: 'PLAYBOOKS', icon: Target, label: 'Playbooks' },
          { id: 'REPORTS', icon: Activity, label: 'Reports' }
        ].map(tab => (
          <button
            key={tab.id}
            id={"tour-tab-" + tab.id}
            onClick={() => {
              setActiveTab(tab.id as any);
              if (tab.id === 'PLAYBOOKS') setOpenPlaybookId(null);
            }}
            className={`flex items-center gap-2 px-6 py-4 text-xs font-bold uppercase tracking-widest transition-all rounded-t-xl relative ${
              activeTab === tab.id ? 'text-white bg-[#111113] border-t border-l border-r border-white/5' : 'text-zinc-500 hover:text-zinc-300 hover:bg-white/[0.02]'
            }`}
          >
            <tab.icon className={`w-4 h-4 ${activeTab === tab.id ? 'text-violet-400' : ''}`} />
            {tab.label}
          </button>
        ))}
      </div>

      {/* ACCOUNT SWITCHER - Flottant pour un "low cognitive load" */}
      
      {activeTab !== 'PLAYBOOKS' && activeTab !== 'REPORTS' && (
        <div className="flex items-center gap-3 mb-8">
          <div id="tour-account-switcher" className="flex items-center gap-2 bg-[#111113] border border-white/5 p-1.5 rounded-xl w-fit">
            {['ALL', ...accounts].map(acc => (
              <button 
                key={acc}
                onClick={() => setActiveAccount(acc)} 
                className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-all ${activeAccount === acc ? 'bg-zinc-800 text-white shadow-lg' : 'text-zinc-500 hover:text-white'}`}
              >
                {acc === 'ALL' ? 'All Accounts' : acc.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
          <button 
            onClick={() => setIsAccMgrOpen(true)} 
            className="p-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-zinc-400 hover:text-white transition-colors flex items-center justify-center" 
            title="Gérer les comptes"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>
      )}


      {/* RENDER ACTIVE TAB */}
      <div className="min-h-[500px]">
        {activeTab === 'DASHBOARD' && renderDashboard()}
        {activeTab === 'LOGBOOK' && renderLogbook()}
        {activeTab === 'PLAYBOOKS' && renderPlaybooks()}
        {activeTab === 'REPORTS' && renderReports()}
      </div>

      
      {/* MODAL GESTION COMPTES */}
      {isAccMgrOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#09090b] border border-white/10 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl flex flex-col">
            <div className="px-6 py-4 border-b border-white/5 flex justify-between items-center bg-[#111113]">
              <h3 className="font-bold text-white flex items-center gap-2"><Edit2 className="w-5 h-5 text-blue-400"/> {tRoot.tjManageAcc || 'Gestion des Comptes'}</h3>
              <button onClick={() => setIsAccMgrOpen(false)} className="text-zinc-500 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4 bg-[#0a0a0c]">
              {accounts.length === 0 && <p className="text-zinc-500 text-center text-sm">{tRoot.tjNoAcc || 'Aucun compte'}</p>}
              {accounts.map(acc => (
                <div key={acc} className="flex items-center justify-between bg-white/5 border border-white/10 rounded-xl p-3">
                  <span className="text-white font-bold">{acc}</span>
                  <div className="flex gap-2">
                    <button onClick={() => {
                      const newName = window.prompt(tRoot.tjRenAccPrompt || 'Renommer le compte :', acc);
                      if (newName && newName.trim() !== '' && newName !== acc) {
                        renameAccount(acc, newName.trim());
                        if (activeAccount === acc) setActiveAccount(newName.trim());
                      }
                    }} className="p-1.5 text-blue-400 hover:bg-blue-500/20 rounded-md transition-colors" title={tRoot.tjRenameBtn || 'Renommer'}>
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => {
                      if (window.confirm(tRoot.tjDelAccPrompt || 'Supprimer ce compte et tous ses trades ?')) {
                        removeAccount(acc);
                        setTrades(trades.filter(t => t.account !== acc));
                        if (activeAccount === acc) setActiveAccount('ALL');
                      }
                    }} className="p-1.5 text-red-400 hover:bg-red-500/20 rounded-md transition-colors" title={tRoot.tjDeleteBtn || 'Supprimer'}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              
              <button 
                onClick={handleNewAccount}
                className="mt-4 flex items-center justify-center gap-2 w-full py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white font-bold transition-colors"
              >
                <Plus className="w-4 h-4" />
                {tRoot.tjAddAccBtn || 'Ajouter un compte'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL AJOUT TRADE - Operational & Low Cognitive Load */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#09090b] border border-white/10 w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="px-6 py-4 border-b border-white/5 flex justify-between items-center bg-[#111113]">
              <h3 className="font-bold text-white flex items-center gap-2"><Plus className="w-5 h-5 text-violet-400"/> Log a Trade</h3>
              <button onClick={() => setIsAddModalOpen(false)} className="text-zinc-500 hover:text-white transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <form onSubmit={handleAddTrade} className="p-6 overflow-y-auto space-y-8 flex-1">
              
              {/* SECTION 1: Base */}
              <div>
                <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">The Basics</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="col-span-2">
                    <label className="text-[10px] uppercase text-zinc-500 font-bold block mb-1.5">Asset / Ticker</label>
                    <input required type="text" placeholder="ex: NQ100" value={formData.asset} onChange={e => setFormData({...formData, asset: e.target.value.toUpperCase()})} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white font-bold focus:border-violet-500 outline-none" />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase text-zinc-500 font-bold block mb-1.5">Direction</label>
                    <select value={formData.direction} onChange={e => setFormData({...formData, direction: e.target.value as any})} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2.5 text-sm font-bold text-white outline-none">
                      <option value="LONG">LONG</option>
                      <option value="SHORT">SHORT</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] uppercase text-zinc-500 font-bold block mb-1.5">Date</label>
                    <input required type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white outline-none" />
                  </div>
                </div>
              </div>

              {/* SECTION 2: Execution & Strategy */}
              <div>
                <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">Execution & Setup</h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-[10px] uppercase text-zinc-500 font-bold block mb-1.5">Playbook / Setup</label>
                    <select value={formData.playbook} onChange={e => setFormData({...formData, playbook: e.target.value})} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2.5 text-sm font-bold text-white outline-none">
                      {playbooks.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] uppercase text-zinc-500 font-bold block mb-1.5 flex items-center gap-1"><span className="text-green-500">●</span> MFE (Max Profit $)</label>
                    <input type="number" placeholder="ex: 500" value={formData.mfe || ''} onChange={e => setFormData({...formData, mfe: Number(e.target.value)})} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white font-mono outline-none focus:border-green-500" />
                  </div>
                  <div>
                    <label className="text-[10px] uppercase text-zinc-500 font-bold block mb-1.5 flex items-center gap-1"><span className="text-red-500">●</span> MAE (Max Drawdown $)</label>
                    <input type="number" placeholder="ex: 150" value={formData.mae ? Math.abs(formData.mae) : ''} onChange={e => setFormData({...formData, mae: -Math.abs(Number(e.target.value))})} className="w-full bg-black border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white font-mono outline-none focus:border-red-500" />
                  </div>
                </div>
              </div>

              {/* SECTION 3: Mistakes (Low Cognitive Load multi-select) */}
              <div>
                <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">Mistakes Made</h4>
                <div className="flex flex-wrap gap-2">
                  {AVAILABLE_MISTAKES.map(m => {
                    const isSelected = formData.mistakes?.includes(m);
                    return (
                      <button 
                        key={m} 
                        type="button"
                        onClick={() => toggleMistake(m)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${isSelected ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-black text-zinc-500 border-white/5 hover:border-white/20'}`}
                      >
                        {m}
                      </button>
                    )
                  })}
                </div>
              </div>

            </form>
            
            {/* BOTTOM BAR: NET PnL & SAVE */}
            <div className="p-6 border-t border-white/5 bg-[#111113] flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="w-full md:w-1/2">
                <label className="text-[10px] uppercase text-zinc-500 font-bold block mb-1.5">Net PnL ($)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">$</span>
                  <input required type="number" value={formData.pnl || ''} onChange={e => setFormData({...formData, pnl: Number(e.target.value)})} className={`w-full bg-black border-2 rounded-xl pl-8 pr-4 py-3 text-xl font-black outline-none transition-colors ${Number(formData.pnl) > 0 ? 'border-green-500/50 text-green-500' : Number(formData.pnl) < 0 ? 'border-red-500/50 text-red-500' : 'border-white/10 text-white'}`} />
                </div>
              </div>
              <button onClick={handleAddTrade} className="w-full md:w-auto bg-white text-black px-8 py-4 rounded-xl font-black tracking-tight hover:scale-105 transition-transform flex items-center justify-center gap-2">
                SAVE TRADE <ArrowRight className="w-5 h-5" />
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
