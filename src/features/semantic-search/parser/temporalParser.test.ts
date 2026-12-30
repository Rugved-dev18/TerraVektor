/**
 * Focused tests for temporal parsing
 * Tests that temporal ranges are parsed independently of geocoding
 */

import { describe, it, expect } from 'vitest';
import { parseTemporal } from './temporalParser';

describe('Temporal Parser - Independent Parsing', () => {
  it.each([
    ['February 2023', '2023-02-28'],
    ['February 2024', '2024-02-29'],
    ['April 2024', '2024-04-30'],
    ['October 2024', '2024-10-31'],
    ['December 2024', '2024-12-31'],
  ])('includes the last day of %s', (end, expected) => {
    const result = parseTemporal(`between January 2023 and ${end}`);
    expect(result.startDate).toBe('2023-01-01');
    expect(result.endDate).toBe(expected);
  });

  it('should parse "between May 2024 and March 2025" correctly', () => {
    const result = parseTemporal('between May 2024 and March 2025');

    expect(result.startDate).toBe('2024-05-01');
    expect(result.endDate).toBe('2025-03-31');
    expect(result.confidence).toBe(1.0);
    expect(result.isAmbiguous).toBe(false);
  });

  it('should parse "from January 2024 to January 2026" correctly', () => {
    const result = parseTemporal('from January 2024 to January 2026');

    expect(result.startDate).toBe('2024-01-01');
    expect(result.endDate).toBe('2026-01-31');
    expect(result.confidence).toBe(1.0);
    expect(result.isAmbiguous).toBe(false);
  });

  it('should parse "March 2024 through March 2026" correctly', () => {
    const result = parseTemporal('March 2024 through March 2026');

    expect(result.startDate).toBe('2024-03-01');
    expect(result.endDate).toBe('2026-03-31');
    expect(result.confidence).toBe(0.95);
    expect(result.isAmbiguous).toBe(false);
  });

  it('should handle ambiguous temporal terms correctly', () => {
    const result = parseTemporal('recently');

    expect(result.startDate).toBeNull();
    expect(result.endDate).toBeNull();
    expect(result.isAmbiguous).toBe(true);
    expect(result.ambiguousReason).toContain('recently');
  });

  it('should return null for both dates when not found', () => {
    const result = parseTemporal('satellite imagery changes');

    expect(result.startDate).toBeNull();
    expect(result.endDate).toBeNull();
    expect(result.confidence).toBe(0.0);
    expect(result.isAmbiguous).toBe(false);
  });

  it('should parse single date as incomplete', () => {
    const result = parseTemporal('May 2024');

    expect(result.startDate).toBe('2024-05-01');
    expect(result.endDate).toBeNull();
    expect(result.confidence).toBe(0.5);
    expect(result.isAmbiguous).toBe(false);
  });

  it('should reject year-only ranges as ambiguous', () => {
    const result = parseTemporal('2024 to 2026');

    expect(result.startDate).toBeNull();
    expect(result.endDate).toBeNull();
    expect(result.isAmbiguous).toBe(true);
    expect(result.ambiguousReason).toContain('Year-only');
  });

  it('should parse temporal range independently of location', () => {
    // This is the key test: temporal parsing should work even with location text
    const result = parseTemporal('Show New construction around Mumbai between May 2024 and March 2025');

    expect(result.startDate).toBe('2024-05-01');
    expect(result.endDate).toBe('2025-03-31');
    expect(result.confidence).toBe(1.0);
    expect(result.isAmbiguous).toBe(false);
  });

  it('should handle case-insensitive month names', () => {
    const result = parseTemporal('BETWEEN MAY 2024 AND MARCH 2025');

    expect(result.startDate).toBe('2024-05-01');
    expect(result.endDate).toBe('2025-03-31');
  });

  it('should handle abbreviated month names', () => {
    const result = parseTemporal('between Jan 2024 and Mar 2025');

    expect(result.startDate).toBe('2024-01-01');
    expect(result.endDate).toBe('2025-03-31');
  });
});
