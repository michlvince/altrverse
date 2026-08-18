export interface PresenceEntry {
  socketId: string;
  playerId: string;
  characterId: string;
  name: string;
  locationId: string;
}

/**
 * Tracks which connected socket acts as which character, and which characters
 * are present (online) in each location. The server remains authoritative:
 * presence only mirrors what the engine has already validated.
 */
export class PresenceService {
  private bySocket = new Map<string, PresenceEntry>();
  private byLocation = new Map<string, Map<string, PresenceEntry>>();

  assign(entry: PresenceEntry): void {
    this.bySocket.set(entry.socketId, entry);
    this.addToLocation(entry);
  }

  move(socketId: string, locationId: string): void {
    const entry = this.bySocket.get(socketId);
    if (!entry) return;
    this.removeFromLocation(entry);
    entry.locationId = locationId;
    this.addToLocation(entry);
  }

  remove(socketId: string): PresenceEntry | undefined {
    const entry = this.bySocket.get(socketId);
    if (!entry) return undefined;
    this.bySocket.delete(socketId);
    this.removeFromLocation(entry);
    return entry;
  }

  get(socketId: string): PresenceEntry | undefined {
    return this.bySocket.get(socketId);
  }

  onlineAt(locationId: string): PresenceEntry[] {
    return [...(this.byLocation.get(locationId)?.values() ?? [])];
  }

  private addToLocation(entry: PresenceEntry): void {
    if (!this.byLocation.has(entry.locationId)) {
      this.byLocation.set(entry.locationId, new Map());
    }
    this.byLocation.get(entry.locationId)!.set(entry.characterId, entry);
  }

  private removeFromLocation(entry: PresenceEntry): void {
    const bucket = this.byLocation.get(entry.locationId);
    if (!bucket) return;
    bucket.delete(entry.characterId);
    if (bucket.size === 0) this.byLocation.delete(entry.locationId);
  }
}