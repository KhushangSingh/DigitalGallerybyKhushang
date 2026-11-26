import React, { useState, useRef, useEffect, useCallback } from 'react';
import { playBookOpenSound, playPaperRustle } from '../utils/audio.js';
import { BOOK_ASPECT, COVER_SPINE_FRACTION, COVER_CORNER_FRACTION } from '../utils/bookDimensions.js';

/**
 * BookshelfCurved Component
 * 
 * Implements high-performance, responsive 3D physical bookshelf interaction:
 * 1. Pixel-perfect direct touch & mouse dragging (with pointer capture & momentum snapping).
 * 2. Two-finger trackpad horizontal/vertical swipe & mouse wheel scroll navigation.
 * 3. Smooth continuous animated transition:
 *    - Clicking any shelf book smoothly glides it from its shelf arc position to the 
 *      prominent intermediate position on the right side of the screen.
 *    - Left details panel smoothly glides in from below (translate-y + fade-in).
 *    - Non-selected books gracefully fade out and recede.
 *    - Reversible on [ESC] or clicking "← All Books".
 * 4. Clicking the closed book in intermediate state opens the 3D sketchbook.
 */

// Helper: compute a darker shade of any hex color
const getDarkerColor = (hex, factor = 0.55) => {
  if (!hex || !hex.startsWith('#')) return '#18120E';
  const c = hex.replace('#', '');
  const num = parseInt(c.length === 3 ? c.split('').map(x => x + x).join('') : c, 16);
  const r = Math.round(((num >> 16) & 255) * factor);
  const g = Math.round(((num >> 8) & 255) * factor);
  const b = Math.round((num & 255) * factor);
  return `rgb(${r}, ${g}, ${b})`;
};

