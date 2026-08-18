/**
 * ALTRVERSE: WORLD ONE — the canonical content seed.
 *
 * One town (Aldermere) across five districts, ~13 places that support the MVP
 * systems, and a handful of tiered NPCs. This is the SINGLE source of truth:
 * the server seeds SQLite from it, and the engine's in-memory test world uses
 * it verbatim.
 */

import type { NpcTier } from '../domain/types.js';

export interface LocationSeed {
  id: string;
  districtId: string;
  name: string;
  kind: string;
  description: string;
  perceptionHint?: string;
}

export interface ExitSeed {
  from: string;
  to: string;
  direction: string;
}

export interface NpcSeed {
  id: string;
  locationId: string;
  name: string;
  title: string | null;
  tier: NpcTier;
  description: string | null;
  personality: string | null;
}

export interface WorldSeed {
  world: {
    id: string;
    name: string;
    regionId: string;
    townId: string;
    startingLocationId: string;
  };
  regions: { id: string; name: string }[];
  towns: { id: string; regionId: string; name: string; description: string }[];
  districts: { id: string; townId: string; name: string; description: string }[];
  locations: LocationSeed[];
  exits: ExitSeed[];
  npcs: NpcSeed[];
}

export const WORLD_ONE_ID = 'world_one';

export const worldOne: WorldSeed = {
  world: {
    id: WORLD_ONE_ID,
    name: 'Aldermere',
    regionId: 'reg_westmarch',
    townId: 'town_aldermere',
    startingLocationId: 'loc_tavern',
  },
  regions: [{ id: 'reg_westmarch', name: 'The Westmarch' }],
  towns: [
    {
      id: 'town_aldermere',
      regionId: 'reg_westmarch',
      name: 'Aldermere',
      description:
        'A walled market town grown fat on grain and gossip. Its true currency is reputation.',
    },
  ],
  districts: [
    {
      id: 'dist_market',
      townId: 'town_aldermere',
      name: 'Market District',
      description: 'Stalls, noise, and open purses. The town makes its money here.',
    },
    {
      id: 'dist_residential',
      townId: 'town_aldermere',
      name: 'Residential District',
      description: 'Close-packed homes where private faces are worn.',
    },
    {
      id: 'dist_noble',
      townId: 'town_aldermere',
      name: 'Noble & Government District',
      description: 'The white-plaster halls where Aldermere is governed.',
    },
    {
      id: 'dist_industrial',
      townId: 'town_aldermere',
      name: 'Industrial District',
      description: 'Forge, tannery, and warehouse stink honest work.',
    },
    {
      id: 'dist_outskirts',
      townId: 'town_aldermere',
      name: 'Outskirts & Wilderness',
      description: 'Beyond the gate: fields, woods, and the open road.',
    },
  ],
  locations: [
    {
      id: 'loc_tavern',
      districtId: 'dist_market',
      name: 'The Resting Bull Tavern',
      kind: 'tavern',
      description:
        'Woodsmoke, spilled ale, and low talk. The Resting Bull is where Aldermere goes to hear what happened and pretend it did not.',
      perceptionHint: 'From the corner, the innkeeper\'s eyes rarely leave the door.',
    },
    {
      id: 'loc_town_square',
      districtId: 'dist_market',
      name: 'The Square of Aldermere',
      kind: 'town_square',
      description:
        'Cobbles worn smooth by a thousand errands. Every price, promise, and grudge in the town eventually passes through the Square.',
    },
    {
      id: 'loc_market_stalls',
      districtId: 'dist_market',
      name: 'The Market Stalls',
      kind: 'market',
      description:
        'Grain, salt, cloth, and rumor, heaped on trestle tables. Vendors watch the crowd the way hawks watch field mice.',
    },
    {
      id: 'loc_blacksmith',
      districtId: 'dist_industrial',
      name: "Garen's Smithy",
      kind: 'smithy',
      description:
        'A furnace roar and the ring of iron. Garen works here until the forge drowns out the world.',
    },
    {
      id: 'loc_workshop',
      districtId: 'dist_industrial',
      name: 'The Tinkers\' Workshop',
      kind: 'workshop',
      description:
        'Gears, scrap, and clever tools. The tinkers will fix what the smith will not.',
    },
    {
      id: 'loc_warehouse',
      districtId: 'dist_industrial',
      name: "The Merchant's Warehouse",
      kind: 'warehouse',
      description:
        'Bolted doors and closed ledgers. More of Aldermere is decided here than in any courtroom.',
    },
    {
      id: 'loc_tannery',
      districtId: 'dist_industrial',
      name: "The Tanner's Wharf",
      kind: 'tannery',
      description:
        'A sharp, honest stink of lime and hide. Work here is done early in the mornings.',
    },
    {
      id: 'loc_town_hall',
      districtId: 'dist_noble',
      name: 'Aldermere Town Hall',
      kind: 'hall',
      description:
        'A long hall with a high desk, where the Mayor hears complaints, pleas, and tired excuses.',
      perceptionHint: 'A tax ledger lies open beneath a wax candle on the clerk\'s desk.',
    },
    {
      id: 'loc_guard_post',
      districtId: 'dist_noble',
      name: 'The Town Guard Barracks',
      kind: 'guard_post',
      description:
        'Racks of halberds and a wooden sign of orders. The Watch keep the town honest and the honest watched.',
    },
    {
      id: 'loc_common_homes',
      districtId: 'dist_residential',
      name: 'Common Terrace',
      kind: 'homes',
      description:
        'A row of shuttered houses sharing one long doorstep. What happens behind those doors stays behind them.',
    },
    {
      id: 'loc_east_gate',
      districtId: 'dist_outskirts',
      name: 'The East Gate Road',
      kind: 'gate',
      description:
        'The town gate standing open before the fields and the road out. Goodbyes are said here, and debts too.',
    },
    {
      id: 'loc_forest_road',
      districtId: 'dist_outskirts',
      name: 'The Old Forest Road',
      kind: 'forest_road',
      description:
        'A rutted road cutting between ancient trees. Quiet in the way that makes a person check their purse and their steps.',
    },
    {
      id: 'loc_mill_farm',
      districtId: 'dist_outskirts',
      name: "Miller's Field",
      kind: 'farm',
      description:
        'Long furrows of barley and a water mill turning in the stream. Aldermere eats because this field does its work.',
    },
  ],
  exits: [
    { from: 'loc_tavern', to: 'loc_town_square', direction: 'south' },
    { from: 'loc_town_square', to: 'loc_tavern', direction: 'north' },
    { from: 'loc_town_square', to: 'loc_market_stalls', direction: 'east' },
    { from: 'loc_market_stalls', to: 'loc_town_square', direction: 'west' },
    { from: 'loc_town_square', to: 'loc_guard_post', direction: 'south' },
    { from: 'loc_guard_post', to: 'loc_town_square', direction: 'north' },
    { from: 'loc_town_square', to: 'loc_town_hall', direction: 'west' },
    { from: 'loc_town_hall', to: 'loc_town_square', direction: 'east' },
    { from: 'loc_market_stalls', to: 'loc_warehouse', direction: 'north' },
    { from: 'loc_warehouse', to: 'loc_market_stalls', direction: 'south' },
    { from: 'loc_market_stalls', to: 'loc_blacksmith', direction: 'east' },
    { from: 'loc_blacksmith', to: 'loc_market_stalls', direction: 'west' },
    { from: 'loc_blacksmith', to: 'loc_workshop', direction: 'north' },
    { from: 'loc_workshop', to: 'loc_blacksmith', direction: 'south' },
    { from: 'loc_warehouse', to: 'loc_tannery', direction: 'west' },
    { from: 'loc_tannery', to: 'loc_warehouse', direction: 'east' },
    { from: 'loc_town_square', to: 'loc_common_homes', direction: 'northeast' },
    { from: 'loc_common_homes', to: 'loc_town_square', direction: 'southwest' },
    { from: 'loc_town_square', to: 'loc_east_gate', direction: 'east' },
    { from: 'loc_east_gate', to: 'loc_town_square', direction: 'west' },
    { from: 'loc_east_gate', to: 'loc_forest_road', direction: 'east' },
    { from: 'loc_forest_road', to: 'loc_east_gate', direction: 'west' },
    { from: 'loc_forest_road', to: 'loc_mill_farm', direction: 'north' },
    { from: 'loc_mill_farm', to: 'loc_forest_road', direction: 'south' },
  ],
  npcs: [
    {
      id: 'npc_bran',
      locationId: 'loc_tavern',
      name: 'Bran',
      title: 'Innkeeper',
      tier: 2,
      description: 'A heavy-knuckled man who towels a cup while he listens.',
      personality: 'Guarded, plain-spoken, slow to trust.',
    },
    {
      id: 'npc_mara',
      locationId: 'loc_tavern',
      name: 'Mara',
      title: 'Barmaid',
      tier: 1,
      description: 'Fast with a tray and faster with the news of the day.',
      personality: 'Cheerful, observant.',
    },
    {
      id: 'npc_elias',
      locationId: 'loc_market_stalls',
      name: 'Elias',
      title: 'Grain Merchant',
      tier: 1,
      description: 'Sifts his own wheat for weevils and his customers for honesty.',
      personality: 'Wary, precise.',
    },
    {
      id: 'npc_henna',
      locationId: 'loc_market_stalls',
      name: 'Henna',
      title: 'Spice Trader',
      tier: 1,
      description: 'Her laughter can be heard three stalls away, and its meaning never twice the same.',
      personality: 'Warm in public, sharp in trade.',
    },
    {
      id: 'npc_garen',
      locationId: 'loc_blacksmith',
      name: 'Garen',
      title: 'Blacksmith',
      tier: 1,
      description: 'A bellows of a man with a short temper and an honest book of work.',
      personality: 'Blunt, proud of craft.',
    },
    {
      id: 'npc_pettigrew',
      locationId: 'loc_town_square',
      name: 'Pettigrew',
      title: 'Town Crier',
      tier: 1,
      description: 'Bell in one hand, nose for trouble in the other.',
      personality: 'Loud, vain about his voice.',
    },
    {
      id: 'npc_aldric',
      locationId: 'loc_town_hall',
      name: 'Aldric',
      title: 'Mayor of Aldermere',
      tier: 2,
      description: 'A patient man whose smile never quite reaches his eyes.',
      personality: 'Measured, ambitious, cautious.',
    },
    {
      id: 'npc_brielle',
      locationId: 'loc_guard_post',
      name: 'Brielle',
      title: 'Captain of the Guard',
      tier: 2,
      description: 'Keeps her hand near her hilt and her doubt to herself.',
      personality: 'Disciplined, suspicious of newcomers.',
    },
    {
      id: 'npc_grover',
      locationId: 'loc_warehouse',
      name: 'Grover',
      title: 'Warehouseman',
      tier: 1,
      description: "Counts everything twice and trusts no one's arithmetic but his own.",
      personality: 'Dull, meticulous.',
    },
    {
      id: 'npc_old_tam',
      locationId: 'loc_mill_farm',
      name: 'Old Tam',
      title: 'Farmer',
      tier: 1,
      description: 'In his field before the criers are awake.',
      personality: 'Slow to speak, quick to remember.',
    },
  ],
};