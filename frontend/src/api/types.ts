export type CardType = 'bonus' | 'gold' | 'social';
export type OrderStatus = 'new' | 'confirmed' | 'assembling' | 'ready' | 'delivering' | 'completed' | 'cancelled';
export type DeliveryMethod = 'pickup' | 'standard' | 'express';

export interface User {
  id: number;
  email: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  role: 'customer' | 'admin';
  cardType: CardType;
  bonusBalance: number;
  totalSpent: number;
  notifyEmail: boolean;
  notifySms: boolean;
  createdAt: string;
}

export interface EventType {
  code: string;
  title: string;
  description: string | null;
  icon: string | null;
}

export interface Flower {
  id: number;
  name: string;
  kind: 'flower' | 'greenery';
  color: string;
  price: number;
  stock: number;
  active: boolean;
}

export interface Bouquet {
  id: number;
  name: string;
  description: string | null;
  eventCode: string | null;
  workFee: number;
  imageUrl: string | null;
  isNew: boolean;
  active: boolean;
  createdAt: string;
  items: { flowerId: number; quantity: number; flower?: Flower }[];
  price: number;
  available: boolean;
}

export interface ProductOption {
  id: number;
  code: string;
  kind: 'packaging' | 'ribbon' | 'card' | 'extra';
  name: string;
  price: number;
  active: boolean;
}

export interface Salon {
  id: number;
  name: string;
  address: string;
  phone: string | null;
  openHours: string | null;
  active: boolean;
}

export interface DeliveryMethodInfo {
  code: DeliveryMethod;
  title: string;
  requiresAddress: boolean;
  etaText: string;
}

export interface CompositionLine {
  flowerId: number;
  name: string;
  color: string;
  quantity: number;
  unitPrice: number;
}

export interface PricedLine {
  bouquetId: number | null;
  isCustom: boolean;
  name: string;
  description: string | null;
  eventCode: string | null;
  composition: CompositionLine[];
  stems: number;
  basePrice: number;
  options: { id: number; name: string; price: number }[];
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  summary: string;
}

export interface Quote {
  lines: PricedLine[];
  eventCode: string | null;
  subtotal: number;
  discount: number;
  cardType: CardType;
  cardTitle: string;
  bonusAvailable: number;
  bonusMaxUsable: number;
  bonusUsed: number;
  deliveryMethod: DeliveryMethod;
  deliveryTitle: string;
  deliveryCost: number;
  total: number;
  bonusToEarn: number;
}

export interface OrderItem {
  id: number;
  bouquetId: number | null;
  isCustom: boolean;
  name: string;
  description: string | null;
  composition: CompositionLine[];
  options: { id: number; name: string; price: number }[];
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: number;
  userId: number;
  salonId: number;
  status: OrderStatus;
  statusTitle?: string;
  eventCode: string | null;
  deliveryMethod: DeliveryMethod;
  deliveryAddress: string | null;
  deliveryDate: string | null;
  recipientName: string | null;
  recipientPhone: string | null;
  greetingText: string | null;
  cardType: CardType;
  subtotal: number;
  discount: number;
  bonusUsed: number;
  deliveryCost: number;
  total: number;
  bonusEarned: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  history?: { status: OrderStatus; note: string | null; changedAt: string }[];
  salon?: { id: number; name: string; address: string; phone: string | null };
  customer?: { id: number; fullName: string; email: string; phone: string | null };
  canCancel?: boolean;
  nextAction?: string | null;
}

export interface Notification {
  id: number;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface CardInfo {
  type: CardType;
  title: string;
  perks: string[];
  goldProgress: number | null;
  goldThreshold: number;
}

export interface EventOffer {
  event: EventType | null;
  packaging: { optionCode: string; reason: string; option: ProductOption | null };
  greeting: { optionCode: string; texts: string[]; option: ProductOption | null };
  decor: { optionCodes: string[]; palette: string[]; flowerHints: string[]; advice: string; options: ProductOption[]; flowers: Flower[] };
}

export interface ReportResult {
  code: string;
  title: string;
  description: string;
  params: { from: string; to: string };
  columns: { key: string; title: string; type?: 'text' | 'number' | 'money' | 'percent' }[];
  rows: Record<string, string | number>[];
  summary: { label: string; value: string }[];
  chart?: { labelKey: string; valueKey: string };
  generatedAt: string;
}

/** Позиція кошика у localStorage (ціни завжди перераховує сервер). */
export type CartLine =
  | { key: string; kind: 'catalog'; bouquetId: number; quantity: number; optionIds: number[] }
  | {
      key: string;
      kind: 'custom';
      name: string;
      note?: string;
      eventCode: string | null;
      flowers: { flowerId: number; quantity: number }[];
      quantity: number;
      optionIds: number[];
    };
