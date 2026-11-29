import { describe, expect, it } from 'vitest';
import { SITE_NAME, SITE_TITLE_TEMPLATE, SITE_URL } from '@config/site_metadata';

describe('site metadata config', () => {
  it('has a name and a title template containing %s', () => {
    expect(SITE_NAME.length).toBeGreaterThan(0);
    expect(SITE_TITLE_TEMPLATE).toContain('%s');
  });

  it('has an absolute site URL', () => {
    expect(() => new URL(SITE_URL)).not.toThrow();
  });
});
