export type Step = "upload" | "people" | "assign" | "overview";

export interface ReceiptItem {
  id: string;
  name: string;
  price: number; // Cena za celý řádek (ne za kus); takhle se i dělí mezi lidi (Z3, B5)
  quantity: number; // Jen informační údaj, nepočítá se s ním (B5)
  assignedTo: string[]; // List of person IDs sharing this item
}

export interface Person {
  id: string;
  name: string;
}

export interface ReceiptData {
  storeName?: string;
  date?: string;
  items: ReceiptItem[];
  total: number;
  currency: string;
  rate?: number; // Koruny za jednotku cizí měny; u korun a starších uložených účtenek chybí
}

export interface AnalysisResponse {
  success: boolean;
  data?: ReceiptData;
  error?: string;
  code?: string;
}

export interface PersonSummary {
  person: Person;
  index: number;
  items: {
    item: ReceiptItem;
    sharePrice: number;
    splitCount: number;
  }[];
  total: number;
}

/** Účet, na který mají lidé platit. Jen v prohlížeči, nikdy na server. */
export interface Account {
  iban: string;
  name: string;
}
