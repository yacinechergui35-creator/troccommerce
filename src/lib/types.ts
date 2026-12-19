export const CATEGORIES = ["Décoration", "Fournitures", "Boissons", "Emballage", "Alimentaire"] as const;
export type Category = (typeof CATEGORIES)[number];

export type Business = {
  id: string;
  name: string;
  emoji: string;
  kind: string;
};

export type Product = {
  id: string;
  business_id: string;
  emoji: string;
  name: string;
  category: Category;
  quantity: number;
  unit: string;
  description: string;
  received_in_exchange: boolean;
  created_at: string;
};

export type ExchangeStatus = "pending" | "accepted" | "refused" | "cancelled";

export type Exchange = {
  id: string;
  proposer_id: string;
  receiver_id: string;
  offered_product_id: string | null;
  offered_qty: number;
  offered_name: string;
  offered_emoji: string;
  offered_unit: string;
  requested_product_id: string | null;
  requested_qty: number;
  requested_name: string;
  requested_emoji: string;
  requested_unit: string;
  message: string;
  status: ExchangeStatus;
  created_at: string;
  decided_at: string | null;
};

export type Message = {
  id: string;
  sender_id: string;
  recipient_id: string;
  exchange_id: string | null;
  body: string;
  read_at: string | null;
  created_at: string;
};

export const STATUS_LABEL: Record<ExchangeStatus, string> = {
  pending: "En attente",
  accepted: "Conclu",
  refused: "Refusé",
  cancelled: "Annulé",
};

export const PRODUCT_EMOJIS = ["📦", "🫒", "🍓", "🛍️", "💐", "🏺", "🎀", "☕", "🥤", "🍯", "🌾", "🍞", "🧀", "🥖", "🍷", "🧴", "🕯️", "🌿", "🥚", "🍫"];
export const BUSINESS_EMOJIS = ["🫒", "🌸", "☕", "🥐", "🧀", "🍷", "🌿", "🛒", "🏪", "🍞"];
