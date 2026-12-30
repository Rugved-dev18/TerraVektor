import { describe, expect, it } from 'vitest';
import { BoundedCache } from './bounded-cache';

describe('BoundedCache', () => {
  it('evicts least-recently-used entries and bounds 500 unique preview records', () => {
    const cache = new BoundedCache<string, Buffer>(50, 1000, () => 0);
    for (let i = 0; i < 500; i++) {
      cache.set(String(i), Buffer.alloc(1024));
      expect(cache.size).toBeLessThanOrEqual(50);
    }
    expect(cache.get('0')).toBeUndefined();
    expect(cache.get('450')).toBeDefined();
    cache.set('new', Buffer.alloc(1024));
    expect(cache.get('450')).toBeDefined();
    expect(cache.get('451')).toBeUndefined();
    expect([...cache.values()].reduce((n, buffer) => n + buffer.byteLength, 0)).toBe(50 * 1024);
  });

  it('expires entries at insertion TTL, including on fallback iteration', () => {
    let now = 0;
    const cache = new BoundedCache<string, number>(2, 100, () => now);
    cache.set('a', 1);
    now = 80;
    expect(cache.get('a')).toBe(1);
    now = 100;
    expect([...cache.entries()]).toEqual([]);
    expect(cache.has('a')).toBe(false);
    cache.set('a', 2);
    expect(cache.get('a')).toBe(2);
  });

  it('keeps one canonical analysis with a lookup alias and evicts both', () => {
    const cache = new BoundedCache<string, object>(2, 100, () => 0);
    const value = { id: 'id1' };
    cache.set('id1', value, 'query1');
    expect(cache.get('query1')).toBe(value);
    expect(cache.get('id1')).toBe(value);
    expect([...cache.values()]).toEqual([value]);
    cache.set('id2', {}, 'query2');
    cache.set('id3', {}, 'query3');
    expect(cache.get('query1')).toBeUndefined();
    expect(cache.get('id1')).toBeUndefined();
    expect(cache.size).toBe(2);
  });

  it('does not erase a newer replacement alias when an old analysis is evicted', () => {
    const cache = new BoundedCache<string, number>(2, 100, () => 0);
    cache.set('old', 1, 'query');
    cache.set('new', 2, 'query');
    cache.set('other', 3);
    expect(cache.get('old')).toBeUndefined();
    expect(cache.get('query')).toBe(2);
    expect(cache.size).toBe(2);
  });
});
