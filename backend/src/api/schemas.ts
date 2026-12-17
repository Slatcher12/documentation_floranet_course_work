import { z } from 'zod';

const id = z.coerce.number().int().positive();

export const registerSchema = z.object({
  email: z.string().trim().email('некоректний e-mail'),
  password: z.string().min(6, 'мінімум 6 символів'),
  fullName: z.string().trim().min(2, 'вкажіть імʼя'),
  phone: z.string().trim().max(20).optional().nullable(),
});

export const loginSchema = z.object({ email: z.string().trim().min(1), password: z.string().min(1) });

export const profileSchema = z.object({
  fullName: z.string().trim().min(2).optional(),
  phone: z.string().trim().max(20).nullable().optional(),
  address: z.string().trim().max(200).nullable().optional(),
  notifyEmail: z.boolean().optional(),
  notifySms: z.boolean().optional(),
});

export const cartLineSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('catalog'),
    bouquetId: id,
    quantity: z.coerce.number().int().min(1).max(50),
    optionIds: z.array(id).max(10).optional(),
  }),
  z.object({
    kind: z.literal('custom'),
    name: z.string().max(80).optional(),
    note: z.string().max(300).optional(),
    eventCode: z.string().max(30).nullable().optional(),
    flowers: z.array(z.object({ flowerId: id, quantity: z.coerce.number().int().min(1).max(151) })).min(1).max(20),
    quantity: z.coerce.number().int().min(1).max(50),
    optionIds: z.array(id).max(10).optional(),
  }),
]);

export const checkoutSchema = z.object({
  items: z.array(cartLineSchema).min(1, 'кошик порожній').max(30),
  salonId: id,
  deliveryMethod: z.enum(['pickup', 'standard', 'express']),
  deliveryAddress: z.string().trim().max(200).nullable().optional(),
  deliveryDate: z.string().trim().max(30).nullable().optional(),
  recipientName: z.string().trim().max(100).nullable().optional(),
  recipientPhone: z.string().trim().max(20).nullable().optional(),
  greetingText: z.string().trim().max(300).nullable().optional(),
  useBonus: z.coerce.number().int().min(0).optional(),
});

export const quoteSchema = checkoutSchema.extend({ salonId: id.optional() });

export const flowerSchema = z.object({
  name: z.string().trim().min(2).max(60),
  kind: z.enum(['flower', 'greenery']).default('flower'),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'колір у форматі #RRGGBB'),
  price: z.coerce.number().min(0).max(100000),
  stock: z.coerce.number().int().min(0).max(100000),
  active: z.boolean().default(true),
});

export const bouquetSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).nullable().default(null),
  eventCode: z.string().trim().max(30).nullable().default(null),
  workFee: z.coerce.number().min(0).max(100000).default(0),
  imageUrl: z.string().trim().url().max(500).nullable().or(z.literal('').transform(() => null)).default(null),
  isNew: z.boolean().default(false),
  active: z.boolean().default(true),
  items: z.array(z.object({ flowerId: id, quantity: z.coerce.number().int().min(1).max(500) })).min(1),
});

export const salonSchema = z.object({
  name: z.string().trim().min(2).max(80),
  address: z.string().trim().min(5).max(200),
  phone: z.string().trim().max(20).nullable().default(null),
  openHours: z.string().trim().max(60).nullable().default(null),
  active: z.boolean().default(true),
});

export const optionSchema = z.object({
  code: z.string().trim().regex(/^[a-z0-9-]{2,40}$/, 'латиниця, цифри та дефіс'),
  kind: z.enum(['packaging', 'ribbon', 'card', 'extra']),
  name: z.string().trim().min(2).max(60),
  price: z.coerce.number().min(0).max(100000),
  active: z.boolean().default(true),
});

export const cardSchema = z.object({ cardType: z.enum(['bonus', 'gold', 'social']) });
export const bonusAdjustSchema = z.object({ delta: z.coerce.number().int().min(-100000).max(100000), reason: z.string().max(200).optional() });
export const promotionSchema = z.object({ title: z.string().trim().min(3).max(100), message: z.string().trim().min(3).max(500) });
export const settingsSchema = z.object({
  delivery_standard_price: z.coerce.number().min(0).optional(),
  delivery_express_price: z.coerce.number().min(0).optional(),
  free_delivery_threshold: z.coerce.number().min(0).optional(),
  custom_assembly_fee: z.coerce.number().min(0).optional(),
});
export const idParam = z.object({ id });
