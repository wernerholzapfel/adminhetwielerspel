import { describe, expect, it } from 'vitest';
import { countryName } from './flag';

describe('countryName', () => {
  it('geeft de Nederlandse landnaam bij een ISO-code', () => {
    expect(countryName('nl')).toBe('Nederland');
    expect(countryName('BE')).toBe('België');
    expect(countryName('si')).toBe('Slovenië');
  });

  it('valt terug op de code of een lege string', () => {
    expect(countryName(null)).toBe('');
    expect(countryName('xq')).toBe('XQ');
  });
});
