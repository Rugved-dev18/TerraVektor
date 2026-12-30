// Bounded, insertion-timed TTL and least-recently-used eviction. Aliases
// reference a single record so analysis IDs and query keys share one budget.
export class BoundedCache<K, V> {
  private readonly entriesByKey = new Map<K, { value: V; expiresAt: number; alias?: K }>();
  private readonly aliases = new Map<K, K>();

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {
    if (!Number.isInteger(maxEntries) || maxEntries < 1 || !Number.isFinite(ttlMs) || ttlMs <= 0) {
      throw new RangeError('Cache bounds must be positive');
    }
  }

  private remove(key: K): void {
    const entry = this.entriesByKey.get(key);
    if (entry?.alias !== undefined && this.aliases.get(entry.alias) === key) {
      this.aliases.delete(entry.alias);
    }
    this.entriesByKey.delete(key);
  }

  private purge(): void {
    const time = this.now();
    for (const [key, entry] of this.entriesByKey) {
      if (entry.expiresAt <= time) this.remove(key);
    }
  }

  get size(): number {
    this.purge();
    return this.entriesByKey.size;
  }

  get(key: K): V | undefined {
    const canonical = this.aliases.get(key) ?? key;
    const entry = this.entriesByKey.get(canonical);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.remove(canonical);
      return undefined;
    }
    this.entriesByKey.delete(canonical);
    this.entriesByKey.set(canonical, entry);
    return entry.value;
  }

  has(key: K): boolean {
    return this.get(key) !== undefined;
  }

  set(key: K, value: V, alias?: K): void {
    this.purge();
    this.remove(key);
    if (alias !== undefined && alias !== key) {
      this.aliases.set(alias, key);
    }
    this.entriesByKey.set(key, {value, expiresAt: this.now() + this.ttlMs, alias});
    while (this.entriesByKey.size > this.maxEntries) {
      const oldest = this.entriesByKey.keys().next();
      if (!oldest.done) this.remove(oldest.value);
    }
  }

  *entries(): IterableIterator<[K, V]> {
    this.purge();
    for (const [key, entry] of this.entriesByKey) yield [key, entry.value];
  }

  *values(): IterableIterator<V> {
    for (const [, value] of this.entries()) yield value;
  }
}
