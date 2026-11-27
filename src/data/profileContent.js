import { BOOKS } from './books.js';

const profile = { name: 'Khushang Singh', description: '', theme: 'light', tabletop: 'green' };

export function legacyGallery() {
  return {
    profile: { ...profile },
    books: BOOKS.map((book) => ({
      ...book,
      visible: true,
    })),
  };
}
