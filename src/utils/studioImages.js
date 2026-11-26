export function studioImage(src) {
  return typeof src === 'string' && src.startsWith('/media/') ? '/studio' + src : src;
}

export function galleryBooks(content, preview = false) {
  return content.books.filter((book) => book.visible !== false).map((book, index) => ({
    ...book,
    artist: book.artist || content.profile.name,
    volume: 'Vol. ' + String(index + 1).padStart(2, '0'),
    artCount: book.pages.length + (book.pages.length === 1 ? ' Page' : ' Pages'),
    cover: { ...book.cover, image: preview ? studioImage(book.cover.image) : book.cover.image },
    pages: book.pages.map((page) => ({
      ...page, image: preview ? studioImage(page.image) : page.image,
    })),
  }));
}
