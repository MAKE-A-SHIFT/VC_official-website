import { create } from "zustand";
import { PlaybookChecklist } from "@/types/playbook";
import {
  cloneDefaultPlaybooks,
  createStarterPlaybook,
  generateId,
} from "@/data/defaultPlaybooks";
import {
  deletePlaybookFromCloud,
  deleteTradeFromCloud,
  savePlaybooksBatchToCloud,
  savePlaybookToCloud,
  saveSettingsToCloud,
  saveTradesBatchToCloud,
  saveTradeToCloud,
  subscribeUserPlaybooks,
  subscribeUserSettings,
  subscribeUserTrades,
} from "@/lib/firestoreSync";

export type Language = "en" | "fr" | "it" | "es" | "de" | "ru" | "ja";
export type SyncStatus = "local" | "syncing" | "synced" | "error";

export interface Trade {
  id: string;
  date: string;
  asset: string;
  direction: "LONG" | "SHORT";
  pnl: number;
  playbook: string;
  mistakes: string[];
  mfe: number;
  mae: number;
  account: string;
}

const STORAGE_KEYS = {
  PLAYBOOKS: "valhalla_playbooks_v1",
  ACTIVE_PLAYBOOK: "valhalla_active_playbook",
  TRADES: "valhalla_trades",
  ACCOUNTS: "valhalla_accounts",
};

const DEFAULT_ACCOUNTS = ["FUNDED_1", "CHALLENGE", "PERSONAL"];

const DEMO_TRADES: Trade[] = [
  {
    id: "1",
    date: "2026-10-01",
    asset: "NQ100",
    direction: "LONG",
    pnl: 1200,
    playbook: "PBD-AMT (Zones HTF)",
    mistakes: [],
    mfe: 1500,
    mae: -200,
    account: "FUNDED_1",
  },
  {
    id: "2",
    date: "2026-10-02",
    asset: "EURUSD",
    direction: "SHORT",
    pnl: -800,
    playbook: "PBD-AMT (Zones HTF)",
    mistakes: ["FOMO", "Revenge Trading"],
    mfe: 100,
    mae: -800,
    account: "CHALLENGE",
  },
  {
    id: "3",
    date: "2026-10-03",
    asset: "XAUUSD",
    direction: "LONG",
    pnl: 2100,
    playbook: "PBD-AMT (Zones HTF)",
    mistakes: ["Hesitation"],
    mfe: 2500,
    mae: -150,
    account: "FUNDED_1",
  },
];

function safeReadStorage<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteStorage(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn("localStorage write failed:", err);
  }
}

interface AppState {
  isTerminalMode: boolean;
  activeView: "SHOWCASE" | "TERMINAL" | "HUB";
  setActiveView: (view: "SHOWCASE" | "TERMINAL" | "HUB") => void;
  toggleTerminalMode: () => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  activeLegalDoc: string | null;
  setActiveLegalDoc: (doc: string | null) => void;

  // Global Trading State
  activeAccount: string;
  setActiveAccount: (acc: string) => void;
  trades: Trade[];
  setTrades: (trades: Trade[]) => void;
  addTrade: (trade: Trade) => void;
  deleteTrade: (id: string) => void;

  // Customization State
  accounts: string[];
  addAccount: (acc: string) => void;
  removeAccount: (acc: string) => void;
  renameAccount: (oldName: string, newName: string) => void;

  // Playbook Checklists & Cloud Sync
  playbookModels: PlaybookChecklist[];
  playbooks: string[];
  activePlaybookId: string;
  setActivePlaybookId: (id: string) => void;
  cloudUid: string | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  isHydrated: boolean;

  hydrateLocalData: () => void;
  connectCloudSync: (uid: string) => () => void;
  disconnectCloudSync: () => void;

  createPlaybookModel: (name: string, description?: string) => PlaybookChecklist;
  duplicatePlaybookModel: (id: string) => PlaybookChecklist | null;
  renamePlaybookModel: (id: string, name: string, description?: string) => void;
  deletePlaybookModel: (id: string) => void;
  updatePlaybookModel: (updated: PlaybookChecklist) => void;
  toggleChecklistItem: (playbookId: string, blockId: string, itemId: string) => void;
  resetTradeChecks: (playbookId: string) => void;
  resetSessionChecks: (playbookId: string) => void;
  importPlaybooksJson: (models: PlaybookChecklist[], mode: "merge" | "replace") => void;

  // Backwards-compatible helpers
  addPlaybook: (pb: string) => void;
  removePlaybook: (pb: string) => void;
}

const initialPlaybooks = cloneDefaultPlaybooks();

