import React, { useEffect, useRef, useState } from 'react';
import { BOOK_ASPECT, PAGE_WIDTH, PAGE_HEIGHT, coverTextColors } from '../utils/bookDimensions.js';
import { DEFAULT_PAGE_FRAME, getPageImageLayout } from '../utils/pageImageFrame.js';

const secondaryButton = 'studio-button';
const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

function useImageUrl(image) {
  const [blobUrl, setBlobUrl] = useState('');
  useEffect(() => {
    if (!(image instanceof Blob)) return;
    const url = URL.createObjectURL(image);
    setBlobUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  return typeof image === 'string' ? image : blobUrl;
}

function artworkStyle(layout) {
  if (!layout) return { visibility: 'hidden' };
  return {
    left: layout.centerX / PAGE_WIDTH * 100 + '%',
    top: layout.centerY / PAGE_HEIGHT * 100 + '%',
    width: layout.drawWidth / PAGE_WIDTH * 100 + '%',
    height: layout.drawHeight / PAGE_HEIGHT * 100 + '%',
    transform: 'translate(-50%, -50%) rotate(' + layout.frame.rotation + 'deg)',
  };
}

function fit(size, frame) {
  return size && getPageImageLayout(PAGE_WIDTH, PAGE_HEIGHT, size.width, size.height, frame);
}

function readSize(event) {
  return { width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight };
}

function FacingPage({ page, color, title }) {
  const src = useImageUrl(page?.image);
  const [size, setSize] = useState(null);
  return (
    <div className="relative flex w-1/2 shrink-0 items-center justify-center overflow-hidden px-2 text-center text-sm"
      style={{ aspectRatio: BOOK_ASPECT, backgroundColor: page ? '#fff' : color, color: coverTextColors(color).primary }} aria-hidden="true">
      {src ? (
        <img src={src} alt="" draggable={false} onLoad={(event) => setSize(readSize(event))}
          className="pointer-events-none absolute max-w-none" style={artworkStyle(fit(size, page.frame))} />
      ) : title}
    </div>
  );
}

export default function PageImageEditor({ book, page, onApply, onDismiss }) {
  const dialog = useRef(null);
  const pointer = useRef(null);
  const imageUrl = useImageUrl(page.image);
  const [size, setSize] = useState(null);
  const [failed, setFailed] = useState(false);
  const [description, setDescription] = useState(page.description || '');
  const [frame, setFrame] = useState(page.frame || DEFAULT_PAGE_FRAME);

  const index = book.pages.findIndex((item) => item.id === page.id);
  const isLeft = index % 2 === 1;
  const facing = book.pages[index + (isLeft ? 1 : -1)];
  const layout = fit(size, frame);

  useEffect(() => { dialog.current.showModal(); }, []);

  function updateFrame(next) {
    if (size) setFrame(fit(size, next).frame);
  }

  function startDrag(event) {
    if (!layout || !event.isPrimary || event.button !== 0) return;
    const { width, height } = event.currentTarget.getBoundingClientRect();
    pointer.current = { id: event.pointerId, x: event.clientX, y: event.clientY, width, height, frame: layout.frame };
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function drag(event) {
    const start = pointer.current;
    if (!start || start.id !== event.pointerId) return;
    updateFrame({
      ...start.frame,
      x: start.frame.x + (event.clientX - start.x) / start.width,
      y: start.frame.y + (event.clientY - start.y) / start.height,
    });
  }

  function moveWithKeys(event) {
    const direction = arrows[event.key];
    if (!direction || !layout) return;
    event.preventDefault();
    const step = event.shiftKey ? 0.1 : 0.02;
    updateFrame({ ...layout.frame, x: layout.frame.x + direction[0] * step, y: layout.frame.y + direction[1] * step });
  }

  function apply(event) {
    event.preventDefault();
    onApply(layout?.frame || frame, description.trim());
    dialog.current.close();
  }

  const neighbor = <FacingPage page={facing} color={book.spineColor || '#134630'} title={index === 0 ? book.title : 'End of Sketchbook'} />;

  return (
    <dialog ref={dialog} aria-labelledby="page-image-editor-title" onClose={onDismiss} onKeyDown={(event) => event.stopPropagation()}
      className="pointer-events-auto fixed inset-0 m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-4xl touch-pan-y overflow-y-auto overscroll-contain rounded-xl border-2 border-black gallery-paper p-0 shadow-[6px_6px_0_#070e0a] backdrop:bg-black/65">
      <form onSubmit={apply}>
        <header className="flex items-center justify-between gap-3 border-b border-[#cadbd2] px-4 py-3 sm:px-6">
          <div>
            <h2 id="page-image-editor-title" className="text-3xl">Edit Page Image</h2>
            <p className="text-base gallery-muted">Page {index + 1} · {isLeft ? 'Left' : 'Right'}</p>
          </div>
          <button type="button" onClick={() => dialog.current.close()} className={secondaryButton}>Cancel</button>
        </header>
        <div className="grid items-center gap-6 px-4 py-5 md:grid-cols-[1.7fr_1fr] md:px-6">
          <div className="mx-auto flex w-full max-w-lg items-center shadow-[0_6px_20px_#080e0b]">
            {!isLeft && neighbor}
            <div role="group" aria-label="Page preview" aria-describedby="page-image-drag-help" tabIndex={0}
              style={{ aspectRatio: BOOK_ASPECT }} onPointerDown={startDrag} onPointerMove={drag}
              onLostPointerCapture={() => { pointer.current = null; }} onPointerCancel={() => { pointer.current = null; }}
              onKeyDown={moveWithKeys}
              className="relative w-1/2 shrink-0 touch-none cursor-grab select-none overflow-hidden bg-white ring-2 ring-inset ring-[#FFEE32] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FFEE32] active:cursor-grabbing">
              {imageUrl && <img src={imageUrl} alt="" draggable={false} onLoad={(event) => setSize(readSize(event))}
                onError={() => setFailed(true)} className="pointer-events-none absolute max-w-none" style={artworkStyle(layout)} />}
              <div className="pointer-events-none absolute inset-0 ring-2 ring-inset ring-[#FFEE32]" aria-hidden="true"></div>
            </div>
            {isLeft && neighbor}
          </div>
          <div className="space-y-4">
            <p id="page-image-drag-help" className="text-base gallery-muted">Drag on the outlined page or focus it and use the arrow keys.</p>
            {failed && <p role="alert" className="studio-error">This image could not be opened.</p>}
            <label className="block">
              <span className="flex items-center justify-between text-lg"><span>Zoom</span><span>{Math.round((layout?.frame.zoom ?? 1) * 100)}%</span></span>
              <input type="range" min="100" max="400" step="1" aria-label="Zoom"
                value={Math.round((layout?.frame.zoom ?? 1) * 100)} disabled={!layout}
                onChange={(event) => updateFrame({ ...layout.frame, zoom: event.currentTarget.valueAsNumber / 100 })}
                className="block min-h-8 w-full cursor-pointer accent-[#FFEE32]" />
            </label>
            <label className="block">
              <span className="flex items-center justify-between text-lg"><span>Rotation</span><span>{layout?.frame.rotation ?? 0}&deg;</span></span>
              <input type="range" min="-180" max="180" step="1" aria-label="Rotation"
                value={layout?.frame.rotation ?? 0} disabled={!layout}
                onChange={(event) => updateFrame({ ...layout.frame, rotation: event.currentTarget.valueAsNumber })}
                className="block min-h-8 w-full cursor-pointer accent-[#FFEE32]" />
            </label>
            <label className="block text-lg">
              Artwork description
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500}
                rows={3} className="gallery-field mt-1 block w-full px-2 py-1"
                placeholder="Describe the artwork for someone who cannot see it." />
            </label>
            <button type="button" onClick={() => setFrame(DEFAULT_PAGE_FRAME)} className={secondaryButton}>Reset Framing</button>
          </div>
        </div>
        <footer className="flex justify-end border-t border-[#cadbd2] px-4 py-3 sm:px-6">
          <button type="submit" className="min-h-10 cursor-pointer rounded border-2 border-black bg-[#FFEE32] px-4 text-lg text-[#121814] shadow-[2px_2px_0_#000] hover:bg-[#C5FAD5] disabled:opacity-50">Apply</button>
        </footer>
      </form>
    </dialog>
  );
}
