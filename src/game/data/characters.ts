export type CharacterId = 'enduring' | 'careful' | 'strong';

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  description: string;
  pluses: string[];
  minuses: string[];
  speedMultiplier: number;
  fatigueMultiplier: number;
  hungerMultiplier: number;
  thirstMultiplier: number;
  maxHealth: number;
  combatBonus: number;
  cautionBonus: number;
  resourceVision: number;
}

export const CHARACTERS: CharacterDefinition[] = [
  {
    id: 'enduring',
    name: 'Выносливый',
    description: 'Быстрее идёт и меньше устаёт, но чаще нуждается в еде.',
    pluses: ['Быстрее идёт', 'Медленнее накапливает усталость'],
    minuses: ['Быстрее тратит голод'],
    speedMultiplier: 1.1,
    fatigueMultiplier: 0.7,
    hungerMultiplier: 1.2,
    thirstMultiplier: 1,
    maxHealth: 100,
    combatBonus: 0,
    cautionBonus: 0,
    resourceVision: 1,
  },
  {
    id: 'careful',
    name: 'Осторожный',
    description: 'Реже провоцирует студентов и лучше замечает ресурсы, но медленнее.',
    pluses: ['Реже провоцирует других студентов', 'Лучше замечает ресурсы'],
    minuses: ['Медленнее движется'],
    speedMultiplier: 0.85,
    fatigueMultiplier: 1,
    hungerMultiplier: 1,
    thirstMultiplier: 1,
    maxHealth: 100,
    combatBonus: 0,
    cautionBonus: 0.2,
    resourceVision: 1.2,
  },
  {
    id: 'strong',
    name: 'Сильный',
    description: 'Лучше отбивается и имеет больше здоровья, но быстрее теряет воду.',
    pluses: ['Больше здоровья', 'Лучше отбивается'],
    minuses: ['Быстрее теряет воду'],
    speedMultiplier: 0.98,
    fatigueMultiplier: 1,
    hungerMultiplier: 1,
    thirstMultiplier: 1.2,
    maxHealth: 125,
    combatBonus: 0.25,
    cautionBonus: 0,
    resourceVision: 1,
  },
];

export function getCharacter(id: CharacterId): CharacterDefinition {
  const character = CHARACTERS.find((entry) => entry.id === id);
  if (!character) {
    throw new Error(`Unknown character: ${id}`);
  }
  return character;
}
