import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { CartLine } from '../api/types';

type NewCartLine =
  | Omit<Extract<CartLine, { kind: 'catalog' }>, 'key'>
  | Omit<Extract<CartLine, { kind: 'custom' }>, 'key'>;

interface CartState {
  lines: CartLine[];
  count: number;
  add: (line: NewCartLine) => void;
  setQuantity: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Формат, який очікує API. */
  toApiItems: () => unknown[];
}

const CART_KEY = 'floranet.cart';
const CartContext = createContext<CartState>(null!);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) ?? '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => localStorage.setItem(CART_KEY, JSON.stringify(lines)), [lines]);

  const add = (line: NewCartLine) => {
    setLines((prev) => {
      if (line.kind === 'catalog') {
        const same = prev.find(
          (l) => l.kind === 'catalog' && l.bouquetId === line.bouquetId && [...l.optionIds].sort().join() === [...line.optionIds].sort().join(),
        );
        if (same) return prev.map((l) => (l === same ? { ...l, quantity: Math.min(50, l.quantity + line.quantity) } : l));
      }
      return [...prev, { ...line, key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` } as CartLine];
    });
  };

  const setQuantity = (key: string, quantity: number) =>
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, quantity: Math.max(1, Math.min(50, quantity)) } : l)));
  const remove = (key: string) => setLines((prev) => prev.filter((l) => l.key !== key));
  const clear = () => setLines([]);

  const toApiItems = () =>
    lines.map((l) =>
      l.kind === 'catalog'
        ? { kind: 'catalog', bouquetId: l.bouquetId, quantity: l.quantity, optionIds: l.optionIds }
        : { kind: 'custom', name: l.name, note: l.note, eventCode: l.eventCode, flowers: l.flowers, quantity: l.quantity, optionIds: l.optionIds },
    );

  return (
    <CartContext.Provider value={{ lines, count: lines.reduce((s, l) => s + l.quantity, 0), add, setQuantity, remove, clear, toApiItems }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
