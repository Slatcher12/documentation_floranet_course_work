import { AuthService } from './application/AuthService';
import { CatalogService } from './application/CatalogService';
import { LoyaltyService } from './application/LoyaltyService';
import { NotificationService } from './application/NotificationService';
import { OrderFacade } from './application/OrderFacade';
import { PricingService } from './application/PricingService';
import { ReportService } from './application/ReportService';
import { config } from './config';
import { EventBus } from './domain/events/EventBus';
import {
  EmailChannelAdapter,
  InAppChannel,
  LegacySmsGateway,
  SimpleMailClient,
  SmsChannelAdapter,
} from './infrastructure/notifications/channels';
import { CachedBouquetRepositoryProxy } from './infrastructure/repositories/CachedBouquetRepositoryProxy';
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

  const cachedBouquets = new CachedBouquetRepositoryProxy(repos.bouquets, config.catalogCacheTtlMs);

  const pricing = new PricingService(cachedBouquets, repos.flowers, repos.options, repos.settings);
  const catalog = new CatalogService(cachedBouquets, repos.bouquets, repos.flowers, repos.events, repos.options, bus);
  const orders = new OrderFacade(pricing, repos.orders, repos.users, repos.salons, repos.flowers, repos.settings, bus);
  const auth = new AuthService(repos.users);
  const reports = new ReportService();
  const notifications = new NotificationService(repos.users, [
    new InAppChannel(repos.notifications),
    new EmailChannelAdapter(new SimpleMailClient()),
    new SmsChannelAdapter(new LegacySmsGateway()),
  ]);
  const loyalty = new LoyaltyService(repos.users, repos.orders, bus);

  bus.register(catalog).register(notifications).register(loyalty);

  return { bus, repos, pricing, catalog, orders, auth, reports, notifications, loyalty };
}

export type Container = ReturnType<typeof createContainer>;
