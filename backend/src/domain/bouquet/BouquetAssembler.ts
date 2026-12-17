import { Bouquet, DomainError, Flower } from '../types';
import { Arrangement, FlowerStem } from './BouquetComponent';

/**
 * Перетворює збережений у БД каталожний букет на Composite-дерево.
 * (GRASP Creator: має всі дані для створення `Arrangement`.)
 */
export function assembleCatalogBouquet(
  bouquet: Bouquet,
  flowerLookup: (id: number) => Flower | undefined,
): Arrangement {
  const root = new Arrangement(bouquet.name, bouquet.workFee);
  for (const item of bouquet.items) {
    const flower = item.flower ?? flowerLookup(item.flowerId);
    if (!flower) throw new DomainError(`У складі букета відсутня квітка #${item.flowerId}`);
    root.add(new FlowerStem(flower.id, flower.name, flower.color, flower.price, item.quantity));
  }
  return root;
}
