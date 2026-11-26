import { BOOKS } from './books.js';
import { webpArtworkUrl } from '../../scripts/artwork-webp.mjs';

const profile = { name: 'Khushang Singh', description: '', theme: 'light', tabletop: 'green' };

export function legacyGallery() {
  return {
    profile: { ...profile },
    books: BOOKS.map((book) => ({
      ...book,
      visible: true,
      cover: { ...book.cover, image: webpArtworkUrl(book.cover.image) },
      pages: book.pages.map((page) => ({ ...page, image: webpArtworkUrl(page.image) })),
    })),
  };
}
