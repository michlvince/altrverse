import type { WorldRepository } from '@altrverse/engine';
import type { ActorView, ExitView, RoomView } from '../transport/dto.js';
import type { PresenceService } from './presence.js';

/**
 * Assembles the compact room snapshot for the wire. Reads world state through
 * the repository port and overlays live presence. No rules live here.
 */
export class WorldView {
  constructor(
    private readonly repo: WorldRepository,
    private readonly presence: PresenceService,
  ) {}

  async buildRoom(locationId: string, excludeCharacterId?: string): Promise<RoomView> {
    const [location, npcs, characters] = await Promise.all([
      this.repo.getLocation(locationId),
      this.repo.listNpcsAt(locationId),
      this.repo.listCharactersAt(locationId),
    ]);

    const onlineIds = new Set(this.presence.onlineAt(locationId).map((e) => e.characterId));

    const actors: ActorView[] = [];
    for (const npc of npcs) {
      actors.push({ id: npc.id, kind: 'npc', name: npc.name, title: npc.title, tier: npc.tier });
    }
    for (const c of characters) {
      if (c.id === excludeCharacterId) continue;
      actors.push({
        id: c.id,
        kind: 'player',
        name: c.name,
        title: null,
        online: onlineIds.has(c.id),
      });
    }

    const exits: ExitView[] = (location?.exits ?? []).map((e) => ({
      direction: e.direction,
      to: e.toName,
      toLocationId: e.toLocationId,
    }));

    return {
      location: location
        ? { id: location.id, name: location.name, kind: location.kind, description: location.description }
        : { id: locationId, name: 'Nowhere', kind: 'void', description: 'This place does not exist.' },
      actors,
      exits,
    };
  }
}