export default function BookshelfCurved({ 
  books, 
  activeIndex, 
  selectedBook, 
  onSelectBook, 
  onDeselectBook, 
  onOpenBook,
  onBrowseIndexChange,
  isReturningFromOpen = false,
  onReturnComplete,
  isOpen = false
}) {
  const [dragOffset, setDragOffset] = useState(0); // Fractional book displacement
  const [isDragging, setIsDragging] = useState(false);
  const [windowWidth, setWindowWidth] = useState(() => 
    typeof window !== 'undefined' ? window.innerWidth : 1200
  );
  const [windowHeight, setWindowHeight] = useState(() => 
    typeof window !== 'undefined' ? window.innerHeight : 800
  );
  const [hasMounted, setHasMounted] = useState(false);
  const [openPhase, setOpenPhase] = useState(null); // 'centering' | null

  const containerRef = useRef(null);
  const shelfRef = useRef(null);
  const openTimeoutRef = useRef(null);
  const openCoverTimeoutRef = useRef(null);
  const isPointerDownRef = useRef(false);
  const isDraggingRef = useRef(false);
  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const dragStartTimeRef = useRef(0);
  const currentDragOffsetRef = useRef(0);
  const animFrameRef = useRef(null);
  const activePointerIdRef = useRef(null);
  const capturedElRef = useRef(null);

  // Wheel / 2-finger trackpad tracking
  const wheelAccumulatorRef = useRef(0);
  const wheelCooldownRef = useRef(false);
  const wheelDecayTimerRef = useRef(null);

  const activeBook = books[activeIndex] || books[0];
  const isDesktop = windowWidth >= 1024;

  // Track responsive viewport dimensions and prevent initial reload jumps
  useEffect(() => {
    setHasMounted(true);
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
      setWindowHeight(window.innerHeight);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Cleanup open animation timeouts
  useEffect(() => {
    return () => {
      if (openTimeoutRef.current) clearTimeout(openTimeoutRef.current);
      if (openCoverTimeoutRef.current) clearTimeout(openCoverTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (!selectedBook) {
      setOpenPhase(null);
      if (openTimeoutRef.current) clearTimeout(openTimeoutRef.current);
      if (openCoverTimeoutRef.current) clearTimeout(openCoverTimeoutRef.current);
    }
  }, [selectedBook]);

  // Smooth return animation when closing OpenSketchbook:
  // Starts with book at center (where cover closed), then smoothly glides back to intermediate right position
  useEffect(() => {
    if (isReturningFromOpen) {
      setOpenPhase('returning');
      const glideTimer = setTimeout(() => {
        setOpenPhase(null);
      }, 40);
      const finishTimer = setTimeout(() => {
        if (onReturnComplete) onReturnComplete();
      }, 650);
      return () => {
        clearTimeout(glideTimer);
        clearTimeout(finishTimer);
      };
    }
  }, [isReturningFromOpen, onReturnComplete]);

  // Responsive Book Sizing (Vertical portrait sketchbook ratio matching OpenSketchbook)
  const isMobile = windowWidth < 640;
  const isTablet = windowWidth >= 640 && windowWidth < 1024;
  
  const bookHeight = isMobile 
    ? Math.min(380, Math.round(windowHeight * 0.50))
    : Math.min(480, Math.round(windowHeight * 0.56));
  const bookWidth = Math.round(bookHeight * BOOK_ASPECT);
  const corner = Math.round(bookHeight * COVER_CORNER_FRACTION) + 'px';
  const frontRadius = '0 ' + corner + ' ' + corner + ' 0';
  const backRadius = corner + ' 0 0 ' + corner;
  const spacingX = isMobile ? Math.round(bookWidth * 0.88) : (isTablet ? Math.round(bookWidth * 0.78) : Math.round(bookWidth * 0.72));

  // =========================================================================
  // 1. POINTER DRAG INTERACTION (Mouse & Touch without swallowing clicks)
  // =========================================================================
  const handlePointerDown = (e) => {
    // When book is selected, dragging shelf is disabled
    if (selectedBook) return;
    if (e.button !== undefined && e.button !== 0) return;

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    isPointerDownRef.current = true;
    isDraggingRef.current = false;
    activePointerIdRef.current = e.pointerId;
    capturedElRef.current = e.currentTarget;

    const clientX = e.clientX;
    startXRef.current = clientX;
    startYRef.current = e.clientY;
    dragStartTimeRef.current = performance.now();
    currentDragOffsetRef.current = 0;
  };

  const handlePointerMove = useCallback((e) => {
    if (selectedBook) return;
    if (!isPointerDownRef.current) return;
    if (activePointerIdRef.current !== null && e.pointerId !== activePointerIdRef.current) return;

    const clientX = e.clientX;
    const deltaX = clientX - startXRef.current;
    
    // Only engage drag and capture pointer if cursor actually moves > 5px
    // This allows clean native clicks/taps on books to fire without capture interference
    if (!isDraggingRef.current) {
      if (Math.abs(deltaX) > 5) {
        isDraggingRef.current = true;
        setIsDragging(true);
        try {
          if (capturedElRef.current && activePointerIdRef.current !== null) {
            capturedElRef.current.setPointerCapture(activePointerIdRef.current);
          }
        } catch (err) {}
      } else {
        return;
      }
    }

    const fractional = deltaX / spacingX;
    currentDragOffsetRef.current = fractional;
    setDragOffset(fractional);
  }, [selectedBook, spacingX]);

  const handlePointerUp = useCallback((e) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;

    const wasDragging = isDraggingRef.current;
    isDraggingRef.current = false;
    setIsDragging(false);

    try {
      if (capturedElRef.current && activePointerIdRef.current !== null) {
        capturedElRef.current.releasePointerCapture(activePointerIdRef.current);
      }
    } catch (err) {}
    activePointerIdRef.current = null;
    capturedElRef.current = null;

    if (!wasDragging) {
      // Pure click - let click handlers fire seamlessly
      setDragOffset(0);
      currentDragOffsetRef.current = 0;
      return;
    }

    const fractional = currentDragOffsetRef.current;
    const dragDuration = performance.now() - dragStartTimeRef.current;
    const isQuickSwipe = dragDuration < 300 && Math.abs(fractional) > 0.04;

    let targetShift = 0;
    if (fractional < -0.15 || (isQuickSwipe && fractional < 0)) {
      targetShift = 1;
    } else if (fractional > 0.15 || (isQuickSwipe && fractional > 0)) {
      targetShift = -1;
    }

    const newIndex = Math.max(0, Math.min(books.length - 1, activeIndex + targetShift));
    const actualTargetShift = newIndex - activeIndex;
    const startOffset = fractional + actualTargetShift;

    if (newIndex !== activeIndex) {
      playPaperRustle(0.3);
      onBrowseIndexChange(newIndex);
    }

    const startTime = performance.now();
    const duration = 280;

    const snapAnimation = (currentTime) => {
      const elapsed = currentTime - startTime;
      const t = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const currentVal = startOffset * (1 - eased);

      setDragOffset(currentVal);

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(snapAnimation);
      } else {
        setDragOffset(0);
        currentDragOffsetRef.current = 0;
        animFrameRef.current = null;
      }
    };

    animFrameRef.current = requestAnimationFrame(snapAnimation);
  }, [activeIndex, books.length, onBrowseIndexChange]);

  // =========================================================================
  // 2. TWO-FINGER TRACKPAD SWIPE & MOUSE SCROLL WHEEL LISTENER
  // =========================================================================
  useEffect(() => {
    const el = shelfRef.current || containerRef.current;
    if (!el) return;

    const handleWheel = (e) => {
      // Prevent browser default back/forward navigation or rubber banding
      e.preventDefault();

      if (selectedBook) return; // Do not rotate shelf when in book detail view

      // Read dominant axis (trackpad X or Y, mouse wheel Y)
      const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(rawDelta) < 2) return;

      if (wheelCooldownRef.current) return;

      wheelAccumulatorRef.current += rawDelta;

      // Subtle responsive deflection before snap
      const visualNudge = Math.max(-0.25, Math.min(0.25, -wheelAccumulatorRef.current / (spacingX * 0.75)));
      setDragOffset(visualNudge);

      // Clear decay timer
      if (wheelDecayTimerRef.current) clearTimeout(wheelDecayTimerRef.current);
      wheelDecayTimerRef.current = setTimeout(() => {
        setDragOffset(0);
        wheelAccumulatorRef.current = 0;
      }, 150);

      // Threshold to advance volume
      const threshold = 38;
      if (Math.abs(wheelAccumulatorRef.current) >= threshold) {
        const direction = wheelAccumulatorRef.current > 0 ? 1 : -1;
        const newIndex = Math.max(0, Math.min(books.length - 1, activeIndex + direction));

        wheelAccumulatorRef.current = 0;
        setDragOffset(0);

        if (newIndex !== activeIndex) {
          playPaperRustle(0.3);
          onBrowseIndexChange(newIndex);
        }

        // 280ms cooldown prevents uncontrolled multi-skipping on fast trackpad flicks
        wheelCooldownRef.current = true;
        setTimeout(() => {
          wheelCooldownRef.current = false;
        }, 280);
      }
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
      if (wheelDecayTimerRef.current) clearTimeout(wheelDecayTimerRef.current);
    };
  }, [activeIndex, books, onBrowseIndexChange, selectedBook, spacingX]);

  // On clicking the intermediate book: smoothly center and flip the cover page!
  const handleTriggerOpen = useCallback((bookToOpen) => {
    setOpenPhase('centering');
    playPaperRustle(0.25);
    openTimeoutRef.current = setTimeout(() => {
      onOpenBook(bookToOpen, { animateCoverOpen: true });
    }, 350);
  }, [onOpenBook]);

  // =========================================================================
  // 3. KEYBOARD NAVIGATION (Arrows, Enter, Space, Escape)
  // =========================================================================
  useEffect(() => {
    const handleKeyDown = (e) => {
      const target = e.target instanceof Element ? e.target : null;
      if (isOpen || openPhase || e.defaultPrevented || target?.closest('input, textarea, select, dialog')) return;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (activeIndex < books.length - 1) {
          playPaperRustle(0.25);
          onBrowseIndexChange(activeIndex + 1);
          if (selectedBook) {
            onSelectBook(books[activeIndex + 1]);
          }
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (activeIndex > 0) {
          playPaperRustle(0.25);
          onBrowseIndexChange(activeIndex - 1);
          if (selectedBook) {
            onSelectBook(books[activeIndex - 1]);
          }
        }
      } else if (e.key === 'Enter' || e.key === ' ') {
        if (target?.closest('button, a')) return;
        e.preventDefault();
        if (selectedBook) {
          handleTriggerOpen(selectedBook);
        } else {
          playPaperRustle(0.3);
          onSelectBook(activeBook);
        }
      } else if (e.key === 'Escape' && selectedBook) {
        if (!openPhase) onDeselectBook();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, books, selectedBook, onBrowseIndexChange, onSelectBook, handleTriggerOpen, onDeselectBook, activeBook, openPhase, isOpen]);

  // Current active data for detail display
  const currentDetailBook = selectedBook || activeBook;

  return (
    <div 
      ref={containerRef}
      className="w-full h-full relative select-none flex items-center justify-center overflow-hidden touch-none pointer-events-none"
    >
      {/* ===================================================================== */}
      {/* INTERMEDIATE STATE: CURATORIAL DETAIL PANEL (Parallax Line Entrance)  */}
      {/* ===================================================================== */}
      <div 
        inert={!selectedBook || Boolean(openPhase) || isOpen}
        className={`absolute z-10 ${
          isDesktop 
            ? 'left-8 lg:left-14 xl:left-20 top-1/2 overflow-visible pointer-events-none' 
            : 'left-4 right-4 bottom-3 max-h-[44vh] overflow-y-auto p-4 rounded-xl bg-[var(--bg-ground)]/95 backdrop-blur-md border border-[var(--border-subtle)] shadow-2xl pointer-events-auto'
        }`}
        style={{
          transform: isDesktop
            ? ((openPhase || isOpen)
                ? 'translateY(calc(-50% + 48px)) translateX(-50px)' 
                : (selectedBook ? 'translateY(calc(-50% + 48px))' : 'translateY(calc(-50% + 68px))'))
            : ((openPhase || isOpen)
                ? 'translateY(30px)' 
                : (selectedBook ? 'translateY(0)' : 'translateY(30px)')),
          opacity: (selectedBook && !openPhase && !isOpen) ? 1 : 0,
          pointerEvents: (selectedBook && !openPhase && !isOpen) ? (isDesktop ? 'none' : 'auto') : 'none',
          transition: 'transform 600ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms ease'
        }}
      >
        {/* Line 1: Back to Shelf Button (Fastest baseline rise, 50ms delay) */}
        <div 
          className="pointer-events-auto"
          style={{
            transform: selectedBook ? 'translateY(0)' : 'translateY(22px)',
            opacity: selectedBook ? 1 : 0,
            transition: 'transform 600ms cubic-bezier(0.16, 1, 0.3, 1) 50ms, opacity 450ms ease 50ms'
          }}
        >
          <button
            onClick={onDeselectBook}
            className="inline-flex items-center gap-2 px-3 py-1 rounded bg-[#FFEE32] text-[#121814] hover:bg-[#FF2E93] hover:text-white font-['Mouse_Memoirs'] text-base uppercase tracking-wider border-2 border-black shadow-[2px_2px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 transition-all mb-3 sm:mb-4 cursor-pointer pointer-events-auto"
          >
            <span>←</span>
            <span>ALL SKETCHBOOKS</span>
            <span className="text-xs opacity-75">[ESC]</span>
          </button>
        </div>

        {/* Line 2: Volume Badge (Parallax 32px rise, 110ms delay) */}
        <div 
          className="flex items-center gap-2.5 mb-2 sm:mb-3 pointer-events-auto"
          style={{
            transform: selectedBook ? 'translateY(0)' : 'translateY(32px)',
            opacity: selectedBook ? 1 : 0,
            transition: 'transform 680ms cubic-bezier(0.16, 1, 0.3, 1) 110ms, opacity 500ms ease 110ms'
          }}
        >
          <span className="px-2.5 py-0.5 rounded bg-[#FF2E93] text-white font-['Mouse_Memoirs'] text-sm tracking-wider uppercase border-2 border-black shadow-[2px_2px_0px_#000] -rotate-1">
            ★ {currentDetailBook.volume} · RAW SKETCHES
          </span>
        </div>

        {/* Line 3: Book Title (Single line overflow, 3D layered beneath the book) */}
        <h2 
          className="text-4xl sm:text-5xl lg:text-6xl font-normal tracking-wide profile-gallery-name leading-none mb-2 [overflow-wrap:anywhere] lg:max-w-[42vw] pointer-events-none select-none z-10"
          style={{ 
            fontFamily: "'Mouse Memoirs', sans-serif",
            transform: selectedBook ? 'translateY(0)' : 'translateY(56px)',
            opacity: selectedBook ? 1 : 0,
            transition: 'transform 820ms cubic-bezier(0.16, 1, 0.3, 1) 170ms, opacity 580ms ease 170ms'
          }}
        >
          {currentDetailBook.title}
        </h2>

        {/* Line 4: Year & Pages Count (38px baseline rise, 230ms delay) */}
        <div 
          className="flex items-center gap-2.5 text-base sm:text-lg font-body profile-gallery-summary italic mb-3 pointer-events-auto"
          style={{
            transform: selectedBook ? 'translateY(0)' : 'translateY(38px)',
            opacity: selectedBook ? 1 : 0,
            transition: 'transform 720ms cubic-bezier(0.16, 1, 0.3, 1) 230ms, opacity 520ms ease 230ms'
          }}
        >
          <span>{currentDetailBook.year}</span>
          <span>·</span>
          <span className="text-[#FFEE32] font-['Mouse_Memoirs'] text-sm uppercase tracking-wide px-2 py-0.5 rounded bg-black/50 border border-white/20 not-italic">
            {currentDetailBook.artCount ? currentDetailBook.artCount.replace('Plates', 'Pages') : '8 Pages'}
          </span>
        </div>

        {/* Line 5: Curatorial Description (48px baseline rise, 290ms delay) */}
        <p 
          className="text-base sm:text-lg profile-gallery-summary font-body leading-snug mb-5 sm:mb-6 max-w-md drop-shadow-[1px_1px_2px_rgba(0,0,0,0.8)]"
          style={{
            transform: selectedBook ? 'translateY(0)' : 'translateY(48px)',
            opacity: selectedBook ? 1 : 0,
            transition: 'transform 780ms cubic-bezier(0.16, 1, 0.3, 1) 290ms, opacity 550ms ease 290ms'
          }}
        >
          {currentDetailBook.description}
        </p>

        {/* Line 6: Primary Open Action (62px deep baseline rise, 350ms delay) */}
        <div 
          className="flex flex-wrap items-center gap-3 sm:gap-4"
          style={{
            transform: selectedBook ? 'translateY(0)' : 'translateY(62px)',
            opacity: selectedBook ? 1 : 0,
            transition: 'transform 860ms cubic-bezier(0.16, 1, 0.3, 1) 350ms, opacity 600ms ease 350ms'
          }}
        >
          <button
            onClick={() => handleTriggerOpen(currentDetailBook)}
            className="pointer-events-auto inline-flex items-center gap-2 px-5 py-2.5 rounded bg-[#FFEE32] text-[#121814] hover:bg-[#FF2E93] hover:text-white font-['Mouse_Memoirs'] text-xl tracking-wider uppercase border-2 border-black shadow-[4px_4px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 hover:shadow-[2px_2px_0px_#000] active:translate-x-1 active:translate-y-1 transition-all cursor-pointer"
          >
            <span>OPEN SKETCHBOOK!</span>
            <span>↗</span>
          </button>
          <span className="text-base font-body italic text-[#C5FAD5]">or slap the cover</span>
        </div>

        {/* Line 7: Volume Switcher Pills (28px baseline rise, 410ms delay) */}
        <div 
          className="mt-4 sm:mt-5 pt-3 border-t border-[#4EA87A]/40 flex items-center gap-2 flex-wrap"
          style={{
            transform: selectedBook ? 'translateY(0)' : 'translateY(28px)',
            opacity: selectedBook ? 1 : 0,
            transition: 'transform 700ms cubic-bezier(0.16, 1, 0.3, 1) 410ms, opacity 500ms ease 410ms'
          }}
        >
          {books.map((b, idx) => {
            const isSelectedThis = selectedBook ? b.id === selectedBook.id : idx === activeIndex;
            return (
              <button
                key={b.id}
                onClick={() => {
                  playPaperRustle(0.25);
                  onBrowseIndexChange(idx);
                  onSelectBook(b);
                }}
                data-tooltip={`Inspect ${b.volume} · ${b.title}`}
                data-tooltip-position="bottom"
                className={`px-3 py-1 rounded font-['Mouse_Memoirs'] text-sm uppercase tracking-wider border-2 border-black transition-all cursor-pointer ${
                  isSelectedThis
                    ? 'bg-[#FFEE32] text-[#121814] font-bold shadow-[2px_2px_0px_#000] -translate-y-0.5'
                    : 'bg-[#185338] text-[#C5FAD5] hover:bg-[#206846] hover:text-white shadow-[1px_1px_0px_#000]'
                }`}
              >
                {b.volume}
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 3D PERSPECTIVE BOOKSHELF STAGE (Continuous 3D Layout & Motion)         */}
      {/* ===================================================================== */}
      <div 
        ref={shelfRef}
        className={`w-full h-full relative flex items-center justify-center perspective-1400 overflow-hidden touch-none select-none translate-y-10 sm:translate-y-12 md:translate-y-14 pointer-events-auto ${
          selectedBook ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        {/* 3D Books Array */}
        <div className="relative w-full h-full flex items-center justify-center preserve-3d pointer-events-none">
          {books.map((book, index) => {
            const delta = (index - activeIndex) + dragOffset;
            const absDelta = Math.abs(delta);
            const isThisSelected = selectedBook && book.id === selectedBook.id;

            // In shelf mode, clip distant books
            if (!selectedBook && absDelta > 6.5) return null;

            // 1. Calculations for Shelf Arc Mode
            const shelfPosX = delta * spacingX;
            const shelfPosZ = -Math.pow(absDelta, 1.32) * 95;
            const shelfRotateY = -delta * 16;
            const shelfScale = Math.max(0.66, 1 - absDelta * 0.1);
            const shelfBrightness = Math.max(0.38, 1 - absDelta * 0.15);
            const shelfZIndex = 100 - Math.round(absDelta * 10);
            const isActive = Math.abs(delta) < 0.45;
            const shelfPosY = 0;

            // 2. Calculations for Selected State (Book Glides to Right Side on Desktop)
            let finalPosX, finalPosY, finalPosZ, finalRotateY, finalRotateX, finalScale, finalOpacity, finalBrightness, finalZIndex;

            if (selectedBook) {
              if (isThisSelected) {
                if (openPhase === 'centering' || openPhase === 'returning' || openPhase === 'openingCover') {
                  // Book stops exactly where its left edge (spine) reaches screen horizontal center (X = 0)
                  finalPosX = Math.round(bookWidth / 2);
                  finalPosY = 0;
                  finalPosZ = 25;
                  finalRotateY = 0;
                  finalRotateX = 0;
                  finalScale = 1;
                  finalOpacity = isOpen ? 0 : 1;
                  finalBrightness = 1;
                  finalZIndex = 200;
                } else {
                  // The selected active book smoothly glides to right focal position
                  finalPosX = isDesktop ? Math.min(320, Math.round(windowWidth * 0.18)) : 0;
                  finalPosY = 0;
                  finalPosZ = isDesktop ? 20 : 10;
                  finalRotateY = isDesktop ? -6 : -3;
                  finalRotateX = 2;
                  finalScale = 1.0;
                  finalOpacity = isOpen ? 0 : 1;
                  finalBrightness = 1;
                  finalZIndex = 150;
                }
              } else {
                // Other books smoothly fade out and slightly recede
                finalPosX = shelfPosX;
                finalPosY = shelfPosY;
                finalPosZ = shelfPosZ - 100;
                finalRotateY = shelfRotateY;
                finalRotateX = 0;
                finalScale = shelfScale * 0.85;
                finalOpacity = 0;
                finalBrightness = shelfBrightness * 0.5;
                finalZIndex = shelfZIndex;
              }
            } else {
              // Standard curved shelf view
              finalPosX = shelfPosX;
              finalPosY = shelfPosY;
              finalPosZ = shelfPosZ;
              finalRotateY = shelfRotateY;
              finalRotateX = 0;
              finalScale = shelfScale;
              finalOpacity = 1;
              finalBrightness = shelfBrightness;
              finalZIndex = shelfZIndex;
            }

            return (
              <div
                key={book.id}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isDraggingRef.current || Math.abs(currentDragOffsetRef.current) > 0.04) return;
                  if (openPhase) return;
                  
                  if (selectedBook) {
                    handleTriggerOpen(book);
                  } else {
                    playPaperRustle(0.3);
                    onBrowseIndexChange(index);
                    onSelectBook(book);
                  }
                }}
                className={`absolute preserve-3d cursor-pointer ${
                  selectedBook 
                    ? (isThisSelected && !isOpen ? 'pointer-events-auto' : 'pointer-events-none') 
                    : (isOpen ? 'pointer-events-none' : 'pointer-events-auto')
                }`}
                style={{
                  display: isOpen ? 'none' : 'block',
                  width: `${bookWidth}px`,
                  height: `${bookHeight}px`,
                  transform: `translate3d(${finalPosX}px, ${finalPosY}px, ${finalPosZ}px) rotateY(${finalRotateY}deg) rotateX(${finalRotateX || 0}deg) scale(${finalScale})`,
                  opacity: finalOpacity,
                  filter: `brightness(${finalBrightness})`,
                  zIndex: finalZIndex,
                  transition: !hasMounted
                    ? 'none'
                    : (isDragging 
                      ? 'none' 
                      : (openPhase === 'centering'
                        ? 'transform 350ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease'
                        : (openPhase === 'returning'
                          ? 'none'
                          : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease, filter 500ms ease')))
                }}
              >
                {/* 3D Physical Book Container */}
                <div 
                  className="relative w-full h-full overflow-visible preserve-3d"
                  style={{
                    borderRadius: frontRadius,
                    backgroundColor: '#241810',
                    boxShadow: isThisSelected
                      ? `0 35px 70px -15px rgba(0,0,0,0.5), 0 10px 25px -5px rgba(0,0,0,0.3)`
                      : (!selectedBook && isActive
                        ? `0 32px 64px -12px rgba(0,0,0,0.45), 0 12px 24px -5px rgba(0,0,0,0.25)`
                        : `0 20px 40px -10px rgba(0,0,0,0.3)`),
                    transition: 'box-shadow 750ms cubic-bezier(0.16, 1, 0.3, 1)'
                  }}
                >
                  {/* FRONT COVER (Anchored at left spine edge: 0% 50%) */}
                  <div 
                    className="absolute inset-0 preserve-3d"
                    style={{
                      transformOrigin: '0% 50%',
                      borderRadius: frontRadius,
                      transform: 'rotateY(0deg)',
                      boxShadow: '0 10px 30px rgba(0,0,0,0.35)'
                    }}
                  >
                    {/* The spine and artwork occupy separate clipped regions. */}
                    <div
                      className="absolute inset-0 flex overflow-hidden backface-hidden"
                      style={{
                        borderRadius: frontRadius,
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        backgroundColor: book.cover.spineColor
                      }}
                    >
                      <div
                        className="relative z-10 h-full shrink-0 pointer-events-none"
                        style={{
                          width: (COVER_SPINE_FRACTION * 100) + '%',
                          boxShadow: 'inset -2px 0 5px rgba(0,0,0,0.5), 2px 0 4px rgba(0,0,0,0.3)'
                        }}
                      />
                      <div className="h-full min-w-0 flex-1 overflow-hidden">
                        {book.cover.image && (
                          <img
                            src={book.cover.image}
                            alt={book.title}
                            className="block h-full w-full object-cover pointer-events-none"
                            draggable={false}
                          />
                        )}
                      </div>
                    </div>

                    {/* BACK FACE OF COVER (Inside Left Page - Visible when cover swings open to the left) */}
                    {isThisSelected && (
                      <div 
                        className="absolute inset-0 overflow-hidden backface-hidden p-6 sm:p-8 flex flex-col justify-between"
                        style={{
                          borderRadius: backRadius,
                          transform: 'rotateY(180deg)',
                          backfaceVisibility: 'hidden',
                          WebkitBackfaceVisibility: 'hidden',
                          backgroundColor: book.cover.spineColor,
                          color: '#F6F1E8'
                        }}
                      >
                        {/* Top-Right: Name */}
                        <div className="text-right text-[11px] sm:text-xs font-serif italic text-[#F6F1E8]">
                          {book.artist}
                        </div>
                        {/* Center: Quote */}
                        <div className="text-center px-2 sm:px-4 my-auto">
                          <p className="font-serif italic text-xs sm:text-sm text-[#F6F1E8] leading-relaxed">
                            {book.quotation}
                          </p>
                          {book.quoteAuthor && (
                            <p className="font-serif italic text-[10px] sm:text-xs text-[#DCD4C7] mt-2">
                              — {book.quoteAuthor}
                            </p>
                          )}
                        </div>
                        {/* Bottom-Right: Dates */}
                        <div className="text-right text-[10px] sm:text-xs font-serif text-[#F6F1E8]">
                          {[book.startDate, book.endDate].filter(Boolean).join(' – ')}
                        </div>
                        {/* Spine valley shadow on right edge of left page */}
                        <div className="absolute top-0 bottom-0 right-0 w-8 pointer-events-none bg-gradient-to-l from-black/35 via-black/10 to-transparent" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Soft Contact Floor Shadow */}
                <div 
                  className="absolute -bottom-6 left-6 right-6 h-8 rounded-full pointer-events-none opacity-60 transition-opacity duration-300"
                  style={{
                    background: `radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.55) 0%, transparent 70%)`,
                    transform: `scaleY(0.4) ${isThisSelected || (!selectedBook && isActive) ? 'scale(1.15)' : 'scale(0.9)'}`
                  }}
                />
              </div>
            );
          })}
        </div>

        {/* Carousel Navigation Arrows positioned near screen edges (Hidden in Selected View) */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (activeIndex > 0) {
              playPaperRustle(0.25);
              onBrowseIndexChange(activeIndex - 1);
            }
          }}
          disabled={activeIndex <= 0 || selectedBook !== null}
          className={`absolute left-4 sm:left-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 border-black bg-[#FFEE32] text-[#121814] hover:bg-[#00F0FF] shadow-[3px_3px_0px_#000] flex items-center justify-center font-['Mouse_Memoirs'] text-2xl font-bold transition-colors z-30 cursor-pointer ${
            selectedBook ? 'opacity-0 pointer-events-none' : (activeIndex <= 0 ? 'opacity-30 cursor-not-allowed pointer-events-none' : 'opacity-100 pointer-events-auto')
          }`}
        >
          ←
        </button>

        <button
          onClick={(e) => {
            e.stopPropagation();
            if (activeIndex < books.length - 1) {
              playPaperRustle(0.25);
              onBrowseIndexChange(activeIndex + 1);
            }
          }}
          disabled={activeIndex >= books.length - 1 || selectedBook !== null}
          className={`absolute right-4 sm:right-8 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-2 border-black bg-[#FFEE32] text-[#121814] hover:bg-[#00F0FF] shadow-[3px_3px_0px_#000] flex items-center justify-center font-['Mouse_Memoirs'] text-2xl font-bold transition-colors z-30 cursor-pointer ${
            selectedBook ? 'opacity-0 pointer-events-none' : (activeIndex >= books.length - 1 ? 'opacity-30 cursor-not-allowed pointer-events-none' : 'opacity-100 pointer-events-auto')
          }`}
        >
          →
        </button>
      </div>

    </div>
  );
}
