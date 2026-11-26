import React, { useCallback, useEffect, useState } from 'react';
import BookshelfCurved from './BookshelfCurved.jsx';
import OpenSketchbook from './OpenSketchbook.jsx';

export default function ArtGallery({ books }) {
  const [browseIndex, setBrowseIndex] = useState(0);
  const [selectedBook, setSelectedBook] = useState(null);
  const [isOpen, setIsOpen] = useState(false);
  const [animateCoverOpen, setAnimateCoverOpen] = useState(false);
  const [isReturningFromOpen, setIsReturningFromOpen] = useState(false);

  useEffect(() => {
    if (!books.length) return;
    const params = new URLSearchParams(window.location.search);
    const bookId = params.get('book');
    const openParam = params.get('open');
    if (!bookId && !openParam) return;

    const index = Math.max(0, books.findIndex((book) => book.id === bookId));
    setSelectedBook(books[index]);
    setBrowseIndex(index);
    setIsOpen(openParam === '1' || openParam === 'true');
  }, [books]);

  function selectBook(book) {
    setSelectedBook(book);
    const index = books.findIndex((entry) => entry.id === book.id);
    if (index !== -1) setBrowseIndex(index);
  }

  function deselectBook() {
    setSelectedBook(null);
    setIsOpen(false);
    setAnimateCoverOpen(false);
    setIsReturningFromOpen(false);
  }

  function openBook(book, { animateCoverOpen = false } = {}) {
    setSelectedBook(book);
    setAnimateCoverOpen(animateCoverOpen);
    setIsReturningFromOpen(false);
    setIsOpen(true);
  }

  function closeBook() {
    setIsOpen(false);
    setAnimateCoverOpen(false);
    setIsReturningFromOpen(true);
  }

  const finishReturn = useCallback(() => setIsReturningFromOpen(false), []);

  if (!books.length) {
    return <p className="rounded bg-[#144833] px-5 py-3 text-xl">No sketchbooks yet.</p>;
  }

  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden pointer-events-none">
      <BookshelfCurved
        books={books}
        activeIndex={browseIndex}
        selectedBook={selectedBook}
        onSelectBook={selectBook}
        onDeselectBook={deselectBook}
        onOpenBook={openBook}
        onBrowseIndexChange={setBrowseIndex}
        isReturningFromOpen={isReturningFromOpen}
        onReturnComplete={finishReturn}
        isOpen={isOpen}
      />
      {isOpen && selectedBook && (
        <OpenSketchbook book={selectedBook} animateCoverOpen={animateCoverOpen} onClose={closeBook} />
      )}
    </div>
  );
}
