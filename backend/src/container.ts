import { AuthService } from './application/AuthService';
import { CatalogService } from './application/CatalogService';
import { LoyaltyService } from './application/LoyaltyService';
import { NotificationService } from './application/NotificationService';
import { OrderService } from './application/OrderService';
import { PricingService } from './application/PricingService';
import { ReportService } from './application/ReportService';
import { EventBus } from './domain/events/EventBus';
import { EmailChannel, InAppChannel, SmsChannel } from './infrastructure/notifications/channels';
import {
  BouquetRepository,
  EventRepository,
  FlowerRepository,
  OptionRepository,
  SalonRepository,
  SettingsRepository,
} from './infrastructure/repositories/CatalogRepositories';
import { NotificationRepository } from './infrastructure/repositories/NotificationRepository';
import { OrderRepository } from './infrastructure/repositories/OrderRepository';
import { UserRepository } from './infrastructure/repositories/UserRepository';

/**
 * Composition Root — тут (і тільки тут) створюються всі залежності.
 * Сервіси отримують абстракції через конструктор (Dependency Injection, DIP),
 * а спостерігачі реєструються на шині подій.
 */
export function createContainer() {
  const bus = EventBus.getInstance();

  const repos = {
    users: new UserRepository(),
    flowers: new FlowerRepository(),
    bouquets: new BouquetRepository(),
    salons: new SalonRepository(),
    events: new EventRepository(),
    options: new OptionRepository(),
    settings: new SettingsRepository(),
    orders: new OrderRepository(),
    notifications: new NotificationRepository(),
  };

  const pricing = new PricingService(repos.bouquets, repos.flowers, repos.options, repos.settings);
  const catalog = new CatalogService(repos.bouquets, repos.flowers, repos.events, repos.options, bus);
  const orders = new OrderService(pricing, repos.orders, repos.users, repos.salons, repos.flowers, repos.settings, bus);
  const auth = new AuthService(repos.users);
  const reports = new ReportService();
  const notifications = new NotificationService(repos.users, [
    new InAppChannel(repos.notifications),
    new EmailChannel(),
    new SmsChannel(),
  ]);
  const loyalty = new LoyaltyService(repos.users, repos.orders, bus);

  bus.register(notifications).register(loyalty);

  return { bus, repos, pricing, catalog, orders, auth, reports, notifications, loyalty };
}

export type Container = ReturnType<typeof createContainer>;
