export interface ChecklistItem {
  id: string;
  text: string;
  note?: string;
  isCritical: boolean;
  checked: boolean;
}

export interface ChecklistBlock {
  id: string;
  title: string;
  subtitle?: string;
  isPersistent: boolean;
  items: ChecklistItem[];
}

export interface PlaybookChecklist {
  id: string;
  name: string;
  description?: string;
  order: number;
  blocks: ChecklistBlock[];
  createdAt: string;
  updatedAt: string;
}
