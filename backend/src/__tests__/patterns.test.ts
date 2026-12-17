import { describe, expect, it } from 'vitest';
import { Arrangement, FlowerStem } from '../domain/bouquet/BouquetComponent';
import { CustomBouquetBuilder } from '../domain/bouquet/CustomBouquetBuilder';
import { DeliveryStrategyFactory } from '../domain/delivery/DeliveryStrategy';
import { EventBus } from '../domain/events/EventBus';
import { LoyaltyCardFactory } from '../domain/loyalty/LoyaltyCard';
import { getEventOfferFactory } from '../domain/offers/EventOfferFactory';
import { stateOf } from '../domain/order/states/OrderState';
import { buildCheckoutValidationChain } from '../domain/order/validation/OrderValidator';
import { BouquetProduct, decorateWithOptions } from '../domain/pricing/PricedProduct';
import { Flower, ProductOption } from '../domain/types';
import { CachedBouquetRepositoryProxy } from '../infrastructure/repositories/CachedBouquetRepositoryProxy';
import { SmsChannelAdapter } from '../infrastructure/notifications/channels';

const flower = (id: number, price: number, kind: Flower['kind'] = 'flower'): Flower => ({
  id, name: `F${id}`, kind, color: '#ffffff', price, stock: 100, active: true,
});
const opt = (id: number, kind: ProductOption['kind'], price: number): ProductOption => ({
  id, code: `o${id}`, kind, name: `O${id}`, price, active: true,
});

describe('Composite', () => {
  it('sums nested arrangement prices and merges stems', () => {
    const inner = new Arrangement('Бутоньєрка', 20).add(new FlowerStem(1, 'Троянда', '#f00', 50, 1));
    const root = new Arrangement('Набір', 100).add(new FlowerStem(1, 'Троянда', '#f00', 50, 9)).add(inner);
    expect(root.getPrice()).toBe(100 + 450 + 20 + 50);
    expect(root.countStems()).toBe(10);
    expect(root.flatten()).toEqual([{ flowerId: 1, name: 'Троянда', color: '#f00', quantity: 10, unitPrice: 50 }]);
  });
});

describe('Builder', () => {
  const lookup = (id: number) => [flower(1, 50), flower(2, 30, 'greenery')].find((f) => f.id === id);

  it('builds a valid festive bouquet with an odd number of flowers', () => {
    const b = new CustomBouquetBuilder(lookup).withAssemblyFee(100).addFlower(1, 7).addFlower(2, 2).build();
    expect(b.getPrice()).toBe(100 + 350 + 60);
  });

  it('rejects an even small festive bouquet, accepts an even funeral one', () => {
    expect(() => new CustomBouquetBuilder(lookup).addFlower(1, 6).build()).toThrow(/непарну/);
    expect(() => new CustomBouquetBuilder(lookup).forEvent('funeral').addFlower(1, 6).build()).not.toThrow();
    expect(() => new CustomBouquetBuilder(lookup).forEvent('funeral').addFlower(1, 5).build()).toThrow(/парну/);
  });

  it('requires at least one flower', () => {
    expect(() => new CustomBouquetBuilder(lookup).addFlower(2, 5).build()).toThrow(/квітку/);
  });
});

describe('Decorator', () => {
  it('adds option prices in a stable order', () => {
    const base = new BouquetProduct(new Arrangement('Букет', 0).add(new FlowerStem(1, 'Т', '#f00', 100, 3)));
    const p = decorateWithOptions(base, [opt(3, 'card', 30), opt(1, 'packaging', 350), opt(2, 'ribbon', 40)]);
    expect(p.getPrice()).toBe(300 + 350 + 40 + 30);
    expect(p.getOptions().map((o) => o.id)).toEqual([1, 2, 3]);
    expect(p.getDescription()).toContain('упаковка');
  });
});

