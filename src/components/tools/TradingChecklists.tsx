"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckCircle2,
  Cloud,
  CloudOff,
  Copy,
  Download,
  ExternalLink,
  GripVertical,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useAppStore } from "@/store/useAppStore";
import { useAuthStore } from "@/store/useAuthStore";
import { ChecklistBlock, ChecklistItem, PlaybookChecklist } from "@/types/playbook";
import { generateId } from "@/data/defaultPlaybooks";

interface TradingChecklistsProps {
  initialPlaybookId?: string;
  onBackToGrid?: () => void;
  standalone?: boolean;
}

export function computePlaybookStatus(pb: PlaybookChecklist) {
  let totalItems = 0;
  let checkedItems = 0;
  let totalCritical = 0;
  let checkedCritical = 0;

  for (const blk of pb.blocks) {
    for (const item of blk.items) {
      totalItems += 1;
      if (item.checked) checkedItems += 1;
      if (item.isCritical) {
        totalCritical += 1;
        if (item.checked) checkedCritical += 1;
      }
    }
  }

  const remainingCritical = totalCritical - checkedCritical;
  const isGo =
    totalCritical > 0
      ? remainingCritical === 0
      : totalItems > 0 && checkedItems === totalItems;
  const progressPct = totalItems > 0 ? Math.round((checkedItems / totalItems) * 100) : 0;

  return {
    totalItems,
    checkedItems,
    totalCritical,
    checkedCritical,
    remainingCritical,
    isGo,
    progressPct,
  };
}

