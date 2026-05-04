export type ItemId = 'canteen' | 'knife' | 'medkit' | 'backpack' | 'multitool' | 'camouflage';

export interface ItemDefinition {
  id: ItemId;
  name: string;
  cost: number;
  risk: number;
  effect: string;
}

export const ITEMS: ItemDefinition[] = [
  { id: 'canteen', name: 'Фляга', cost: 2, risk: 1, effect: 'Жажда падает медленнее' },
  { id: 'knife', name: 'Нож', cost: 3, risk: 2, effect: 'Выше шанс отбиться, можно разделывать добычу' },
  { id: 'medkit', name: 'Аптечка', cost: 2, risk: 1, effect: 'Стартовое лечение' },
  { id: 'backpack', name: 'Лёгкий рюкзак', cost: 2, risk: 1, effect: 'Можно нести больше найденных припасов' },
  { id: 'multitool', name: 'Дорогой мультитул', cost: 5, risk: 4, effect: 'Полезен для событий и ремонта' },
  { id: 'camouflage', name: 'Камуфляж', cost: 3, risk: -1, effect: 'Ниже шанс быть замеченным' },
];
