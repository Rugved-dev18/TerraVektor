import { describe, expect, it } from 'vitest';
import { escapeHtml } from './escapeHtml';

describe('escapeHtml', () => {
  it('escapes all HTML-sensitive characters', () => {
    expect(escapeHtml(`A & B < C > D "quoted" 'text'`))
      .toBe('A &amp; B &lt; C &gt; D &quot;quoted&quot; &#39;text&#39;');
  });

  it('renders markup-like marker data as literal text', () => {
    expect(escapeHtml('<script>example</script>')).toBe('&lt;script&gt;example&lt;/script&gt;');
    expect(escapeHtml('&lt;b&gt;')).toBe('&amp;lt;b&amp;gt;');
  });

  it('preserves ordinary names, Unicode, and empty strings', () => {
    expect(escapeHtml('New Delhi — दिल्ली')).toBe('New Delhi — दिल्ली');
    expect(escapeHtml('')).toBe('');
  });
});