export function TradingChecklists({
  initialPlaybookId,
  onBackToGrid,
  standalone = false,
}: TradingChecklistsProps) {
  const {
    playbookModels,
    activePlaybookId,
    setActivePlaybookId,
    createPlaybookModel,
    duplicatePlaybookModel,
    deletePlaybookModel,
    updatePlaybookModel,
    toggleChecklistItem,
    resetTradeChecks,
    resetSessionChecks,
    importPlaybooksJson,
    syncStatus,
    syncError,
  } = useAppStore();

  const { user, setAuthModalOpen } = useAuthStore();

  const [isEditing, setIsEditing] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    blockId: string;
    itemIndex: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Sync optional initialPlaybookId prop
  useEffect(() => {
    if (
      initialPlaybookId &&
      playbookModels.some((p) => p.id === initialPlaybookId) &&
      activePlaybookId !== initialPlaybookId
    ) {
      setActivePlaybookId(initialPlaybookId);
    }
  }, [initialPlaybookId, playbookModels, activePlaybookId, setActivePlaybookId]);

  const activePlaybook = useMemo(() => {
    return (
      playbookModels.find((p) => p.id === activePlaybookId) ||
      playbookModels[0] ||
      null
    );
  }, [playbookModels, activePlaybookId]);

  const status = useMemo(() => {
    if (!activePlaybook) {
      return {
        totalItems: 0,
        checkedItems: 0,
        totalCritical: 0,
        checkedCritical: 0,
        remainingCritical: 0,
        isGo: false,
        progressPct: 0,
      };
    }
    return computePlaybookStatus(activePlaybook);
  }, [activePlaybook]);

  const handleCreatePlaybook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    createPlaybookModel(newName.trim(), newDesc.trim() || undefined);
    setNewName("");
    setNewDesc("");
    setIsNewModalOpen(false);
    setIsEditing(true);
  };

  const handleDeleteCurrent = () => {
    if (!activePlaybook) return;
    if (playbookModels.length <= 1) {
      alert("Vous devez conserver au moins un playbook.");
      return;
    }
    if (window.confirm(`Supprimer le playbook "${activePlaybook.name}" ?`)) {
      deletePlaybookModel(activePlaybook.id);
      setIsEditing(false);
    }
  };

  const handleOpenSidebarWindow = () => {
    if (!activePlaybook) return;
    const url = `/checklists?playbook=${encodeURIComponent(activePlaybook.id)}`;
    window.open(url, "valhalla_checklist_sidebar", "width=420,height=880");
  };

  // --- EDIT HELPERS ---
  const patchPlaybook = (updater: (pb: PlaybookChecklist) => PlaybookChecklist) => {
    if (!activePlaybook) return;
    updatePlaybookModel(updater(activePlaybook));
  };

  const handleAddBlock = () => {
    patchPlaybook((pb) => ({
      ...pb,
      blocks: [
        ...pb.blocks,
        {
          id: generateId("blk"),
          title: `Bloc ${pb.blocks.length + 1} : Nouvelle section`,
          isPersistent: false,
          items: [
            {
              id: generateId("itm"),
              text: "Nouvelle étape à vérifier",
              isCritical: false,
              checked: false,
            },
          ],
        },
      ],
    }));
  };

  const handleMoveBlock = (blockIndex: number, dir: -1 | 1) => {
    patchPlaybook((pb) => {
      const targetIndex = blockIndex + dir;
      if (targetIndex < 0 || targetIndex >= pb.blocks.length) return pb;
      const next = [...pb.blocks];
      const [moved] = next.splice(blockIndex, 1);
      next.splice(targetIndex, 0, moved);
      return { ...pb, blocks: next };
    });
  };

  const handleDeleteBlock = (blockId: string) => {
    patchPlaybook((pb) => ({
      ...pb,
      blocks: pb.blocks.filter((b) => b.id !== blockId),
    }));
  };

  const handleUpdateBlock = (
    blockId: string,
    patch: Partial<Pick<ChecklistBlock, "title" | "subtitle" | "isPersistent">>
  ) => {
    patchPlaybook((pb) => ({
      ...pb,
      blocks: pb.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    }));
  };

  const handleAddItem = (blockId: string) => {
    patchPlaybook((pb) => ({
      ...pb,
      blocks: pb.blocks.map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              items: [
                ...b.items,
                {
                  id: generateId("itm"),
                  text: "Nouvelle étape",
                  isCritical: false,
                  checked: false,
                },
              ],
            }
      ),
    }));
  };

  const handleUpdateItem = (
    blockId: string,
    itemId: string,
    patch: Partial<ChecklistItem>
  ) => {
    patchPlaybook((pb) => ({
      ...pb,
      blocks: pb.blocks.map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              items: b.items.map((it) =>
                it.id === itemId ? { ...it, ...patch } : it
              ),
            }
      ),
    }));
  };

  const handleDeleteItem = (blockId: string, itemId: string) => {
    patchPlaybook((pb) => ({
      ...pb,
      blocks: pb.blocks.map((b) =>
        b.id !== blockId
          ? b
          : { ...b, items: b.items.filter((it) => it.id !== itemId) }
      ),
    }));
  };

  const handleMoveItem = (blockId: string, fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    patchPlaybook((pb) => ({
      ...pb,
      blocks: pb.blocks.map((b) => {
        if (b.id !== blockId) return b;
        if (toIdx < 0 || toIdx >= b.items.length) return b;
        const nextItems = [...b.items];
        const [moved] = nextItems.splice(fromIdx, 1);
        nextItems.splice(toIdx, 0, moved);
        return { ...b, items: nextItems };
      }),
    }));
  };

  // --- JSON EXPORT / IMPORT ---
  const handleExportJson = () => {
    const payload = JSON.stringify(playbookModels, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const today = new Date().toISOString().split("T")[0];
    a.href = url;
    a.download = `valhalla-playbooks-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list: PlaybookChecklist[] = Array.isArray(parsed) ? parsed : [parsed];
      const valid = list.filter(
        (item) => item && typeof item.name === "string" && Array.isArray(item.blocks)
      );
      if (valid.length === 0) {
        setImportMsg("Fichier JSON invalide : aucun playbook reconnu.");
        return;
      }
      importPlaybooksJson(valid, "merge");
      setImportMsg(`${valid.length} playbook(s) importé(s) avec succès.`);
      setTimeout(() => setImportMsg(null), 4000);
    } catch {
      setImportMsg("Erreur de lecture du fichier JSON.");
    } finally {
      e.target.value = "";
    }
  };

  if (!activePlaybook) {
    return (
      <div className="bg-[#0B0D10] border border-[#222834] rounded-2xl p-6 text-center text-slate-400">
        Aucun playbook disponible.
      </div>
    );
  }

  return (
    <div className="bg-[#0B0D10] border border-[#222834] rounded-2xl p-3 sm:p-5 text-[#F8FAFC] flex flex-col gap-4 shadow-2xl">
      {/* TOP NAVIGATION & CLOUD STATUS */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {onBackToGrid && (
            <button
              type="button"
              onClick={onBackToGrid}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#14181F] border border-[#222834] text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Playbooks
            </button>
          )}
          {standalone && (
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#14181F] border border-[#222834] text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Terminal
            </Link>
          )}
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
            Trading Checklists
          </span>
        </div>

        <div className="flex items-center gap-2">
          {user ? (
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                syncStatus === "error"
                  ? "bg-[#EF4444]/10 border-[#EF4444]/30 text-[#EF4444]"
                  : syncStatus === "syncing"
                    ? "bg-slate-800/70 border-[#222834] text-slate-300"
                    : "bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]"
              }`}
              title={syncError || "Synchronisé avec Cloud Firestore"}
            >
              {syncStatus === "syncing" ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Cloud className="w-3 h-3" />
              )}
              <span>
                {syncStatus === "error"
                  ? "Erreur sync"
                  : syncStatus === "syncing"
                    ? "Sync..."
                    : "Firebase OK"}
              </span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#14181F] border border-[#222834] text-slate-300 hover:text-white hover:border-[#10B981]/50 transition-colors"
              title="Se connecter pour synchroniser vos playbooks dans Firebase"
            >
              <CloudOff className="w-3 h-3 text-amber-400" />
              <span>Local · Connecter Firebase</span>
            </button>
          )}

          {!standalone && (
            <button
              type="button"
              onClick={handleOpenSidebarWindow}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#14181F] border border-[#222834] text-[11px] font-semibold text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
              title="Ouvrir en fenêtre étroite (400px) à côté de votre plateforme"
            >
              <ExternalLink className="w-3 h-3" />
              <span className="hidden sm:inline">Sidebar 400px</span>
            </button>
          )}
        </div>
      </div>

      {/* METHOD SELECTOR + ACTIONS */}
      <div className="bg-[#14181F] border border-[#222834] rounded-xl p-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Sélectionner une méthode"
            value={activePlaybook.id}
            onChange={(e) => {
              setActivePlaybookId(e.target.value);
              setIsEditing(false);
            }}
            className="flex-1 min-w-[180px] bg-[#0B0D10] border border-[#222834] rounded-lg px-3 py-2 text-sm font-bold text-white outline-none focus:border-[#10B981]"
          >
            {playbookModels.map((pb) => {
              const st = computePlaybookStatus(pb);
              return (
                <option key={pb.id} value={pb.id}>
                  {st.isGo ? "● GO" : "○ NO-GO"} — {pb.name}
                </option>
              );
            })}
          </select>

          <button
            type="button"
            onClick={() => setIsNewModalOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#10B981] text-[#0B0D10] text-xs font-extrabold hover:brightness-110 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Nouvelle méthode
          </button>
        </div>

        {/* Quick Pills when multiple playbooks exist */}
        {playbookModels.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {playbookModels.map((pb) => {
              const st = computePlaybookStatus(pb);
              const isActive = pb.id === activePlaybook.id;
              return (
                <button
                  key={pb.id}
                  type="button"
                  onClick={() => {
                    setActivePlaybookId(pb.id);
                    setIsEditing(false);
                  }}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                    isActive
                      ? "bg-[#0B0D10] border-white/30 text-white"
                      : "bg-transparent border-[#222834] text-slate-400 hover:text-white"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      st.isGo ? "bg-[#10B981]" : "bg-[#EF4444]"
                    }`}
                  />
                  {pb.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Inline Creation Form */}
        {isNewModalOpen && (
          <form
            onSubmit={handleCreatePlaybook}
            className="bg-[#0B0D10] border border-[#222834] rounded-lg p-3 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Créer une méthode / playbook
              </span>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="text-slate-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex: Opening Range Breakout NY"
              className="w-full bg-[#14181F] border border-[#222834] rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-[#10B981]"
            />
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Description courte (optionnel)"
              className="w-full bg-[#14181F] border border-[#222834] rounded-lg px-3 py-2 text-xs text-slate-300 outline-none focus:border-[#10B981]"
            />
            <div className="flex justify-end gap-2 mt-1">
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-[#10B981] text-[#0B0D10] text-xs font-extrabold"
              >
                Créer & Éditer
              </button>
            </div>
          </form>
        )}

        {/* Toolbar: Edit, Duplicate, Delete, Reset Trade, Reset Session */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#222834]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsEditing((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                isEditing
                  ? "bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]"
                  : "bg-[#0B0D10] border-[#222834] text-slate-300 hover:text-white"
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              {isEditing ? "Terminer" : "Éditer"}
            </button>
            <button
              type="button"
              onClick={() => duplicatePlaybookModel(activePlaybook.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0B0D10] border border-[#222834] text-slate-300 hover:text-white transition-colors"
              title="Dupliquer cette méthode"
            >
              <Copy className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Dupliquer</span>
            </button>
            <button
              type="button"
              onClick={handleDeleteCurrent}
              disabled={playbookModels.length <= 1}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#0B0D10] border border-[#222834] text-slate-400 hover:text-[#EF4444] disabled:opacity-40 transition-colors"
              title="Supprimer cette méthode"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => resetTradeChecks(activePlaybook.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#0B0D10] border border-[#222834] text-slate-200 hover:border-slate-500 transition-colors"
              title="Décoche uniquement les blocs d'exécution et garde la Pré-Session cochée"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#10B981]" />
              Reset Trade
            </button>
            <button
              type="button"
              onClick={() => resetSessionChecks(activePlaybook.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#0B0D10] border border-[#222834] text-slate-400 hover:text-[#EF4444] hover:border-[#EF4444]/40 transition-colors"
              title="Décoche toute la checklist pour une nouvelle session"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Session
            </button>
          </div>
        </div>
      </div>

      {/* PROGRESS HEADER */}
      <div className="bg-[#14181F] border border-[#222834] rounded-xl p-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
              {activePlaybook.name}
            </h3>
            {activePlaybook.description && !isEditing && (
              <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                {activePlaybook.description}
              </p>
            )}
          </div>
          <div className="shrink-0 text-right">
            <span className="text-xs font-bold text-white tabular-nums">
              {status.checkedItems}/{status.totalItems}
            </span>
            <p className="text-[11px] font-semibold text-slate-400 tabular-nums">
              Critiques {status.checkedCritical}/{status.totalCritical}
            </p>
          </div>
        </div>
        <div className="h-2 w-full bg-[#0B0D10] rounded-full overflow-hidden border border-[#222834]">
          <div
            className="h-full bg-[#10B981] transition-all duration-300"
            style={{ width: `${status.progressPct}%` }}
          />
        </div>
      </div>

      {/* EDIT MODE: PLAYBOOK METADATA */}
      {isEditing && (
        <div className="bg-[#14181F] border border-[#10B981]/30 rounded-xl p-3 flex flex-col gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#10B981]">
            Édition du Playbook
          </span>
          <input
            type="text"
            value={activePlaybook.name}
            onChange={(e) =>
              patchPlaybook((pb) => ({ ...pb, name: e.target.value }))
            }
            placeholder="Nom de la méthode"
            className="w-full bg-[#0B0D10] border border-[#222834] rounded-lg px-3 py-2 text-sm font-bold text-white outline-none focus:border-[#10B981]"
          />
          <input
            type="text"
            value={activePlaybook.description || ""}
            onChange={(e) =>
              patchPlaybook((pb) => ({
                ...pb,
                description: e.target.value,
              }))
            }
            placeholder="Description (optionnel)"
            className="w-full bg-[#0B0D10] border border-[#222834] rounded-lg px-3 py-2 text-xs text-slate-300 outline-none focus:border-[#10B981]"
          />
        </div>
      )}

      {/* BLOCKS LIST */}
      <div className="flex flex-col gap-3">
        {activePlaybook.blocks.map((block, blockIndex) => {
          const doneInBlock = block.items.filter((it) => it.checked).length;
          const allDoneInBlock =
            block.items.length > 0 && doneInBlock === block.items.length;

          return (
            <section
              key={block.id}
              className="bg-[#14181F] border border-[#222834] rounded-xl overflow-hidden"
            >
              {/* BLOCK HEADER */}
              <div className="px-3.5 py-3 border-b border-[#222834] flex flex-col gap-2">
                {isEditing ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={block.title}
                        onChange={(e) =>
                          handleUpdateBlock(block.id, { title: e.target.value })
                        }
                        className="flex-1 bg-[#0B0D10] border border-[#222834] rounded-lg px-2.5 py-1.5 text-sm font-bold text-white outline-none focus:border-[#10B981]"
                      />
                      <button
                        type="button"
                        onClick={() => handleMoveBlock(blockIndex, -1)}
                        disabled={blockIndex === 0}
                        className="p-1.5 rounded bg-[#0B0D10] border border-[#222834] text-slate-300 disabled:opacity-30"
                        title="Monter le bloc"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveBlock(blockIndex, 1)}
                        disabled={blockIndex === activePlaybook.blocks.length - 1}
                        className="p-1.5 rounded bg-[#0B0D10] border border-[#222834] text-slate-300 disabled:opacity-30"
                        title="Descendre le bloc"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBlock(block.id)}
                        className="p-1.5 rounded bg-[#0B0D10] border border-[#222834] text-slate-400 hover:text-[#EF4444]"
                        title="Supprimer le bloc"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={block.subtitle || ""}
                        onChange={(e) =>
                          handleUpdateBlock(block.id, { subtitle: e.target.value })
                        }
                        placeholder="Sous-titre / horaire (optionnel)"
                        className="flex-1 min-w-[160px] bg-[#0B0D10] border border-[#222834] rounded-lg px-2.5 py-1 text-xs text-slate-300 outline-none focus:border-[#10B981]"
                      />
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={block.isPersistent}
                          onChange={(e) =>
                            handleUpdateBlock(block.id, {
                              isPersistent: e.target.checked,
                            })
                          }
                          className="accent-[#10B981]"
                        />
                        Pré-Session (persistant au Reset Trade)
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white">
                          {block.title}
                        </h4>
                        {block.isPersistent && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-[#222834] text-[10px] font-bold uppercase tracking-wider text-slate-300">
                            Pré-Session
                          </span>
                        )}
                      </div>
                      {block.subtitle && (
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {block.subtitle}
                        </p>
                      )}
                    </div>
                    <span
                      className={`shrink-0 text-xs font-bold tabular-nums px-2 py-0.5 rounded-md ${
                        allDoneInBlock
                          ? "bg-[#10B981]/15 text-[#10B981]"
                          : "bg-[#0B0D10] text-slate-400"
                      }`}
                    >
                      {doneInBlock}/{block.items.length}
                    </span>
                  </div>
                )}
              </div>

              {/* BLOCK ITEMS */}
              <div className="divide-y divide-[#222834]">
                {block.items.map((item, itemIndex) => {
                  if (isEditing) {
                    return (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={() =>
                          setDragState({ blockId: block.id, itemIndex })
                        }
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (dragState && dragState.blockId === block.id) {
                            handleMoveItem(
                              block.id,
                              dragState.itemIndex,
                              itemIndex
                            );
                          }
                          setDragState(null);
                        }}
                        className="p-3 flex flex-col gap-2 bg-[#14181F] hover:bg-white/[0.02]"
                      >
                        <div className="flex items-center gap-2">
                          <GripVertical className="w-4 h-4 text-slate-500 shrink-0 cursor-grab" />
                          <input
                            type="text"
                            value={item.text}
                            onChange={(e) =>
                              handleUpdateItem(block.id, item.id, {
                                text: e.target.value,
                              })
                            }
                            className="flex-1 bg-[#0B0D10] border border-[#222834] rounded-lg px-2.5 py-1.5 text-sm text-white outline-none focus:border-[#10B981]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleMoveItem(block.id, itemIndex, itemIndex - 1)
                            }
                            disabled={itemIndex === 0}
                            className="p-1 rounded bg-[#0B0D10] border border-[#222834] text-slate-300 disabled:opacity-30"
                            title="Monter"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleMoveItem(block.id, itemIndex, itemIndex + 1)
                            }
                            disabled={itemIndex === block.items.length - 1}
                            className="p-1 rounded bg-[#0B0D10] border border-[#222834] text-slate-300 disabled:opacity-30"
                            title="Descendre"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(block.id, item.id)}
                            className="p-1 rounded bg-[#0B0D10] border border-[#222834] text-slate-400 hover:text-[#EF4444]"
                            title="Supprimer l'étape"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pl-6">
                          <input
                            type="text"
                            value={item.note || ""}
                            onChange={(e) =>
                              handleUpdateItem(block.id, item.id, {
                                note: e.target.value,
                              })
                            }
                            placeholder="Note / détail (optionnel)"
                            className="flex-1 min-w-[160px] bg-[#0B0D10] border border-[#222834] rounded-lg px-2.5 py-1 text-xs text-slate-300 outline-none focus:border-[#10B981]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateItem(block.id, item.id, {
                                isCritical: !item.isCritical,
                              })
                            }
                            className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                              item.isCritical
                                ? "bg-[#EF4444]/15 border-[#EF4444]/50 text-[#EF4444]"
                                : "bg-[#0B0D10] border-[#222834] text-slate-400 hover:text-white"
                            }`}
                          >
                            {item.isCritical ? "Critique ✓" : "Marquer Critique"}
                          </button>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        toggleChecklistItem(activePlaybook.id, block.id, item.id)
                      }
                      className={`w-full text-left px-3.5 py-3 min-h-[48px] flex items-start gap-3 transition-colors cursor-pointer ${
                        item.checked
                          ? "bg-[#10B981]/[0.06]"
                          : item.isCritical
                            ? "border-l-2 border-l-[#EF4444]/70 hover:bg-white/[0.03]"
                            : "hover:bg-white/[0.03]"
                      }`}
                    >
                      <span
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all ${
                          item.checked
                            ? "bg-[#10B981] border-[#10B981] text-[#0B0D10]"
                            : item.isCritical
                              ? "bg-[#0B0D10] border-[#EF4444]/60"
                              : "bg-[#0B0D10] border-slate-600"
                        }`}
                      >
                        {item.checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm leading-snug transition-colors ${
                              item.checked
                                ? "line-through text-slate-500"
                                : "text-[#F8FAFC] font-medium"
                            }`}
                          >
                            {item.text}
                          </span>
                          {item.isCritical && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider border ${
                                item.checked
                                  ? "bg-[#10B981]/10 border-[#10B981]/30 text-[#10B981]"
                                  : "bg-[#EF4444]/15 border-[#EF4444]/40 text-[#EF4444]"
                              }`}
                            >
                              Critique
                            </span>
                          )}
                        </div>
                        {item.note && (
                          <p
                            className={`text-xs mt-1 leading-relaxed ${
                              item.checked ? "text-slate-600" : "text-slate-400"
                            }`}
                          >
                            {item.note}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {isEditing && (
                <div className="p-2.5 bg-[#0B0D10]/50 border-t border-[#222834]">
                  <button
                    type="button"
                    onClick={() => handleAddItem(block.id)}
                    className="w-full py-1.5 rounded-lg border border-dashed border-[#222834] text-xs font-semibold text-slate-400 hover:text-white hover:border-slate-500 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter une étape
                  </button>
                </div>
              )}
            </section>
          );
        })}

        {isEditing && (
          <button
            type="button"
            onClick={handleAddBlock}
            className="w-full py-3 rounded-xl border border-dashed border-[#222834] bg-[#14181F] text-xs font-bold uppercase tracking-wider text-slate-300 hover:text-white hover:border-[#10B981]/50 flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4 text-[#10B981]" />
            Ajouter un Bloc
          </button>
        )}
      </div>

      {/* DISCREET JSON IMPORT / EXPORT */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#14181F] border border-[#222834] hover:text-white transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Exporter JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#14181F] border border-[#222834] hover:text-white transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Importer JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportJson}
            className="hidden"
          />
        </div>
        {importMsg && (
          <span className="text-[11px] font-semibold text-[#10B981]">
            {importMsg}
          </span>
        )}
      </div>

      {/* STICKY GO / NO-GO BANNER */}
      <div className="sticky bottom-2 z-20">
        <div
          className={`rounded-xl px-4 py-3 border backdrop-blur-md flex items-center justify-between gap-3 shadow-2xl transition-all duration-200 ${
            status.isGo
              ? "bg-[#10B981] border-[#10B981] text-[#0B0D10]"
              : "bg-[#14181F]/95 border-[#EF4444]/60 text-[#F8FAFC]"
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {status.isGo ? (
              <ShieldCheck className="w-5 h-5 shrink-0" />
            ) : (
              <ShieldAlert className="w-5 h-5 shrink-0 text-[#EF4444]" />
            )}
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-black uppercase tracking-wider truncate">
                {status.isGo
                  ? "GO — EXÉCUTION AUTORISÉE"
                  : `NO-GO — ${
                      status.totalCritical > 0
                        ? `${status.remainingCritical} CRITIQUE(S) RESTANT(S)`
                        : `${status.totalItems - status.checkedItems} ÉTAPE(S) RESTANTE(S)`
                    }`}
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 text-xs font-extrabold px-2 py-0.5 rounded-md tabular-nums ${
              status.isGo
                ? "bg-[#0B0D10]/15 text-[#0B0D10]"
                : "bg-[#EF4444]/15 text-[#EF4444]"
            }`}
          >
            {status.isGo ? (
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                PRÊT
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                ATTENDRE
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
