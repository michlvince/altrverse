import type { AttributeName, Attributes, SkillName, SkillState } from '../domain/types.js';

/**
 * Deterministic world rules. Every numeric consequence a player can feel is
 * derivable from these functions — attributes are never decorative.
 */

/** Human-scale attribute cap. */
export const ATTRIBUTE_MAX = 20;
/** Standard starting value for a new ordinary person. */
export const DEFAULT_ATTRIBUTE = 5;

/** Starting gold for a new, ordinary person. */
export const STARTING_MONEY = 30;

/** Movement costs a little vitality; Endurance determines the pool. */
export const MOVE_VITALITY_COST = 1;

export function maxHealthFor(endurance: number): number {
  return 10 + endurance * 2;
}

export function maxVitalityFor(endurance: number): number {
  return 10 + endurance;
}

/** Rough carrying capacity in slots with STRENGTH. (Inventory arrives in M3.) */
export function carryingCapacityFor(strength: number): number {
  return 10 + strength * 3;
}

/** How far a skill seed rises from an attribute: level 1 maps to 1-20 attributes. Each attribute boosts a primary skill. */
export function seedLevelFor(attributeLevel: number): number {
  return 1 + Math.floor(attributeLevel / 3);
}

export const PRIMARY_SKILL_BY_ATTRIBUTE: Record<AttributeName, SkillName> = {
  strength: 'swordsmanship',
  agility: 'stealth',
  endurance: 'unarmed',
  intelligence: 'trading',
  perception: 'investigation',
  presence: 'persuasion',
};

export function defaultAttributes(): Attributes {
  return {
    strength: DEFAULT_ATTRIBUTE,
    agility: DEFAULT_ATTRIBUTE,
    endurance: DEFAULT_ATTRIBUTE,
    intelligence: DEFAULT_ATTRIBUTE,
    perception: DEFAULT_ATTRIBUTE,
    presence: DEFAULT_ATTRIBUTE,
  };
}

/** Seed the small starter skill list from attributes. */
export function seedSkills(attributes: Attributes): SkillState[] {
  const skills: SkillState[] = (Object.keys(PRIMARY_SKILL_BY_ATTRIBUTE) as AttributeName[]).map(
    (attr) => {
      const name = PRIMARY_SKILL_BY_ATTRIBUTE[attr];
      const level = seedLevelFor(attributes[attr]);
      const xp = level * 100;
      return { name, level, xp };
    },
  );
  skills.sort((a, b) => a.name.localeCompare(b.name));
  return skills;
}

export function attributeLabel(attr: AttributeName): string {
  return attr.charAt(0).toUpperCase() + attr.slice(1);
}