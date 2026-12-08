import { PlaybookChecklist } from "@/types/playbook";

const NOW = "2026-10-01T00:00:00.000Z";

export const DEFAULT_PLAYBOOKS: PlaybookChecklist[] = [
  {
    id: "pbd-amt-zones-htf",
    name: "PBD-AMT (Zones HTF)",
    description: "Exécution Order Flow M1 + DOM sur zones HTF (Weekly / Daily VP & OPR)",
    order: 0,
    createdAt: NOW,
    updatedAt: NOW,
    blocks: [
      {
        id: "pbd-bloc-1",
        title: "Bloc 1 : Pré-Session & Carte HTF",
        subtitle: "Avant 15h30 FR",
        isPersistent: true,
        items: [
          {
            id: "pbd-b1-1",
            text: "Calendrier éco US vérifié (news rouges 14h30/16h00 FR)",
            note: "CPI, FOMC, NFP — pas d'entrée 5 min avant/après",
            isCritical: false,
            checked: false,
          },
          {
            id: "pbd-b1-2",
            text: "Workspace Deepchart prêt : M5 (Daily VP Splitted RTH), M1 (Footprint OF-B/A + CVD), DOM (OCO armé)",
            isCritical: false,
            checked: false,
          },
          {
            id: "pbd-b1-3",
            text: "Niveaux Weekly RTH proches tracés puis profil masqué",
            note: "Reporter les 1–2 bornes (VAH / VAL / POC) proches du prix actuel",
            isCritical: false,
            checked: false,
          },
          {
            id: "pbd-b1-4",
            text: "Daily VP RTH (veille + jour) visibles : VAH / VAL / POC",
            isCritical: false,
            checked: false,
          },
          {
            id: "pbd-b1-5",
            text: "Extrêmes Overnight (ETH) tracés : ONH / ONL",
            note: "Extrêmes uniquement",
            isCritical: false,
            checked: false,
          },
        ],
      },
      {
        id: "pbd-bloc-2",
        title: "Bloc 2 : Ouverture & Régime ($ADD / VIX)",
        subtitle: "15h30 – 16h00 FR",
        isPersistent: true,
        items: [
          {
            id: "pbd-b2-1",
            text: "OPR 15 min tracé (pièges / réintégrations)",
            isCritical: false,
            checked: false,
          },
          {
            id: "pbd-b2-2",
            text: "OPR 30 min tracé (breakouts directionnels)",
            isCritical: false,
            checked: false,
          },
          {
            id: "pbd-b2-3",
            text: "Régime validé ($ADD + VIX sur TradingView)",
            note: "Range ($ADD entre ±500) → réintégrations OPR 15m & rejets VAH/VAL | Tendance ($ADD > ±1000) → breakouts OPR 30m & pullbacks (interdiction de fade)",
            isCritical: false,
            checked: false,
          },
        ],
      },
      {
        id: "pbd-bloc-3",
        title: "Bloc 3 : Exécution Order Flow (M1 + DOM)",
        subtitle: "Gâchette M1 + DOM — CRITIQUE",
        isPersistent: false,
        items: [
          {
            id: "pbd-b3-1",
            text: "Prix sur zone HTF (OPR, VAH/VAL/POC, ONH/ONL)",
            isCritical: true,
            checked: false,
          },
          {
            id: "pbd-b3-2",
            text: "Footprint (OF-B/A) : POC piégé / absorption ou déséquilibres empilés",
            note: "POC piégé / absorption (réintégration) ou déséquilibres empilés (breakout)",
            isCritical: true,
            checked: false,
          },
          {
            id: "pbd-b3-3",
            text: "CVD aligné (breakout) ou en divergence / retournement (réintégration)",
            isCritical: true,
            checked: false,
          },
          {
            id: "pbd-b3-4",
            text: "Stop Loss strict : 2–3 ticks derrière le POC piégé",
            note: "Jamais au feeling ni sur un autre actif",
            isCritical: true,
            checked: false,
          },
          {
            id: "pbd-b3-5",
            text: "Cible logique & R:R validés avant clic au DOM",
            note: "POC, borne opposée ou LVN cohérente",
            isCritical: true,
            checked: false,
          },
        ],
      },
      {
        id: "pbd-bloc-4",
        title: "Bloc 4 : Garde-fou & Fin de Trade",
        subtitle: "Discipline & Protection",
        isPersistent: false,
        items: [
          {
            id: "pbd-b4-1",
            text: "Limite de pertes / trades journaliers respectée",
            isCritical: true,
            checked: false,
          },
          {
            id: "pbd-b4-2",
            text: "Zéro modification impulsive / élargissement du SL",
            isCritical: true,
            checked: false,
          },
          {
            id: "pbd-b4-3",
            text: "Capture + note rapide si la session est terminée",
            isCritical: false,
            checked: false,
          },
        ],
      },
    ],
  },
];

export function cloneDefaultPlaybooks(): PlaybookChecklist[] {
  return DEFAULT_PLAYBOOKS.map((pb) => ({
    ...pb,
    blocks: pb.blocks.map((block) => ({
      ...block,
      items: block.items.map((item) => ({ ...item })),
    })),
  }));
}

export function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createStarterPlaybook(
  name: string,
  order: number,
  description?: string
): PlaybookChecklist {
  const now = new Date().toISOString();
  return {
    id: generateId("pb"),
    name: name.trim(),
    ...(description?.trim() ? { description: description.trim() } : {}),
    order,
    createdAt: now,
    updatedAt: now,
    blocks: [
      {
        id: generateId("blk"),
        title: "Bloc 1 : Pré-Session",
        subtitle: "Contexte & Niveaux",
        isPersistent: true,
        items: [
          {
            id: generateId("itm"),
            text: "Contexte macro & niveaux clés tracés",
            isCritical: false,
            checked: false,
          },
        ],
      },
      {
        id: generateId("blk"),
        title: "Bloc 2 : Exécution",
        subtitle: "Validation avant entrée",
        isPersistent: false,
        items: [
          {
            id: generateId("itm"),
            text: "Signal validé & Stop Loss défini avant entrée",
            isCritical: true,
            checked: false,
          },
        ],
      },
    ],
  };
}