export const useAppStore = create<AppState>((set, get) => ({
  isTerminalMode: false,
  activeView: "SHOWCASE",
  setActiveView: (view) => set({ activeView: view }),
  toggleTerminalMode: () =>
    set((state) => ({
      isTerminalMode: !state.isTerminalMode,
      activeView: state.isTerminalMode ? "SHOWCASE" : "TERMINAL",
    })),
  language: "fr",
  setLanguage: (lang) => set({ language: lang }),
  activeLegalDoc: null,
  setActiveLegalDoc: (doc) => set({ activeLegalDoc: doc }),

  activeAccount: "ALL",
  setActiveAccount: (acc) => set({ activeAccount: acc }),
  trades: [],
  setTrades: (trades) => {
    set({ trades });
    safeWriteStorage(STORAGE_KEYS.TRADES, trades);
  },
  addTrade: (trade) => {
    const next = [trade, ...get().trades];
    set({ trades: next });
    safeWriteStorage(STORAGE_KEYS.TRADES, next);
    const uid = get().cloudUid;
    if (uid) {
      saveTradeToCloud(uid, trade).catch((err) => {
        console.error("Failed to save trade to Firestore:", err);
        set({ syncStatus: "error", syncError: err.message });
      });
    }
  },
  deleteTrade: (id) => {
    const next = get().trades.filter((t) => t.id !== id);
    set({ trades: next });
    safeWriteStorage(STORAGE_KEYS.TRADES, next);
    const uid = get().cloudUid;
    if (uid) {
      deleteTradeFromCloud(uid, id).catch((err) => {
        console.error("Failed to delete trade from Firestore:", err);
        set({ syncStatus: "error", syncError: err.message });
      });
    }
  },

  accounts: DEFAULT_ACCOUNTS,
  addAccount: (acc) => {
    const trimmed = acc.trim();
    if (!trimmed) return;
    const current = get().accounts;
    if (current.includes(trimmed)) return;
    const next = [...current, trimmed];
    set({ accounts: next });
    safeWriteStorage(STORAGE_KEYS.ACCOUNTS, next);
    const uid = get().cloudUid;
    if (uid) {
      saveSettingsToCloud(uid, {
        accounts: next,
        activePlaybookId: get().activePlaybookId,
        updatedAt: new Date().toISOString(),
      }).catch((err) => console.error("Failed to save accounts to Firestore:", err));
    }
  },
  removeAccount: (acc) => {
    const next = get().accounts.filter((a) => a !== acc);
    set({ accounts: next });
    safeWriteStorage(STORAGE_KEYS.ACCOUNTS, next);
    const uid = get().cloudUid;
    if (uid) {
      saveSettingsToCloud(uid, {
        accounts: next,
        activePlaybookId: get().activePlaybookId,
        updatedAt: new Date().toISOString(),
      }).catch((err) => console.error("Failed to save accounts to Firestore:", err));
    }
  },
  renameAccount: (oldName, newName) => {
    const trimmed = newName.trim();
    if (!trimmed || trimmed === oldName) return;
    const nextAccounts = get().accounts.map((a) => (a === oldName ? trimmed : a));
    const affectedTrades: Trade[] = [];
    const nextTrades = get().trades.map((t) => {
      if (t.account === oldName) {
        const updated = { ...t, account: trimmed };
        affectedTrades.push(updated);
        return updated;
      }
      return t;
    });
    set({ accounts: nextAccounts, trades: nextTrades });
    safeWriteStorage(STORAGE_KEYS.ACCOUNTS, nextAccounts);
    safeWriteStorage(STORAGE_KEYS.TRADES, nextTrades);
    const uid = get().cloudUid;
    if (uid) {
      saveSettingsToCloud(uid, {
        accounts: nextAccounts,
        activePlaybookId: get().activePlaybookId,
        updatedAt: new Date().toISOString(),
      }).catch((err) => console.error("Failed to update accounts in Firestore:", err));
      if (affectedTrades.length) {
        saveTradesBatchToCloud(uid, affectedTrades).catch((err) =>
          console.error("Failed to update renamed account trades:", err)
        );
      }
    }
  },

  playbookModels: initialPlaybooks,
  playbooks: initialPlaybooks.map((p) => p.name),
  activePlaybookId: initialPlaybooks[0]?.id ?? "pbd-amt-zones-htf",
  setActivePlaybookId: (id) => {
    set({ activePlaybookId: id });
    safeWriteStorage(STORAGE_KEYS.ACTIVE_PLAYBOOK, id);
    const uid = get().cloudUid;
    if (uid) {
      saveSettingsToCloud(uid, {
        accounts: get().accounts,
        activePlaybookId: id,
        updatedAt: new Date().toISOString(),
      }).catch((err) => console.error("Failed to persist activePlaybookId:", err));
    }
  },

  cloudUid: null,
  syncStatus: "local",
  syncError: null,
  isHydrated: false,

  hydrateLocalData: () => {
    if (get().isHydrated || get().cloudUid) return;
    const storedPlaybooks = safeReadStorage<PlaybookChecklist[]>(STORAGE_KEYS.PLAYBOOKS);
    const storedTrades = safeReadStorage<Trade[]>(STORAGE_KEYS.TRADES);
    const storedAccounts = safeReadStorage<string[]>(STORAGE_KEYS.ACCOUNTS);
    const storedActiveId = safeReadStorage<string>(STORAGE_KEYS.ACTIVE_PLAYBOOK);

    const playbookModels =
      Array.isArray(storedPlaybooks) && storedPlaybooks.length > 0
        ? storedPlaybooks
        : cloneDefaultPlaybooks();

    const trades = Array.isArray(storedTrades) ? storedTrades : DEMO_TRADES;
    if (!storedTrades) {
      safeWriteStorage(STORAGE_KEYS.TRADES, trades);
    }

    const accounts =
      Array.isArray(storedAccounts) && storedAccounts.length > 0
        ? storedAccounts
        : DEFAULT_ACCOUNTS;

    const activePlaybookId =
      storedActiveId && playbookModels.some((p) => p.id === storedActiveId)
        ? storedActiveId
        : playbookModels[0]?.id ?? "pbd-amt-zones-htf";

    set({
      playbookModels,
      playbooks: playbookModels.map((p) => p.name),
      activePlaybookId,
      trades,
      accounts,
      isHydrated: true,
    });
  },

  connectCloudSync: (uid: string) => {
    set({ cloudUid: uid, syncStatus: "syncing", syncError: null });
    let seededPlaybooks = false;
    let seededTrades = false;
    let seededSettings = false;

    const unsubPlaybooks = subscribeUserPlaybooks(
      uid,
      (cloudModels, isEmpty) => {
        if (isEmpty && !seededPlaybooks) {
          seededPlaybooks = true;
          const seedList =
            get().playbookModels.length > 0
              ? get().playbookModels
              : cloneDefaultPlaybooks();
          savePlaybooksBatchToCloud(uid, seedList)
            .then(() => set({ syncStatus: "synced", syncError: null }))
            .catch((err) => {
              console.error("Failed to seed playbooks to Firestore:", err);
              set({ syncStatus: "error", syncError: err.message });
            });
          return;
        }
        if (cloudModels.length > 0) {
          const currentActive = get().activePlaybookId;
          const validActive = cloudModels.some((p) => p.id === currentActive)
            ? currentActive
            : cloudModels[0].id;
          set({
            playbookModels: cloudModels,
            playbooks: cloudModels.map((p) => p.name),
            activePlaybookId: validActive,
            syncStatus: "synced",
            syncError: null,
            isHydrated: true,
          });
          safeWriteStorage(STORAGE_KEYS.PLAYBOOKS, cloudModels);
          safeWriteStorage(STORAGE_KEYS.ACTIVE_PLAYBOOK, validActive);
        } else {
          set({ syncStatus: "synced", syncError: null });
        }
      },
      (err) => {
        console.error("Playbooks snapshot error:", err);
        set({ syncStatus: "error", syncError: err.message });
      }
    );

    const unsubTrades = subscribeUserTrades(
      uid,
      (cloudTrades, isEmpty) => {
        if (isEmpty && !seededTrades) {
          seededTrades = true;
          const localTrades = get().trades;
          if (localTrades.length > 0) {
            saveTradesBatchToCloud(uid, localTrades).catch((err) =>
              console.error("Failed to seed trades to Firestore:", err)
            );
          }
          return;
        }
        set({ trades: cloudTrades });
        safeWriteStorage(STORAGE_KEYS.TRADES, cloudTrades);
      },
      (err) => {
        console.error("Trades snapshot error:", err);
      }
    );

    const unsubSettings = subscribeUserSettings(
      uid,
      (settings) => {
        if (!settings && !seededSettings) {
          seededSettings = true;
          saveSettingsToCloud(uid, {
            accounts: get().accounts,
            activePlaybookId: get().activePlaybookId,
            updatedAt: new Date().toISOString(),
          }).catch((err) =>
            console.error("Failed to seed settings to Firestore:", err)
          );
          return;
        }
        if (settings) {
          const nextAccounts =
            Array.isArray(settings.accounts) && settings.accounts.length > 0
              ? settings.accounts
              : get().accounts;
          const models = get().playbookModels;
          const nextActive =
            settings.activePlaybookId &&
            models.some((p) => p.id === settings.activePlaybookId)
              ? settings.activePlaybookId
              : get().activePlaybookId;
          set({ accounts: nextAccounts, activePlaybookId: nextActive });
          safeWriteStorage(STORAGE_KEYS.ACCOUNTS, nextAccounts);
          safeWriteStorage(STORAGE_KEYS.ACTIVE_PLAYBOOK, nextActive);
        }
      },
      (err) => {
        console.error("Settings snapshot error:", err);
      }
    );

    return () => {
      unsubPlaybooks();
      unsubTrades();
      unsubSettings();
    };
  },

  disconnectCloudSync: () => {
    set({ cloudUid: null, syncStatus: "local", syncError: null });
  },

  createPlaybookModel: (name, description) => {
    const models = get().playbookModels;
    const maxOrder = models.reduce((max, m) => Math.max(max, m.order ?? 0), -1);
    const created = createStarterPlaybook(name, maxOrder + 1, description);
    const next = [...models, created];
    set({
      playbookModels: next,
      playbooks: next.map((p) => p.name),
      activePlaybookId: created.id,
    });
    safeWriteStorage(STORAGE_KEYS.PLAYBOOKS, next);
    safeWriteStorage(STORAGE_KEYS.ACTIVE_PLAYBOOK, created.id);
    const uid = get().cloudUid;
    if (uid) {
      savePlaybookToCloud(uid, created).catch((err) => {
        console.error("Failed to create playbook in Firestore:", err);
        set({ syncStatus: "error", syncError: err.message });
      });
    }
    return created;
  },

  duplicatePlaybookModel: (id) => {
    const models = get().playbookModels;
    const source = models.find((m) => m.id === id);
    if (!source) return null;
    const now = new Date().toISOString();
    const maxOrder = models.reduce((max, m) => Math.max(max, m.order ?? 0), -1);
    const copy: PlaybookChecklist = {
      ...source,
      id: generateId("pb"),
      name: `${source.name} (Copie)`,
      order: maxOrder + 1,
      createdAt: now,
      updatedAt: now,
      blocks: source.blocks.map((b) => ({
        ...b,
        id: generateId("blk"),
        items: b.items.map((item) => ({
          ...item,
          id: generateId("itm"),
          checked: false,
        })),
      })),
    };
    const next = [...models, copy];
    set({
      playbookModels: next,
      playbooks: next.map((p) => p.name),
      activePlaybookId: copy.id,
    });
    safeWriteStorage(STORAGE_KEYS.PLAYBOOKS, next);
    safeWriteStorage(STORAGE_KEYS.ACTIVE_PLAYBOOK, copy.id);
    const uid = get().cloudUid;
    if (uid) {
      savePlaybookToCloud(uid, copy).catch((err) => {
        console.error("Failed to duplicate playbook in Firestore:", err);
        set({ syncStatus: "error", syncError: err.message });
      });
    }
    return copy;
  },

  renamePlaybookModel: (id, name, description) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    let updatedModel: PlaybookChecklist | null = null;
    const next = get().playbookModels.map((pb) => {
      if (pb.id !== id) return pb;
      updatedModel = {
        ...pb,
        name: trimmed,
        ...(description !== undefined
          ? description.trim()
            ? { description: description.trim() }
            : {}
          : pb.description
            ? { description: pb.description }
            : {}),
        updatedAt: now,
      };
      if (description !== undefined && !description.trim()) {
        delete updatedModel.description;
      }
      return updatedModel;
    });
    set({
      playbookModels: next,
      playbooks: next.map((p) => p.name),
    });
    safeWriteStorage(STORAGE_KEYS.PLAYBOOKS, next);
    const uid = get().cloudUid;
    if (uid && updatedModel) {
      savePlaybookToCloud(uid, updatedModel).catch((err) => {
        console.error("Failed to rename playbook in Firestore:", err);
        set({ syncStatus: "error", syncError: err.message });
      });
    }
  },

  deletePlaybookModel: (id) => {
    const next = get().playbookModels.filter((pb) => pb.id !== id);
    const nextActive =
      get().activePlaybookId === id
        ? next[0]?.id ?? ""
        : get().activePlaybookId;
    set({
      playbookModels: next,
      playbooks: next.map((p) => p.name),
      activePlaybookId: nextActive,
    });
    safeWriteStorage(STORAGE_KEYS.PLAYBOOKS, next);
    safeWriteStorage(STORAGE_KEYS.ACTIVE_PLAYBOOK, nextActive);
    const uid = get().cloudUid;
    if (uid) {
      deletePlaybookFromCloud(uid, id).catch((err) => {
        console.error("Failed to delete playbook from Firestore:", err);
        set({ syncStatus: "error", syncError: err.message });
      });
    }
  },

  updatePlaybookModel: (updated) => {
    const stamped: PlaybookChecklist = {
      ...updated,
      updatedAt: new Date().toISOString(),
    };
    const next = get().playbookModels.map((pb) =>
      pb.id === stamped.id ? stamped : pb
    );
    set({
      playbookModels: next,
      playbooks: next.map((p) => p.name),
    });
    safeWriteStorage(STORAGE_KEYS.PLAYBOOKS, next);
    const uid = get().cloudUid;
    if (uid) {
      savePlaybookToCloud(uid, stamped).catch((err) => {
        console.error("Failed to update playbook in Firestore:", err);
        set({ syncStatus: "error", syncError: err.message });
      });
    }
  },

  toggleChecklistItem: (playbookId, blockId, itemId) => {
    const target = get().playbookModels.find((p) => p.id === playbookId);
    if (!target) return;
    const updated: PlaybookChecklist = {
      ...target,
      updatedAt: new Date().toISOString(),
      blocks: target.blocks.map((blk) =>
        blk.id !== blockId
          ? blk
          : {
              ...blk,
              items: blk.items.map((item) =>
                item.id !== itemId ? item : { ...item, checked: !item.checked }
              ),
            }
      ),
    };
    get().updatePlaybookModel(updated);
  },

  resetTradeChecks: (playbookId) => {
    const target = get().playbookModels.find((p) => p.id === playbookId);
    if (!target) return;
    const updated: PlaybookChecklist = {
      ...target,
      updatedAt: new Date().toISOString(),
      blocks: target.blocks.map((blk) =>
        blk.isPersistent
          ? blk
          : {
              ...blk,
              items: blk.items.map((item) => ({ ...item, checked: false })),
            }
      ),
    };
    get().updatePlaybookModel(updated);
  },

  resetSessionChecks: (playbookId) => {
    const target = get().playbookModels.find((p) => p.id === playbookId);
    if (!target) return;
    const updated: PlaybookChecklist = {
      ...target,
      updatedAt: new Date().toISOString(),
      blocks: target.blocks.map((blk) => ({
        ...blk,
        items: blk.items.map((item) => ({ ...item, checked: false })),
      })),
    };
    get().updatePlaybookModel(updated);
  },

  importPlaybooksJson: (models, mode) => {
    const now = new Date().toISOString();
    const normalized = models.map((m, idx) => ({
      ...m,
      id: m.id || generateId("pb"),
      order: typeof m.order === "number" ? m.order : idx,
      createdAt: m.createdAt || now,
      updatedAt: now,
      blocks: (m.blocks || []).map((b) => ({
        ...b,
        id: b.id || generateId("blk"),
        isPersistent: Boolean(b.isPersistent),
        items: (b.items || []).map((it) => ({
          ...it,
          id: it.id || generateId("itm"),
          isCritical: Boolean(it.isCritical),
          checked: Boolean(it.checked),
        })),
      })),
    }));

    let next: PlaybookChecklist[];
    if (mode === "replace") {
      next = normalized;
    } else {
      const existing = [...get().playbookModels];
      for (const item of normalized) {
        const idx = existing.findIndex((p) => p.id === item.id);
        if (idx >= 0) {
          existing[idx] = item;
        } else {
          existing.push({ ...item, order: existing.length });
        }
      }
      next = existing;
    }

    const nextActive = next[0]?.id ?? "";
    set({
      playbookModels: next,
      playbooks: next.map((p) => p.name),
      activePlaybookId: nextActive,
    });
    safeWriteStorage(STORAGE_KEYS.PLAYBOOKS, next);
    safeWriteStorage(STORAGE_KEYS.ACTIVE_PLAYBOOK, nextActive);
    const uid = get().cloudUid;
    if (uid) {
      savePlaybooksBatchToCloud(uid, next).catch((err) => {
        console.error("Failed to sync imported playbooks to Firestore:", err);
        set({ syncStatus: "error", syncError: err.message });
      });
    }
  },

  addPlaybook: (pb) => {
    const trimmed = pb.trim();
    if (!trimmed) return;
    if (get().playbookModels.some((p) => p.name === trimmed)) return;
    get().createPlaybookModel(trimmed);
  },

  removePlaybook: (pb) => {
    const match = get().playbookModels.find((p) => p.name === pb);
    if (match) {
      get().deletePlaybookModel(match.id);
    }
  },
}));
