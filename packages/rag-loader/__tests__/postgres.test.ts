import { hashContent } from '../src/postgres';

describe('PostgreSQL Utilities', () => {
  describe('hashContent', () => {
    it('should generate sha256 hash with prefix', () => {
      const hash = hashContent('test content');
      expect(hash).toMatch(/^sha256:[a-f0-9]{16}$/);
    });

    it('should generate consistent hashes for same content', () => {
      const hash1 = hashContent('test content');
      const hash2 = hashContent('test content');
      expect(hash1).toBe(hash2);
    });

    it('should generate different hashes for different content', () => {
      const hash1 = hashContent('content 1');
      const hash2 = hashContent('content 2');
      expect(hash1).not.toBe(hash2);
    });
  });
});