describe('Strategy + Factory Method', () => {
  const settings = { standardPrice: 120, expressPrice: 250, freeDeliveryThreshold: 2500 };

  it('calculates delivery cost per strategy', () => {
    expect(DeliveryStrategyFactory.create('pickup').calculateCost({ goodsTotal: 100, freeDeliveryPerk: false, settings })).toBe(0);
    expect(DeliveryStrategyFactory.create('standard').calculateCost({ goodsTotal: 100, freeDeliveryPerk: false, settings })).toBe(120);
    expect(DeliveryStrategyFactory.create('standard').calculateCost({ goodsTotal: 3000, freeDeliveryPerk: false, settings })).toBe(0);
    expect(DeliveryStrategyFactory.create('express').calculateCost({ goodsTotal: 3000, freeDeliveryPerk: false, settings })).toBe(250);
    expect(DeliveryStrategyFactory.create('express').calculateCost({ goodsTotal: 100, freeDeliveryPerk: true, settings })).toBe(0);
    expect(() => DeliveryStrategyFactory.create('drone')).toThrow();
  });

  it('applies loyalty card policies', () => {
    const gold = LoyaltyCardFactory.create('gold');
    const social = LoyaltyCardFactory.create('social');
    const bonus = LoyaltyCardFactory.create('bonus');
    expect(gold.calculateDiscount(1000, null)).toBe(100);
    expect(gold.hasFreeDelivery()).toBe(true);
    expect(social.calculateDiscount(1000, 'funeral')).toBe(150);
    expect(social.calculateDiscount(1000, 'birthday')).toBe(70);
    expect(bonus.calculateDiscount(1000, null)).toBe(0);
    expect(bonus.calculateBonus(1000)).toBe(50);
  });
});

describe('State', () => {
  it('follows the pickup and delivery lifecycles', () => {
    const ctx = (status: any, deliveryMethod: any) => ({ status, deliveryMethod });
    expect(stateOf('ready').advance(ctx('ready', 'pickup')).status).toBe('completed');
    expect(stateOf('ready').advance(ctx('ready', 'express')).status).toBe('delivering');
    expect(stateOf('new').cancel().status).toBe('cancelled');
    expect(() => stateOf('assembling').cancel()).toThrow();
    expect(() => stateOf('completed').advance(ctx('completed', 'pickup'))).toThrow();
  });
});

describe('Chain of Responsibility', () => {
  const draft = () => ({
    lines: [{ name: 'B', quantity: 1, composition: [{ flowerId: 1, name: 'Т', color: '#f00', quantity: 5, unitPrice: 10 }] }],
    salon: { id: 1, name: 'S', address: 'A', phone: null, openHours: null, active: true },
    delivery: DeliveryStrategyFactory.create('standard'),
    deliveryAddress: 'вул. Зелена, 1',
    deliveryDate: null,
    recipientPhone: '+380670000000',
    bonusRequested: 0,
    bonusBalance: 0,
    stockLookup: () => 10,
  });

  it('passes a valid draft', () => expect(() => buildCheckoutValidationChain().validate(draft())).not.toThrow());
  it('stops on missing address', () =>
    expect(() => buildCheckoutValidationChain().validate({ ...draft(), deliveryAddress: null })).toThrow(/адресу/));
  it('stops on insufficient stock', () =>
    expect(() => buildCheckoutValidationChain().validate({ ...draft(), stockLookup: () => 2 })).toThrow(/Недостатньо/));
});

describe('Observer + Singleton', () => {
  it('delivers events to subscribers and isolates failures', () => {
    EventBus.reset();
    const bus = EventBus.getInstance();
    expect(EventBus.getInstance()).toBe(bus);
    const received: string[] = [];
    bus.on('promotion.published', () => {
      throw new Error('boom');
    });
    bus.on('promotion.published', (e) => received.push(e.title));
    bus.publish({ type: 'promotion.published', title: 'Акція', message: '-20%' });
    expect(received).toEqual(['Акція']);
  });
});

describe('Abstract Factory', () => {
  it('produces a consistent family of offers per event', () => {
    const funeral = getEventOfferFactory('funeral');
    expect(funeral.createDecor().optionCodes).toContain('ribbon-mourning');
    expect(funeral.createGreeting().optionCode).toBe('card-mourning');
    expect(getEventOfferFactory('unknown').eventCode).toBe('universal');
  });
});

describe('Proxy', () => {
  it('caches repository calls until invalidated', () => {
    let calls = 0;
    const real = { findAll: () => (calls++, []), findById: () => undefined };
    const proxy = new CachedBouquetRepositoryProxy(real, 60_000);
    proxy.findAll();
    proxy.findAll();
    expect(calls).toBe(1);
    proxy.invalidate();
    proxy.findAll();
    expect(calls).toBe(2);
  });
});

describe('Adapter', () => {
  it('normalizes Ukrainian phone numbers to E.164', () => {
    expect(SmsChannelAdapter.toE164('067 123 45 67')).toBe('+380671234567');
    expect(SmsChannelAdapter.toE164('+38 (067) 123-45-67')).toBe('+380671234567');
  });
});
