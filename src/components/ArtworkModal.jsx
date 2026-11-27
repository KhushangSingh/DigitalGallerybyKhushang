import React, { useEffect } from 'react';

/**
 * ArtworkModal Component
 * 
 * High-resolution inspection lightbox for fine art plates.
 * Provides detailed curatorial notes, dimensions, and navigation.
 */

export default function ArtworkModal({ artwork, onClose, onNext, onPrev, hasNext, hasPrev }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && hasNext && onNext) onNext();
      if (e.key === 'ArrowLeft' && hasPrev && onPrev) onPrev();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose, onNext, onPrev, hasNext, hasPrev]);

  if (!artwork) return null;

  return (
    <div 
      className="fixed inset-0 z-60 flex items-center justify-center p-4 sm:p-8 bg-black/85 backdrop-blur-xl cursor-pointer select-none animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div 
        className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-xl bg-[#144833] border-3 border-black p-6 sm:p-10 shadow-[8px_8px_0px_#000] flex flex-col md:flex-row gap-8 items-center cursor-default text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 sm:top-6 sm:right-6 px-3.5 py-1 rounded bg-[#FF2E93] text-white hover:bg-[#FFEE32] hover:text-[#121814] border-2 border-black shadow-[2px_2px_0px_#000] font-['Mouse_Memoirs'] text-base uppercase tracking-wider transition-colors cursor-pointer"
          type="button" aria-label="Close artwork"
        >
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" /></svg>
        </button>

        {/* Left Column: Visual Artwork Frame */}
        <div className="w-full md:w-3/5 aspect-[3/2] sm:aspect-[4/3] md:aspect-[3/2] rounded-lg bg-black/40 border-2 border-black flex items-center justify-center p-4 overflow-hidden shadow-inner relative group">
          <img 
            src={artwork.image} 
            alt={artwork.title}
            className="w-full h-full object-contain rounded pointer-events-none"
          />
        </div>

        {/* Right Column: Narrative & Archival Details */}
        <div className="w-full md:w-2/5 flex flex-col justify-between self-stretch py-2">
          <div>
            <span className="px-2.5 py-0.5 rounded bg-[#FFEE32] text-[#121814] border border-black shadow-[2px_2px_0px_#000] text-xs font-['Mouse_Memoirs'] uppercase tracking-wider inline-block mb-3">
              ★ RAW STUDY · {artwork.year}
            </span>

            <h2 
              className="text-3xl sm:text-4xl font-normal tracking-wide text-white leading-tight mb-2 font-['Mouse_Memoirs'] drop-shadow-[2px_2px_0px_#000]"
            >
              {artwork.title}
            </h2>

            <span className="text-base font-body text-[#C5FAD5] italic block mb-3 border-b border-[#4EA87A]/40 pb-2">
              {artwork.artist}
            </span>

            {artwork.notes && (
              <div className="mt-3">
                <span className="text-xs font-['Mouse_Memoirs'] uppercase tracking-wider text-[#FFEE32] block mb-1">
                  SKETCHBOOK LOG
                </span>
                <p className="text-base sm:text-lg font-body leading-relaxed text-[#F0FBF4]">
                  {artwork.notes}
                </p>
              </div>
            )}
          </div>

          {/* Modal Footer Controls */}
          <div className="flex items-center justify-between pt-5 mt-4 border-t border-[#4EA87A]/40">
            <button
              onClick={onPrev}
              disabled={!hasPrev}
              className={`flex items-center gap-1.5 px-3.5 py-1 rounded bg-[#FFEE32] text-[#121814] hover:bg-[#00F0FF] border-2 border-black shadow-[2px_2px_0px_#000] font-['Mouse_Memoirs'] text-base uppercase tracking-wider transition-all cursor-pointer ${
                !hasPrev ? 'opacity-30 cursor-not-allowed pointer-events-none' : ''
              }`}
            >
              <span>←</span>
              <span>PREV</span>
            </button>

            <span className="text-sm font-body text-[#C5FAD5] italic">
              Use arrow keys
            </span>

            <button
              onClick={onNext}
              disabled={!hasNext}
              className={`flex items-center gap-1.5 px-3.5 py-1 rounded bg-[#FFEE32] text-[#121814] hover:bg-[#00F0FF] border-2 border-black shadow-[2px_2px_0px_#000] font-['Mouse_Memoirs'] text-base uppercase tracking-wider transition-all cursor-pointer ${
                !hasNext ? 'opacity-30 cursor-not-allowed pointer-events-none' : ''
              }`}
            >
              <span>NEXT</span>
              <span>→</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
