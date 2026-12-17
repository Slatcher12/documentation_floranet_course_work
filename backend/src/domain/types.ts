/**
 * Доменні сутності (anemic DTO) — те, що зберігається у БД та повертається API.
 */
export type Role = 'customer' | 'admin';
export type CardType = 'bonus' | 'gold' | 'social';
export type OptionKind = 'packaging' | 'ribbon' | 'card' | 'extra';
export type DeliveryMethod = 'pickup' | 'standard' | 'express';
export type OrderStatus =
  | 'new'
  | 'confirmed'
  | 'assembling'
  | 'ready'
  | 'delivering'
  | 'completed'
  | 'cancelled';

export interface User {
  id: number;
  email: string;
  passwordHash: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  role: Role;
  cardType: CardType;
  bonusBalance: number;
  totalSpent: number;
  notifyEmail: boolean;
  notifySms: boolean;
  createdAt: string;
}

export type PublicUser = Omit<User, 'passwordHash'>;

export interface Salon {
  id: number;
  name: string;
  address: string;
  phone: string | null;
  openHours: string | null;
  active: boolean;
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

export interface BouquetItem {
  flowerId: number;
  quantity: number;
  flower?: Flower;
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
  items: BouquetItem[];
  /** Обчислювана ціна (Composite). */
  price?: number;
}

export interface ProductOption {
  id: number;
  code: string;
  kind: OptionKind;
  name: string;
  price: number;
  active: boolean;
}

export interface CompositionLine {
  flowerId: number;
  name: string;
  color: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderItem {
  id: number;
  orderId: number;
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

export interface OrderStatusHistory {
  status: OrderStatus;
  note: string | null;
  changedAt: string;
}

export interface Order {
  id: number;
  userId: number;
  salonId: number;
  status: OrderStatus;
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
  history?: OrderStatusHistory[];
  salon?: Salon;
  customer?: { id: number; fullName: string; email: string; phone: string | null };
}

export interface Notification {
  id: number;
  userId: number;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

/** Помилка бізнес-логіки, яку API перетворює на HTTP-відповідь. */
export class DomainError extends Error {
  constructor(message: string, public readonly status = 400, public readonly code = 'DOMAIN_ERROR') {
    super(message);
  }
}

export const round2 = (n: number): number => Math.round(n * 100) / 100;
