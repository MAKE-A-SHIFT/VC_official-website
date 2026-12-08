import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  Unsubscribe,
  writeBatch,
} from "firebase/firestore";
import { db } from "@/lib/firebase";
import { Trade } from "@/store/useAppStore";
import { ChecklistBlock, ChecklistItem, PlaybookChecklist } from "@/types/playbook";

function sanitizeItem(item: ChecklistItem): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: item.id,
    text: item.text,
    isCritical: Boolean(item.isCritical),
    checked: Boolean(item.checked),
  };
  if (item.note && item.note.trim()) {
    out.note = item.note.trim();
  }
  return out;
}

function sanitizeBlock(block: ChecklistBlock): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: block.id,
    title: block.title,
    isPersistent: Boolean(block.isPersistent),
    items: block.items.map(sanitizeItem),
  };
  if (block.subtitle && block.subtitle.trim()) {
    out.subtitle = block.subtitle.trim();
  }
  return out;
}

export function sanitizePlaybook(playbook: PlaybookChecklist): Record<string, unknown> {
  const out: Record<string, unknown> = {
    id: playbook.id,
    name: playbook.name,
    order: Number(playbook.order ?? 0),
    blocks: playbook.blocks.map(sanitizeBlock),
    createdAt: playbook.createdAt,
    updatedAt: playbook.updatedAt,
  };
  if (playbook.description && playbook.description.trim()) {
    out.description = playbook.description.trim();
  }
  return out;
}

function sanitizeTrade(trade: Trade): Record<string, unknown> {
  return {
    id: trade.id,
    date: trade.date,
    asset: trade.asset,
    direction: trade.direction,
    pnl: Number(trade.pnl) || 0,
    playbook: trade.playbook,
    mistakes: Array.isArray(trade.mistakes) ? trade.mistakes : [],
    mfe: Number(trade.mfe) || 0,
    mae: Number(trade.mae) || 0,
    account: trade.account,
  };
}

export function subscribeUserPlaybooks(
  uid: string,
  onUpdate: (playbooks: PlaybookChecklist[], fromEmpty: boolean) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const ref = collection(db, "users", uid, "playbooks");
  return onSnapshot(
    ref,
    (snapshot) => {
      const list: PlaybookChecklist[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as PlaybookChecklist;
        if (data && data.id && data.name) {
          list.push(data);
        }
      });
      list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      onUpdate(list, snapshot.empty);
    },
    (err) => onError(err)
  );
}

export async function savePlaybookToCloud(
  uid: string,
  playbook: PlaybookChecklist
): Promise<void> {
  const ref = doc(db, "users", uid, "playbooks", playbook.id);
  await setDoc(ref, sanitizePlaybook(playbook));
}

export async function savePlaybooksBatchToCloud(
  uid: string,
  playbooks: PlaybookChecklist[]
): Promise<void> {
  if (!playbooks.length) return;
  const batch = writeBatch(db);
  for (const pb of playbooks) {
    const ref = doc(db, "users", uid, "playbooks", pb.id);
    batch.set(ref, sanitizePlaybook(pb));
  }
  await batch.commit();
}

export async function deletePlaybookFromCloud(
  uid: string,
  playbookId: string
): Promise<void> {
  const ref = doc(db, "users", uid, "playbooks", playbookId);
  await deleteDoc(ref);
}

export function subscribeUserTrades(
  uid: string,
  onUpdate: (trades: Trade[], fromEmpty: boolean) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const ref = collection(db, "users", uid, "trades");
  return onSnapshot(
    ref,
    (snapshot) => {
      const list: Trade[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as Trade;
        if (data && data.id) {
          list.push(data);
        }
      });
      list.sort((a, b) => b.date.localeCompare(a.date));
      onUpdate(list, snapshot.empty);
    },
    (err) => onError(err)
  );
}

export async function saveTradeToCloud(uid: string, trade: Trade): Promise<void> {
  const ref = doc(db, "users", uid, "trades", trade.id);
  await setDoc(ref, sanitizeTrade(trade));
}

export async function saveTradesBatchToCloud(
  uid: string,
  trades: Trade[]
): Promise<void> {
  if (!trades.length) return;
  const batch = writeBatch(db);
  for (const trade of trades) {
    const ref = doc(db, "users", uid, "trades", trade.id);
    batch.set(ref, sanitizeTrade(trade));
  }
  await batch.commit();
}

export async function deleteTradeFromCloud(uid: string, tradeId: string): Promise<void> {
  const ref = doc(db, "users", uid, "trades", tradeId);
  await deleteDoc(ref);
}

export interface TradingSettingsDoc {
  accounts: string[];
  activePlaybookId?: string | null;
  updatedAt: string;
}

export function subscribeUserSettings(
  uid: string,
  onUpdate: (settings: TradingSettingsDoc | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const ref = doc(db, "users", uid, "settings", "trading");
  return onSnapshot(
    ref,
    (snapshot) => {
      if (!snapshot.exists()) {
        onUpdate(null);
      } else {
        onUpdate(snapshot.data() as TradingSettingsDoc);
      }
    },
    (err) => onError(err)
  );
}

export async function saveSettingsToCloud(
  uid: string,
  settings: TradingSettingsDoc
): Promise<void> {
  const ref = doc(db, "users", uid, "settings", "trading");
  const payload: Record<string, unknown> = {
    accounts: settings.accounts,
    updatedAt: settings.updatedAt,
  };
  if (settings.activePlaybookId !== undefined) {
    payload.activePlaybookId = settings.activePlaybookId;
  }
  await setDoc(ref, payload);
}
