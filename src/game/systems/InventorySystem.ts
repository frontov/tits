import { ITEMS, type ItemDefinition, type ItemId } from '../data/items';

export class InventorySystem {
  private readonly itemMap = new Map<ItemId, ItemDefinition>();
  private readonly selected = new Set<ItemId>();
  private foodPortions = 0;

  constructor(items: ItemId[]) {
    ITEMS.forEach((item) => this.itemMap.set(item.id, item));
    items.forEach((item) => this.selected.add(item));
  }

  has(id: ItemId): boolean {
    return this.selected.has(id);
  }

  list(): ItemDefinition[] {
    return [...this.selected].map((id) => this.get(id));
  }

  ids(): ItemId[] {
    return [...this.selected];
  }

  totalRisk(): number {
    return this.list().reduce((total, item) => total + item.risk, 0);
  }

  removeRandom(): ItemDefinition | undefined {
    const ids = [...this.selected];
    if (ids.length === 0) {
      return undefined;
    }
    const id = ids[Math.floor(Math.random() * ids.length)];
    this.selected.delete(id);
    return this.get(id);
  }

  consume(id: ItemId): boolean {
    if (!this.selected.has(id)) {
      return false;
    }
    this.selected.delete(id);
    return true;
  }

  addFoodPortions(amount: number): number {
    const capacity = this.has('backpack') ? 2 : 0;
    const added = Math.max(0, Math.min(amount, capacity - this.foodPortions));
    this.foodPortions += added;
    return added;
  }

  useFoodPortion(): boolean {
    if (this.foodPortions <= 0) {
      return false;
    }
    this.foodPortions -= 1;
    return true;
  }

  carriedFood(): number {
    return this.foodPortions;
  }

  private get(id: ItemId): ItemDefinition {
    const item = this.itemMap.get(id);
    if (!item) {
      throw new Error(`Unknown item: ${id}`);
    }
    return item;
  }
}
