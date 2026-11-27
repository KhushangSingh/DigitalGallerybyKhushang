import React, { useState, useEffect, useRef, useCallback } from 'react';
import * as THREE from 'three';
import CoverInscription, { placeCoverInscription } from './CoverInscription.jsx';
import { sketchbookEndSpread, sketchbookSpread } from '../utils/sketchbookSpread.js';
import './cover-inscription.css';
import { getPageImageLayout } from '../utils/pageImageFrame.js';
import { playPaperRustle, playBookOpenSound, playBookCloseSound } from '../utils/audio.js';
import { PAGE_WIDTH, PAGE_HEIGHT, COVER_SPINE_FRACTION, COVER_CORNER_FRACTION, coverTextColors } from '../utils/bookDimensions.js';

/**
 * OpenSketchbook Component (400 GSM Cover & 300 GSM Archival 3D Paper Engine)
 * 
 * Specifically engineered to resolve:
 * 1. Zero Left-Side Pre-Rendered Box: Left page and left backing are completely hidden during 
 *    the cover flip. Only the closed book on the right exists until the cover lands on the left.
 * 2. 400 GSM Cover Rigidity: Heavyweight artboard physics with firm hinge planar swing and 
 *    controlled arch.
 * 3. 300 GSM Archival Pages: Heavyweight cold-press rag paper with dignified flexure and natural 
 *    left-to-right roll.
 * 4. Full-screen unconstrained viewport: Zero clipping or boundaries.
 */

const SEGMENTS_X = 64;
const SEGMENTS_Y = 24;

export default function OpenSketchbook({ book, animateCoverOpen = false, onClose }) {
  const containerRef = useRef(null);
  const mountRef = useRef(null);
  const coverInscription = useRef(null);
  const coverSide = useRef(null);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const animFrameRef = useRef(null);
  const isDestroyedRef = useRef(false);
  const activePointerIdRef = useRef(null);

  // Flip State
  const [currentSpreadIndex, setCurrentSpreadIndex] = useState(0);
  const currentSpreadRef = useRef(0);
  currentSpreadRef.current = currentSpreadIndex;
  const [isOpening, setIsOpening] = useState(animateCoverOpen);
  const [isClosing, setIsClosing] = useState(false);
  const isClosingRef = useRef(false);
  const rewindTimerRef = useRef(null);

  // Animation & Dragging References
  const flipStateRef = useRef({
    isFlipping: false,
    progress: 0, // 0 to 1
    direction: 'forward', // 'forward' | 'backward'
    fromSpread: 0,
    targetSpread: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartProgress: 0,
    lastTime: 0
  });

  const pages = book.pages || [];
  const totalPages = pages.length;
  // Spread 0: Inside Cover + Painting 1; remaining paintings across facing spreads
  const finalSpread = sketchbookEndSpread(totalPages);
  const totalSpreads = finalSpread + 1;

  // Three.js Object References
  const meshesRef = useRef({
    bookGroup: null,
    staticLeft: null,
    staticRight: null,
    turningFront: null,
    turningBack: null,
    turningGroup: null,
    castShadowPlane: null,
    wallShadow: null
  });

  const pointerDownStateRef = useRef({
    isDown: false,
    startX: 0,
    startY: 0,
    relativeX: 0,
    pointerId: null
  });

  const texturesRef = useRef(new Map());

  // Safe Render Trigger (Defined before texture loaders to prevent TDZ ReferenceError)
  const renderScene = useCallback(() => {
    if (rendererRef.current && sceneRef.current && sceneRef.current.camera) {
      rendererRef.current.render(sceneRef.current.scene, sceneRef.current.camera);
      if (coverSide.current || (coverInscription.current && !coverInscription.current.hidden)) {
        placeCoverInscription(coverInscription.current, coverSide.current, meshesRef.current, sceneRef.current);
      }
    }
  }, []);

  // Default Pure White Archival Laid Paper Texture Generator (Guarantees zero black pages)
  const getWhitePaperTexture = useCallback(() => {
    const key = '__white_paper_fallback__';
    if (texturesRef.current.has(key)) return texturesRef.current.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = 1450;
    canvas.height = 1000;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle laid paper horizontal chain lines
    ctx.fillStyle = 'rgba(215, 205, 195, 0.08)';
    for (let y = 0; y < canvas.height; y += 4) {
      ctx.fillRect(0, y, canvas.width, 1.2);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texturesRef.current.set(key, texture);
    return texture;
  }, []);

  // Texture helper with resilient white paper fallback and full-bleed cover mapping
  const getTexture = useCallback((page) => {
    const imageSrc = page?.image;
    if (!imageSrc) return getWhitePaperTexture();
    const frame = page.frame;
    const key = frame ? JSON.stringify([imageSrc, frame]) : imageSrc;
    if (texturesRef.current.has(key)) return texturesRef.current.get(key);

    const whiteFallback = getWhitePaperTexture();
    const canvas = document.createElement('canvas');
    canvas.width = frame ? 1000 : 1450;
    canvas.height = frame ? Math.round(1000 * PAGE_HEIGHT / PAGE_WIDTH) : 1000;
    const ctx = canvas.getContext('2d');
    // Pre-fill with pure white archival laid paper immediately so it is NEVER black:
    if (whiteFallback.image) {
      try {
        ctx.drawImage(whiteFallback.image, 0, 0, canvas.width, canvas.height);
      } catch (e) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texturesRef.current.set(key, texture);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (frame) {
        const layout = getPageImageLayout(canvas.width, canvas.height, img.naturalWidth, img.naturalHeight, frame);
        ctx.save();
        ctx.translate(layout.centerX, layout.centerY);
        ctx.rotate(layout.radians);
        ctx.drawImage(img, -layout.drawWidth / 2, -layout.drawHeight / 2, layout.drawWidth, layout.drawHeight);
        ctx.restore();
      } else {
        const scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
        const width = img.naturalWidth * scale;
        const height = img.naturalHeight * scale;
        ctx.drawImage(img, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
      }
      texture.needsUpdate = true;
      renderScene();
    };
    img.onerror = () => {
      console.warn('Artwork load error, staying on white laid paper:', imageSrc);
      texture.needsUpdate = true;
      renderScene();
    };
    img.src = imageSrc;

    return texture;
  }, [renderScene, getWhitePaperTexture]);

  // Match the shelf's portrait proportions and keep all artwork inside the spine boundary.
  const getCoverTexture = useCallback((targetBook) => {
    const key = 'cover-' + targetBook.id;
    if (texturesRef.current.has(key)) return texturesRef.current.get(key);

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(PAGE_WIDTH * 1000);
    canvas.height = Math.round(PAGE_HEIGHT * 1000);
    const ctx = canvas.getContext('2d');
    const { width, height } = canvas;
    const spineWidth = Math.round(width * COVER_SPINE_FRACTION);
    const artWidth = width - spineWidth;
    const spineColor = targetBook.cover?.spineColor || '#3A281E';

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texturesRef.current.set(key, texture);

    function paint(image) {
      const corner = height * COVER_CORNER_FRACTION;
      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(0, 0, width, height, [0, corner, corner, 0]);
      ctx.clip();
      ctx.fillStyle = spineColor;
      ctx.fillRect(0, 0, width, height);

      if (image) {
        const scale = Math.max(artWidth / image.naturalWidth, height / image.naturalHeight);
        const drawWidth = image.naturalWidth * scale;
        const drawHeight = image.naturalHeight * scale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(spineWidth, 0, artWidth, height);
        ctx.clip();
        ctx.drawImage(image, spineWidth + (artWidth - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
        ctx.restore();
      }

      const creaseStart = spineWidth - 10;
      const crease = ctx.createLinearGradient(creaseStart, 0, spineWidth, 0);
      crease.addColorStop(0, 'rgba(0,0,0,0)');
      crease.addColorStop(1, 'rgba(0,0,0,0.45)');
      ctx.fillStyle = crease;
      ctx.fillRect(creaseStart, 0, 10, height);

      const shadow = ctx.createLinearGradient(spineWidth, 0, spineWidth + 12, 0);
      shadow.addColorStop(0, 'rgba(0,0,0,0.35)');
      shadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shadow;
      ctx.fillRect(spineWidth, 0, 12, height);
      ctx.restore();

      texture.needsUpdate = true;
      renderScene();
    }

    const coverSrc = targetBook.cover?.image || targetBook.pages?.[0]?.image;
    const loadedCover = [...document.images].find((image) =>
      image.getAttribute('src') === coverSrc && image.complete && image.naturalWidth > 0
    );
    paint(loadedCover);
    if (!loadedCover && coverSrc) {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.onload = () => paint(image);
      image.src = coverSrc;
    }

    return texture;
  }, [renderScene]);

  // Dynamic High-Resolution Inside Cover Page Texture (Cover Inside Part)
  const getInsideCoverTexture = useCallback((targetBook) => {
    if (!targetBook) return null;
    const key = `inside-cover-${targetBook.id}`;
    if (texturesRef.current.has(key)) {
      return texturesRef.current.get(key);
    }

    // High-density 2x canvas (1840x2560) for razor-sharp, crystal-clear typography on vertical displays
    const canvas = document.createElement('canvas');
    canvas.width = 1840;
    canvas.height = 2560;
    const ctx = canvas.getContext('2d');

    // The outer edge is on the left when the inside face is visible.
    const corner = canvas.height * COVER_CORNER_FRACTION;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, canvas.width, canvas.height, [corner, 0, 0, corner]);
    ctx.clip();

    // 1. Cover Inside Ground: Matches the Cover Left-Side Border (spineColor)
    const spineColor = targetBook.cover?.spineColor || '#3A281E';
    ctx.fillStyle = spineColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 100% solid, fully opaque off-white palette (zero opacity bleeding, crystal-clear text)
    const { primary: textColor, muted: textMuted } = coverTextColors(spineColor);

    // 2. Top-Right: Artist name
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillStyle = textColor;
    ctx.font = '58px "Mouse Memoirs", sans-serif';
    ctx.fillText(targetBook.artist || '', canvas.width - 190, 150);

    // 3. Center of Page: Book title or quotation
    const quote = targetBook.quotation || targetBook.title;
    const author = targetBook.quoteAuthor || '';

    ctx.font = 'italic 56px "Mouse Memoirs", sans-serif';
    const maxQuoteWidth = 1840;
    const cleanQuote = quote.replace(/^[“”"]|[“”"]$/g, '');
    const formattedQuote = targetBook.quotation ? `“${cleanQuote}”` : cleanQuote;
    const words = formattedQuote.split(' ');
    const lines = [];
    let currentLine = '';

    for (let n = 0; n < words.length; n++) {
      const testLine = currentLine ? `${currentLine} ${words[n]}` : words[n];
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxQuoteWidth && n > 0) {
        lines.push(currentLine);
        currentLine = words[n];
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) {
      lines.push(currentLine);
    }

    const lineHeight = 92;
    const authorSpacing = author ? 80 : 0;
    const totalQuoteBlockHeight = (lines.length - 1) * lineHeight + authorSpacing;
    const centerX = (canvas.width - 60) / 2;
    const quoteStartY = (canvas.height - totalQuoteBlockHeight) / 2;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;

    for (let i = 0; i < lines.length; i++) {
      ctx.font = 'italic 56px "Mouse Memoirs", sans-serif';
      ctx.fillText(lines[i], centerX, quoteStartY + i * lineHeight, maxQuoteWidth);
    }

    if (author) {
      ctx.font = 'italic 38px "Mouse Memoirs", sans-serif';
      ctx.fillStyle = textMuted;
      ctx.fillText(`— ${author}`, centerX, quoteStartY + (lines.length - 1) * lineHeight + authorSpacing);
    }

    // 4. Bottom-Right: Dates (Just the start and end dates in Mouse Memoirs)
    const dateRange = [targetBook.startDate, targetBook.endDate].filter(Boolean).join(' – ');

    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = textColor;
    ctx.font = '38px "Mouse Memoirs", sans-serif';
    ctx.fillText(dateRange, canvas.width - 190, canvas.height - 150);

    ctx.restore();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    if (rendererRef.current) {
      texture.anisotropy = rendererRef.current.capabilities?.getMaxAnisotropy?.() || 16;
    }
    texturesRef.current.set(key, texture);
    return texture;
  }, []);

  // Dynamic High-Resolution Inside Back Cover Page Texture
  const getInsideBackCoverTexture = useCallback((targetBook) => {
    if (!targetBook) return null;
    const key = `inside-back-${targetBook.id}`;
    if (texturesRef.current.has(key)) return texturesRef.current.get(key);

    // High-density 2x canvas (1840x2560) for razor-sharp, crystal-clear typography on vertical displays
    const canvas = document.createElement('canvas');
    canvas.width = 1840;
    canvas.height = 2560;
    const ctx = canvas.getContext('2d');

    ctx.beginPath();
    ctx.roundRect(0, 0, canvas.width, canvas.height, [0, 90, 90, 0]);
    ctx.clip();

    // Matching leather/cloth ground
    const spineColor = targetBook.cover?.spineColor || '#3A281E';
    ctx.fillStyle = spineColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 100% solid, fully opaque off-white palette (zero opacity bleeding, crystal-clear text)
    const { primary: textColor, muted: textMuted } = coverTextColors(spineColor);

    // Colophon in center without border
    const centerX = (canvas.width + 60) / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.font = '54px "Mouse Memoirs", sans-serif';
    ctx.fillText('EX LIBRIS  ·  STUDIO KHUSHANG SINGH', centerX, canvas.height / 2 - 42);

    ctx.fillStyle = textMuted;
    ctx.font = 'italic 38px "Mouse Memoirs", sans-serif';
    ctx.fillText('Finis  ·  End of Sketchbook', centerX, canvas.height / 2 + 42);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    if (rendererRef.current) {
      texture.anisotropy = rendererRef.current.capabilities?.getMaxAnisotropy?.() || 16;
    }
    texturesRef.current.set(key, texture);
    return texture;
  }, []);

  const getSpreadPages = useCallback((spread) => sketchbookSpread(pages, spread), [pages]);

  const getRearLinerTexture = useCallback(() => {
    const key = 'rear-liner';
    if (texturesRef.current.has(key)) return texturesRef.current.get(key);
    const canvas = document.createElement('canvas');
    canvas.width = 180;
    canvas.height = 250;
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.roundRect(0, 0, canvas.width, canvas.height, [9, 0, 0, 9]);
    ctx.clip();
    ctx.fillStyle = book.cover?.spineColor || '#3A281E';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texturesRef.current.set(key, texture);
    return texture;
  }, [book.cover?.spineColor]);

  const resolvePageTexture = useCallback((page, specialType) => {
    if (specialType === 'insideCover') return getInsideCoverTexture(book);
    if (specialType === 'insideBackCover') return getInsideBackCoverTexture(book);
    if (specialType === 'rearLiner') return getRearLinerTexture();
    return getTexture(page);
  }, [book, getInsideCoverTexture, getInsideBackCoverTexture, getRearLinerTexture, getTexture]);

  // Dynamic GSM Paper Physics Engine:
  // - 400 GSM: Heavyweight rigid artboard / cover board (low arch, minimal wave lag, firm planar swing)
  // - 300 GSM: Heavyweight cold-press drawing / watercolour rag pages (supple, smooth curve, dignified roll)
  const applyPaperDeformation = useCallback((progress, direction = 'forward', gsm = 300) => {
    const { turningFront, turningBack, castShadowPlane } = meshesRef.current;
    if (!turningFront || !turningBack) return;

    const p = Math.max(0, Math.min(1, progress));
    const sinP = Math.sin(Math.PI * p);
    const isCover = gsm >= 400;

    // Sizing & flexural rigidity parameters based on GSM:
    const maxArchHeight = isCover ? PAGE_WIDTH * 0.08 : PAGE_WIDTH * 0.13;
    const flexLag = isCover ? 0.08 : 0.22;
    const paperThickness = isCover ? 0.0055 : 0.0035;

    const frontGeom = turningFront.geometry;
    const backGeom = turningBack.geometry;
    const posFront = frontGeom.attributes.position;
    const posBack = backGeom.attributes.position;
    const origPos = frontGeom.userData.origPositions;

    const count = posFront.count;
    const isForward = direction === 'forward';

    for (let i = 0; i < count; i++) {
      const origX = origPos[i * 3];     // ranges from 0 (spine) to PAGE_WIDTH
      const origY = origPos[i * 3 + 1]; // ranges from -PAGE_HEIGHT/2 to +PAGE_HEIGHT/2
      // Clamp to strictly >= 0 to prevent -1e-8 floating-point precision error causing Math.pow(u, 1.15) to evaluate to NaN
      const clampedOrigX = Math.max(0, origX);
      const u = Math.max(0, Math.min(1, clampedOrigX / PAGE_WIDTH));     // 0 at spine to 1 at outer edge
      const v = Math.max(0, Math.min(1, (origY + PAGE_HEIGHT * 0.5) / PAGE_HEIGHT)); // 0 at bottom edge to 1 at top edge

      let flexAngle;
      if (isCover) {
        // 400 GSM Heavyweight Book Cover:
        // Firm structural integrity, minimal corner deflection, cohesive board swing
        const outerEdgeWeight = Math.pow(u, 1.15);
        const topCornerWeight = 0.70 + 0.30 * v;
        const wave = Math.sin(Math.PI * u) * 0.20;
        const curl = outerEdgeWeight * topCornerWeight * sinP * 0.07;

        if (isForward) {
          flexAngle = p * Math.PI + sinP * wave * flexLag + curl * 0.40;
        } else {
          flexAngle = p * Math.PI - sinP * wave * flexLag - curl * 0.40;
        }
      } else {
        // 300 GSM Heavyweight Archival Drawing / Rag Paper:
        // Distinct physical body, graceful arch, natural corner aerodynamic roll
        const outerEdgeWeight = Math.pow(u, 1.25);
        const topCornerWeight = 0.60 + 0.40 * v;
        const wave = Math.sin(Math.PI * u);
        const curl = outerEdgeWeight * topCornerWeight * sinP * 0.16;

        if (isForward) {
          // Flipping Right-to-Left:
          flexAngle = p * Math.PI + sinP * wave * flexLag + curl * 0.90;
        } else {
          // Flipping Left-to-Right (backward):
          // Authentic folding & tilting of top corner leading towards the right:
          flexAngle = p * Math.PI - sinP * wave * flexLag - curl * 1.05;
        }
      }

      // Parabolic arch lift (gentle elevation, peaks at mid-turn)
      const archLift = maxArchHeight * sinP * Math.sin(Math.PI * u);

      // Coordinates with true 3D normal rotation
      const cosFlex = Math.cos(flexAngle);
      const sinFlex = Math.sin(flexAngle);
      const x = clampedOrigX * cosFlex;
      const zBase = clampedOrigX * sinFlex * 0.92 + archLift;
      const y = origY;

      // Normal vector in X-Z plane: (-sin(flexAngle), 0, cos(flexAngle))
      // uHinge anchors the hinge root firmly at X=0 so vertices never split or drift horizontally:
      const halfThick = paperThickness * 0.5;
      const uHinge = Math.min(1.0, u * 12.0);
      const normX = -sinFlex * uHinge;
      const normZ = cosFlex;

      // Front face (artwork on right page, turns over to face desk at p=1)
      posFront.setXYZ(i, x + halfThick * normX, y, zBase + halfThick * normZ);
      // Back face (artwork on left page, turns over to face camera at p=1)
      posBack.setXYZ(i, x - halfThick * normX, y, zBase - halfThick * normZ);
    }

    posFront.needsUpdate = true;
    posBack.needsUpdate = true;

    // Subtle dynamic shading only while in mid-air (sinP peaks at mid-turn)
    const midAirShade = 1.0 - 0.12 * sinP;
    if (turningFront && turningFront.material) {
      turningFront.material.color.setRGB(midAirShade, midAirShade, midAirShade);
    }
    if (turningBack && turningBack.material) {
      turningBack.material.color.setRGB(midAirShade, midAirShade, midAirShade);
    }

    // Subtle contact drop shadow directly beneath the turning page
    if (castShadowPlane) {
      const shadowX = (1 - p * 2) * (PAGE_WIDTH * 0.45);
      castShadowPlane.position.x = shadowX;
      const maxOpacity = isCover ? 0.45 : 0.35;
      castShadowPlane.material.opacity = Math.min(maxOpacity, sinP * maxOpacity);
      castShadowPlane.scale.set(1 + sinP * 0.22, 1, 1);
    }

    // Dynamic wall drop shadow adaptation as cover opens or closes
    if (meshesRef.current.wallShadow && isCover) {
      const wallShadow = meshesRef.current.wallShadow;
      wallShadow.position.x = (1 - p) * (PAGE_WIDTH / 2);
      wallShadow.scale.x = 1 + p * 1.05;
    }

    // Dynamic reveal of staticRight during cover opening:
    if (isCover && meshesRef.current.staticRight) {
      meshesRef.current.staticRight.visible = (p > 0.015);
    }
  }, []);

  // Update textures on the static and turning sheets for a given spread
  const updateSpreadTextures = useCallback((spreadIdx, isTurnActive = false, turnDirection = 'forward') => {
    const { staticLeft, staticRight, turningFront, turningBack } = meshesRef.current;
    if (!staticLeft || !staticRight) return;

    const current = getSpreadPages(spreadIdx);
    coverSide.current = isTurnActive ? null : current.isLeftSpecial === 'insideCover' ? 'front'
      : current.isRightSpecial === 'insideBackCover' ? 'back' : null;

    if (!isTurnActive) {
      // Normal flat spread: reveal both pages
      staticLeft.visible = true;
      staticRight.visible = true;

      staticLeft.material.color.setHex(0xFFFFFF);
      staticLeft.material.map = resolvePageTexture(current.leftPage, current.isLeftSpecial);
      staticLeft.material.needsUpdate = true;

      staticRight.material.color.setHex(0xFFFFFF);
      staticRight.material.map = resolvePageTexture(current.rightPage, current.isRightSpecial);
      staticRight.material.needsUpdate = true;

      if (meshesRef.current.turningGroup) {
        meshesRef.current.turningGroup.visible = false;
      }

      if (meshesRef.current.wallShadow) {
        meshesRef.current.wallShadow.position.x = 0;
        meshesRef.current.wallShadow.scale.x = 2.05;
      }
    } else {
      // During a page flip, show the turning sheets
      meshesRef.current.turningGroup.visible = true;

      if (turnDirection === 'forward') {
        const next = getSpreadPages(spreadIdx + 1);

        staticLeft.material.color.setHex(0xFFFFFF);
        staticLeft.material.map = resolvePageTexture(current.leftPage, current.isLeftSpecial);
        staticLeft.material.needsUpdate = true;

        staticRight.material.color.setHex(0xFFFFFF);
        staticRight.material.map = resolvePageTexture(next.rightPage, next.isRightSpecial);
        staticRight.material.needsUpdate = true;

        turningFront.material.color.setHex(0xFFFFFF);
        turningFront.material.map = resolvePageTexture(current.rightPage, current.isRightSpecial);
        turningFront.material.needsUpdate = true;

        turningBack.material.color.setHex(0xFFFFFF);
        turningBack.material.map = resolvePageTexture(next.leftPage, next.isLeftSpecial);
        turningBack.material.needsUpdate = true;
      } else {
        const prev = getSpreadPages(spreadIdx - 1);

        staticLeft.material.color.setHex(0xFFFFFF);
        staticLeft.material.map = resolvePageTexture(prev.leftPage, prev.isLeftSpecial);
        staticLeft.material.needsUpdate = true;

        staticRight.material.color.setHex(0xFFFFFF);
        staticRight.material.map = resolvePageTexture(current.rightPage, current.isRightSpecial);
        staticRight.material.needsUpdate = true;

        turningFront.material.color.setHex(0xFFFFFF);
        turningFront.material.map = resolvePageTexture(prev.rightPage, prev.isRightSpecial);
        turningFront.material.needsUpdate = true;

        turningBack.material.color.setHex(0xFFFFFF);
        turningBack.material.map = resolvePageTexture(current.leftPage, current.isLeftSpecial);
        turningBack.material.needsUpdate = true;
      }
    }

    renderScene();
  }, [getSpreadPages, resolvePageTexture, renderScene]);

  // Automated Smooth Page Turn Animation (with GSM paper physics weighting)
  const animateTurn = useCallback((targetProgress, onComplete, customDuration = null, gsm = 300) => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
    }

    const startProgress = flipStateRef.current.progress;
    const startTime = performance.now();
    // Dignified, graceful full-spread duration: ~1450ms for 400 GSM cover, ~1350ms for 300 GSM pages
    const baseDuration = customDuration !== null ? customDuration : (gsm >= 400 ? 1450 : 1350);
    const minDur = customDuration !== null ? Math.min(80, customDuration) : 300;
    const duration = Math.max(minDur, Math.abs(targetProgress - startProgress) * baseDuration);

    const step = (currentTime) => {
      if (isDestroyedRef.current) return;
      const elapsed = currentTime - startTime;
      const t = Math.min(1, elapsed / duration);

      // Smooth harmonic cosine easing
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
      const currentP = startProgress + (targetProgress - startProgress) * ease;

      flipStateRef.current.progress = currentP;

      applyPaperDeformation(currentP, flipStateRef.current.direction, gsm);
      renderScene();

      if (t < 1) {
        animFrameRef.current = requestAnimationFrame(step);
      } else {
        flipStateRef.current.progress = targetProgress;
        applyPaperDeformation(targetProgress, flipStateRef.current.direction, gsm);
        renderScene();
        if (onComplete) onComplete();
      }
    };

    animFrameRef.current = requestAnimationFrame(step);
  }, [applyPaperDeformation, renderScene]);

  // Flip Forward Action (300 GSM Pages)
  const flipNext = useCallback(() => {
    if (flipStateRef.current.isFlipping || currentSpreadRef.current >= totalSpreads - 1) return;

    flipStateRef.current.isFlipping = true;
    flipStateRef.current.direction = 'forward';
    flipStateRef.current.progress = 0;

    playPaperRustle(0.40);
    updateSpreadTextures(currentSpreadRef.current, true, 'forward');

    animateTurn(1, () => {
      const nextSpread = currentSpreadRef.current + 1;
      currentSpreadRef.current = nextSpread;
      setCurrentSpreadIndex(nextSpread);
      flipStateRef.current.isFlipping = false;
      flipStateRef.current.progress = 0;
      updateSpreadTextures(nextSpread, false);
    }, 1350, 300);
  }, [totalSpreads, updateSpreadTextures, animateTurn]);

  // Flip Backward Action (300 GSM Pages)
  const flipPrev = useCallback(() => {
    if (flipStateRef.current.isFlipping || currentSpreadRef.current <= 0) return;

    flipStateRef.current.isFlipping = true;
    flipStateRef.current.direction = 'backward';
    flipStateRef.current.progress = 1;

    playPaperRustle(0.40);
    updateSpreadTextures(currentSpreadRef.current, true, 'backward');

    animateTurn(0, () => {
      const prevSpread = currentSpreadRef.current - 1;
      currentSpreadRef.current = prevSpread;
      setCurrentSpreadIndex(prevSpread);
      flipStateRef.current.isFlipping = false;
      flipStateRef.current.progress = 0;
      updateSpreadTextures(prevSpread, false);
    }, 1350, 300);
  }, [updateSpreadTextures, animateTurn]);

  // Precise 3D raycast to book plane to verify if pointer is strictly inside the book bounds
  const getBookHitInfo = useCallback((clientX, clientY) => {
    if (!mountRef.current || !sceneRef.current?.camera) return null;
    const rect = mountRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), sceneRef.current.camera);

    const bookGroup = meshesRef.current.bookGroup;
    const bookY = bookGroup ? bookGroup.position.y : 0;
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hitPoint = new THREE.Vector3();
    const hit = raycaster.ray.intersectPlane(plane, hitPoint);
    if (!hit) return null;

    // Coordinate relative to bookGroup:
    const localX = hitPoint.x;
    const localY = hitPoint.y - bookY;

    // Single page width = PAGE_WIDTH (1.45), height = PAGE_HEIGHT (1.00)
    // When spread is open: left page extends to -PAGE_WIDTH, right page extends to +PAGE_WIDTH
    // Half height = PAGE_HEIGHT * 0.5 (0.50)
    // Small natural margin (3% of page) for comfortable edge interaction:
    const padX = PAGE_WIDTH * 0.03;
    const padY = PAGE_HEIGHT * 0.03;

    const isInsideY = Math.abs(localY) <= (PAGE_HEIGHT * 0.5 + padY);
    const isInsideX = Math.abs(localX) <= (PAGE_WIDTH + padX);

    if (!isInsideX || !isInsideY) {
      return null;
    }

    return {
      localX,
      localY,
      isRightPage: localX > 0,
      isLeftPage: localX <= 0
    };
  }, []);

  // Pointer Dragging Handlers (Restricted Strictly to the Book Area)
  const handlePointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (isClosingRef.current || flipStateRef.current.isFlipping) return;

    const el = mountRef.current;
    if (!el) return;

    const clientX = e.clientX ?? e.touches?.[0]?.clientX;
    const clientY = e.clientY ?? e.touches?.[0]?.clientY;
    if (clientX === undefined || clientY === undefined) return;

    // ONLY ALLOW GRAB & FLIP WITHIN THE BOOK AREA:
    const hit = getBookHitInfo(clientX, clientY);
    if (!hit) return;

    // Record down position, target page, and timestamp for click & double-click detection
    pointerDownStateRef.current = {
      isDown: true,
      startTime: performance.now(),
      startX: clientX,
      startY: clientY,
      relativeX: (clientX - el.getBoundingClientRect().left) / el.getBoundingClientRect().width,
      isRightPage: hit.isRightPage,
      isLeftPage: hit.isLeftPage,
      pointerId: e.pointerId
    };
  };

  const handlePointerMove = (e) => {
    const el = mountRef.current;
    if (!el) return;

    const clientX = e.clientX ?? e.touches?.[0]?.clientX;
    const clientY = e.clientY ?? e.touches?.[0]?.clientY;
    if (clientX === undefined) return;

    // Cursor feedback: only show grab cursor over the book area!
    if (!flipStateRef.current.isDragging) {
      const hit = getBookHitInfo(clientX, clientY);
      el.style.cursor = hit ? 'grab' : 'default';
    } else {
      el.style.cursor = 'grabbing';
    }

    if (!pointerDownStateRef.current.isDown && !flipStateRef.current.isDragging) return;

    const rect = el.getBoundingClientRect();

    // Threshold check: only engage drag flip once pointer actually moves > 18px in the intended swipe direction
    // This provides 100% immunity against clicks and double-clicks flashing textures
    if (!flipStateRef.current.isDragging && pointerDownStateRef.current.isDown) {
      const deltaX = clientX - pointerDownStateRef.current.startX;
      const isRight = pointerDownStateRef.current.isRightPage;
      const isLeft = pointerDownStateRef.current.isLeftPage;

      if (isRight && deltaX < -18 && currentSpreadRef.current < totalSpreads - 1) {
        flipStateRef.current.isDragging = true;
        flipStateRef.current.dragStartX = clientX;
        flipStateRef.current.direction = 'forward';
        flipStateRef.current.progress = 0;
        updateSpreadTextures(currentSpreadRef.current, true, 'forward');
        playPaperRustle(0.25);
        try {
          el.setPointerCapture(pointerDownStateRef.current.pointerId);
          activePointerIdRef.current = pointerDownStateRef.current.pointerId;
        } catch (err) {}
      } else if (isLeft && deltaX > 18 && currentSpreadRef.current > 0) {
        flipStateRef.current.isDragging = true;
        flipStateRef.current.dragStartX = clientX;
        flipStateRef.current.direction = 'backward';
        flipStateRef.current.progress = 1;
        updateSpreadTextures(currentSpreadRef.current, true, 'backward');
        playPaperRustle(0.25);
        try {
          el.setPointerCapture(pointerDownStateRef.current.pointerId);
          activePointerIdRef.current = pointerDownStateRef.current.pointerId;
        } catch (err) {}
      }
    }

    if (!flipStateRef.current.isDragging) return;

    if (e.buttons === 0) {
      handlePointerUp(e);
      return;
    }

    const deltaX = clientX - flipStateRef.current.dragStartX;
    const dragDistance = rect.width * 0.38;

    if (flipStateRef.current.direction === 'forward') {
      const p = Math.max(0, Math.min(1, -deltaX / dragDistance));
      flipStateRef.current.progress = p;

      applyPaperDeformation(p, 'forward', 300);
      renderScene();
    } else {
      const p = Math.max(0, Math.min(1, 1 - deltaX / dragDistance));
      flipStateRef.current.progress = p;

      applyPaperDeformation(p, 'backward', 300);
      renderScene();
    }
  };

  const handlePointerUp = (e) => {
    const wasDown = pointerDownStateRef.current.isDown;
    pointerDownStateRef.current.isDown = false;

    if (activePointerIdRef.current !== null && mountRef.current) {
      try {
        if (mountRef.current.hasPointerCapture(activePointerIdRef.current)) {
          mountRef.current.releasePointerCapture(activePointerIdRef.current);
        }
      } catch (err) {}
      activePointerIdRef.current = null;
    }

    // Pure click / tap handling on the book (clean flip without drag):
    if (!flipStateRef.current.isDragging) {
      if (!wasDown) return;
      const elapsed = performance.now() - (pointerDownStateRef.current.startTime || 0);
      const clientX = e.clientX ?? e.changedTouches?.[0]?.clientX ?? pointerDownStateRef.current.startX;
      const clientY = e.clientY ?? e.changedTouches?.[0]?.clientY ?? pointerDownStateRef.current.startY;
      const deltaX = Math.abs(clientX - pointerDownStateRef.current.startX);
      const deltaY = Math.abs(clientY - pointerDownStateRef.current.startY);

      if (elapsed < 380 && deltaX < 14 && deltaY < 14 && !flipStateRef.current.isFlipping && !isClosingRef.current) {
        if (pointerDownStateRef.current.isRightPage) {
          flipNext();
        } else if (pointerDownStateRef.current.isLeftPage) {
          flipPrev();
        }
      }
      return;
    }
    flipStateRef.current.isDragging = false;
    flipStateRef.current.isFlipping = true;

    const currentP = flipStateRef.current.progress;

    if (flipStateRef.current.direction === 'forward') {
      if (currentP > 0.32) {
        playPaperRustle(0.32);
        animateTurn(1, () => {
          const nextSpread = currentSpreadRef.current + 1;
          currentSpreadRef.current = nextSpread;
          setCurrentSpreadIndex(nextSpread);
          flipStateRef.current.isFlipping = false;
          flipStateRef.current.progress = 0;
          updateSpreadTextures(nextSpread, false);
        }, 1350, 300);
      } else {
        animateTurn(0, () => {
          flipStateRef.current.isFlipping = false;
          flipStateRef.current.progress = 0;
          updateSpreadTextures(currentSpreadRef.current, false);
        }, 1350, 300);
      }
    } else {
      if (currentP < 0.68) {
        playPaperRustle(0.32);
        animateTurn(0, () => {
          const prevSpread = currentSpreadRef.current - 1;
          currentSpreadRef.current = prevSpread;
          setCurrentSpreadIndex(prevSpread);
          flipStateRef.current.isFlipping = false;
          flipStateRef.current.progress = 0;
          updateSpreadTextures(prevSpread, false);
        }, 1350, 300);
      } else {
        animateTurn(1, () => {
          flipStateRef.current.isFlipping = false;
          flipStateRef.current.progress = 0;
          updateSpreadTextures(currentSpreadRef.current, false);
        }, 1350, 300);
      }
    }
  };

  // Global window release listener safety net
  useEffect(() => {
    const handleGlobalRelease = (e) => {
      if (flipStateRef.current.isDragging) {
        handlePointerUp(e);
      }
    };
    window.addEventListener('pointerup', handleGlobalRelease);
    window.addEventListener('pointercancel', handleGlobalRelease);
    window.addEventListener('blur', handleGlobalRelease);
    return () => {
      window.removeEventListener('pointerup', handleGlobalRelease);
      window.removeEventListener('pointercancel', handleGlobalRelease);
      window.removeEventListener('blur', handleGlobalRelease);
    };
  }, []);

  // Symmetrical Rapid Rewind & Cover Closing Action
  // 1. If on spread > 0, briskly cascade-flip all pages backward (left to right) to spread 0
  // 2. Once at spread 0, close the 400 GSM heavyweight cover page over plate 1
  const handleInitiateClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    setIsClosing(true);

    // Cancel any active pointer dragging
    pointerDownStateRef.current.isDown = false;
    flipStateRef.current.isDragging = false;

    const { staticLeft, staticRight, turningFront, turningBack, turningGroup } = meshesRef.current;
    if (!turningGroup || !turningFront || !turningBack || !staticRight) {
      onClose();
      return;
    }

    // Phase 2: Symmetrical 400 GSM Cover Closing Action
    const closeCover = () => {
      if (isDestroyedRef.current) return;

      // Front face has the book cover artwork (swings across from left to right at p=0)
      turningFront.material.color.setHex(0xFFFFFF);
      turningFront.material.map = getCoverTexture(book);
      turningFront.material.needsUpdate = true;

      // Back face has the inside cover colophon/details (faces camera on the left at p=1)
      turningBack.material.color.setHex(0xFFFFFF);
      turningBack.material.map = getInsideCoverTexture(book);
      turningBack.material.needsUpdate = true;

      // Right side has painting 1 (the page underneath the closed cover)
      staticRight.material.color.setHex(0xFFFFFF);
      staticRight.material.map = getTexture(pages[0]);
      staticRight.material.needsUpdate = true;

      // Left elements hidden as the cover lifts off the desk and closes
      staticLeft.visible = false;

      turningGroup.visible = true;
      flipStateRef.current.isFlipping = true;
      flipStateRef.current.direction = 'backward';
      flipStateRef.current.progress = 1.0;

      applyPaperDeformation(1.0, 'backward', 400); // 400 GSM cover physics at p = 1.0
      renderScene();

      playPaperRustle(0.40);

      // Animate backward from p = 1.0 down to p = 0.0 (closing the cover firmly over the right page)
      animateTurn(0, () => {
        playBookCloseSound();
        flipStateRef.current.isFlipping = false;
        flipStateRef.current.progress = 0;
        
        // Cover is fully closed at center! Call onClose to hand off to BookshelfCurved
        onClose();
      }, 1150, 400); // 1150ms 400 GSM duration
    };

    // Phase 1: Rapid rewind from current spread back to spread 0
    if (currentSpreadRef.current > 0) {
      const totalDistance = currentSpreadRef.current;
      // Brisk, fluid flip speed: ~250ms per spread (fast enough to be exciting, clear enough to see pages turn)
      const stepDuration = totalDistance === 1 ? 300 : (totalDistance === 2 ? 270 : 240);

      const flipOneStep = () => {
        if (isDestroyedRef.current) return;
        const cur = currentSpreadRef.current;
        if (cur <= 0) {
          closeCover();
          return;
        }

        flipStateRef.current.isFlipping = true;
        flipStateRef.current.direction = 'backward';
        flipStateRef.current.progress = 1;

        playPaperRustle(0.28);
        updateSpreadTextures(cur, true, 'backward');

        animateTurn(0, () => {
          const prevSpread = cur - 1;
          currentSpreadRef.current = prevSpread;
          setCurrentSpreadIndex(prevSpread);
          flipStateRef.current.isFlipping = false;
          flipStateRef.current.progress = 0;
          updateSpreadTextures(prevSpread, false);

          if (prevSpread > 0) {
            rewindTimerRef.current = setTimeout(flipOneStep, 20);
          } else {
            rewindTimerRef.current = setTimeout(closeCover, 50);
          }
        }, stepDuration, 300);
      };

      flipOneStep();
    } else {
      // Already on spread 0: directly close the cover
      closeCover();
    }
  }, [book, pages, getCoverTexture, getInsideCoverTexture, getTexture, updateSpreadTextures, applyPaperDeformation, renderScene, animateTurn, onClose]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleInitiateClose();
      } else if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        flipNext();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        flipPrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleInitiateClose, flipNext, flipPrev]);

  // Three.js Mount Setup (Full-Screen Viewport, Zero Invisible Boundaries)
  useEffect(() => {
    if (!mountRef.current) return;
    isDestroyedRef.current = false;

    const container = mountRef.current;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Scene & Camera (Unconstrained Full-Screen Viewport)
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 100);

    // Responsive dynamic framing: exact pixel height and vertical center (Y = 0) matching BookshelfCurved
    const updateCameraFraming = (w, h) => {
      const aspect = w / h;
      camera.aspect = aspect;

      // Sizing calculation strictly matching BookshelfCurved.jsx (Vertical 0.72 aspect ratio):
      const isMobile = w < 640;
      const targetBookHeightPx = isMobile ? Math.min(380, Math.round(h * 0.50)) : Math.min(480, Math.round(h * 0.56));

      const fovRad = (camera.fov * Math.PI) / 180;
      const tanHalfFov = Math.tan(fovRad / 2);

      // Camera distance Z: renders the 3D book height at EXACT targetBookHeightPx:
      const targetZ = (h * PAGE_HEIGHT) / (2 * targetBookHeightPx * tanHalfFov);

      camera.position.set(0, 0, targetZ);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();

      // Synchronize bookGroup vertical position to match translate-y-10 (40px) / sm:translate-y-12 (48px) / md:translate-y-14 (56px) of BookshelfCurved.jsx:
      if (meshesRef.current.bookGroup) {
        const verticalOffsetPx = w >= 768 ? 56 : (w >= 640 ? 48 : 40);
        const yOffsetWorld = -verticalOffsetPx * (PAGE_HEIGHT / targetBookHeightPx);
        meshesRef.current.bookGroup.position.y = yOffsetWorld;
      }
    };

    updateCameraFraming(width, height);
    sceneRef.current = { scene, camera, width, height };

    // 2. High-Performance WebGL Renderer (Alpha transparent to blend into ambient dark desk)
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 3. Antique Sconce Lamp Lighting Setup (Calibrated for exact tone match with BookshelfCurved)
    const ambientLight = new THREE.AmbientLight(0xFFFFFF, 0.88);
    scene.add(ambientLight);

    // Warm Key Light from Top-Right (Subtle for 3D page curl depth)
    const lampLight = new THREE.DirectionalLight(0xFFFFFF, 0.12);
    lampLight.position.set(2.8, 3.2, 4.0);
    scene.add(lampLight);

    // Soft Fill Light from Left Desk
    const fillLight = new THREE.DirectionalLight(0xFFFFFF, 0.05);
    fillLight.position.set(-2.8, 1.2, 3.2);
    scene.add(fillLight);

    // Create master bookGroup to house all book elements and synchronize vertical alignment
    const bookGroup = new THREE.Group();
    scene.add(bookGroup);

    // Initial vertical offset matching BookshelfCurved.jsx stage translation
    const isMobileInit = width < 640;
    const targetBookHeightPxInit = isMobileInit ? Math.min(380, Math.round(height * 0.50)) : Math.min(480, Math.round(height * 0.56));
    const verticalOffsetPxInit = width >= 768 ? 56 : (width >= 640 ? 48 : 40);
    bookGroup.position.y = -verticalOffsetPxInit * (PAGE_HEIGHT / targetBookHeightPxInit);

    // 4. Physical Ambient Wall Drop Shadow Mesh (Matching BookshelfCurved's deep wall shadow)
    // Elevation Z = -0.015 (safely below all book backing and pages)
    const wallShadowCanvas = document.createElement('canvas');
    wallShadowCanvas.width = 512;
    wallShadowCanvas.height = 512;
    const wsCtx = wallShadowCanvas.getContext('2d');
    const wsGrad = wsCtx.createRadialGradient(256, 256, 40, 256, 256, 256);
    wsGrad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
    wsGrad.addColorStop(0.35, 'rgba(0, 0, 0, 0.28)');
    wsGrad.addColorStop(0.70, 'rgba(0, 0, 0, 0.08)');
    wsGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    wsCtx.fillStyle = wsGrad;
    wsCtx.fillRect(0, 0, 512, 512);

    const wallShadowTex = new THREE.CanvasTexture(wallShadowCanvas);
    const wallShadowMat = new THREE.MeshBasicMaterial({
      map: wallShadowTex,
      transparent: true,
      opacity: 0.80,
      depthWrite: false
    });
    const wallShadowGeom = new THREE.PlaneGeometry(PAGE_WIDTH * 1.30, PAGE_HEIGHT * 1.40);
    const wallShadowMesh = new THREE.Mesh(wallShadowGeom, wallShadowMat);
    wallShadowMesh.position.set(PAGE_WIDTH / 2, -0.015, -0.015);
    bookGroup.add(wallShadowMesh);

    // The left page overlaps the join slightly. The right page starts at the hinge so its
    // texture cannot peek out to the left while the cover is opening.
    const overlap = 0.004;
    const staticLeftGeom = new THREE.PlaneGeometry(PAGE_WIDTH + overlap, PAGE_HEIGHT);
    staticLeftGeom.translate((overlap - PAGE_WIDTH) / 2, 0, 0);
    const leftUv = staticLeftGeom.attributes.uv;
    for (let i = 0; i < leftUv.count; i++) {
      leftUv.setX(i, leftUv.getX(i) * (1 + overlap / PAGE_WIDTH));
    }
    const staticLeftMat = new THREE.MeshBasicMaterial({
      color: 0xFFFFFF,
      alphaTest: 0.25,
      alphaToCoverage: true,
      side: THREE.FrontSide
    });
    const staticLeftMesh = new THREE.Mesh(staticLeftGeom, staticLeftMat);
    staticLeftMesh.position.set(0, 0, 0.000);
    bookGroup.add(staticLeftMesh);

    const staticRightGeom = new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT);
    staticRightGeom.translate(PAGE_WIDTH / 2, 0, 0);
    const staticRightMat = new THREE.MeshBasicMaterial({
      color: 0xFFFFFF,
      side: THREE.FrontSide
    });
    const staticRightMesh = new THREE.Mesh(staticRightGeom, staticRightMat);
    staticRightMesh.position.set(0, 0, 0.0001);
    bookGroup.add(staticRightMesh);

    // 6. Create Turning Page Group
    // Elevation Z = 0.003 (floats safely above static pages with zero z-fighting)
    const turningGroup = new THREE.Group();
    turningGroup.position.set(0, 0, 0.003);
    turningGroup.visible = false;
    bookGroup.add(turningGroup);

    // Front Face (Artwork facing right, turns over to left)
    const turningFrontGeom = new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT, SEGMENTS_X, SEGMENTS_Y);
    turningFrontGeom.translate(PAGE_WIDTH / 2, 0, 0);
    turningFrontGeom.userData.origPositions = new Float32Array(turningFrontGeom.attributes.position.array);

    const turningFrontMat = new THREE.MeshBasicMaterial({
      color: 0xFFFFFF,
      alphaTest: 0.25,
      alphaToCoverage: true,
      side: THREE.FrontSide
    });
    const turningFrontMesh = new THREE.Mesh(turningFrontGeom, turningFrontMat);
    turningGroup.add(turningFrontMesh);

    // Back Face (Artwork revealed on left after turn)
    const turningBackGeom = new THREE.PlaneGeometry(PAGE_WIDTH, PAGE_HEIGHT, SEGMENTS_X, SEGMENTS_Y);
    turningBackGeom.translate(PAGE_WIDTH / 2, 0, 0);
    const uvAttr = turningBackGeom.attributes.uv;
    for (let i = 0; i < uvAttr.count; i++) {
      uvAttr.setX(i, 1 - uvAttr.getX(i));
    }
    uvAttr.needsUpdate = true;

    const turningBackMat = new THREE.MeshBasicMaterial({
      color: 0xFFFFFF,
      alphaTest: 0.25,
      alphaToCoverage: true,
      side: THREE.BackSide
    });
    const turningBackMesh = new THREE.Mesh(turningBackGeom, turningBackMat);
    turningGroup.add(turningBackMesh);

    // Contact Drop Shadow directly on the flat page underneath
    // Elevation Z = 0.0005 (on top of static page, beneath turning sheet)
    const shadowGeom = new THREE.PlaneGeometry(PAGE_WIDTH * 0.95, PAGE_HEIGHT * 0.98);
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 256;
    shadowCanvas.height = 256;
    const shCtx = shadowCanvas.getContext('2d');
    const shGrad = shCtx.createRadialGradient(128, 128, 10, 128, 128, 128);
    shGrad.addColorStop(0, 'rgba(0,0,0,0.55)');
    shGrad.addColorStop(0.5, 'rgba(0,0,0,0.25)');
    shGrad.addColorStop(1, 'rgba(0,0,0,0)');
    shCtx.fillStyle = shGrad;
    shCtx.fillRect(0, 0, 256, 256);
    const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      opacity: 0,
      depthWrite: false
    });
    const castShadowPlane = new THREE.Mesh(shadowGeom, shadowMat);
    castShadowPlane.position.set(PAGE_WIDTH / 2, 0, 0.0005);
    bookGroup.add(castShadowPlane);

    meshesRef.current = {
      bookGroup,
      staticLeft: staticLeftMesh,
      staticRight: staticRightMesh,
      turningFront: turningFrontMesh,
      turningBack: turningBackMesh,
      turningGroup,
      castShadowPlane,
      wallShadow: wallShadowMesh
    };

    // Load initial spread or trigger 400 GSM flexible cover flip
    if (animateCoverOpen) {
      // 1. Hide left-side elements during cover opening:
      // ZERO box, ZERO page, ZERO div sticking out on either side before the cover opens!
      staticLeftMesh.visible = false;
      staticLeftMesh.material.color.setHex(0xFFFFFF);
      staticLeftMesh.material.map = getInsideCoverTexture(book);
      staticLeftMesh.material.needsUpdate = true;

      // 2. Setup right-side page (Painting 1) revealed as cover turns:
      // Kept hidden at p=0 while cover is closed, revealed dynamically as cover opens:
      staticRightMesh.visible = false;
      staticRightMesh.material.color.setHex(0xFFFFFF);
      staticRightMesh.material.map = getTexture(pages[0]);
      staticRightMesh.material.needsUpdate = true;

      // 3. Setup 400 GSM turning cover:
      turningFrontMesh.material.color.setHex(0xFFFFFF);
      turningFrontMesh.material.map = getCoverTexture(book);
      turningFrontMesh.material.needsUpdate = true;

      turningBackMesh.material.color.setHex(0xFFFFFF);
      turningBackMesh.material.map = getInsideCoverTexture(book);
      turningBackMesh.material.needsUpdate = true;

      turningGroup.visible = true;
      flipStateRef.current.isFlipping = true;
      flipStateRef.current.direction = 'forward';
      flipStateRef.current.progress = 0;
      applyPaperDeformation(0, 'forward', 400); // 400 GSM cover physics
      renderScene();

      // Trigger the 400 GSM supple, dignified cover flip animation
      playBookOpenSound();
      playPaperRustle(0.40);
      animateTurn(1, () => {
        flipStateRef.current.isFlipping = false;
        flipStateRef.current.progress = 0;
        staticLeftMesh.visible = true;
        updateSpreadTextures(0, false);
        setIsOpening(false);
      }, 1450, 400); // 400 GSM duration & physics
    } else {
      staticLeftMesh.visible = true;
      staticRightMesh.visible = true;
      updateSpreadTextures(currentSpreadRef.current, false);
    }

    // Window Resize Handler
    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !sceneRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;
      updateCameraFraming(w, h);
      rendererRef.current.setSize(w, h);
      Object.assign(sceneRef.current, { width: w, height: h });
      renderScene();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      isDestroyedRef.current = true;
      window.removeEventListener('resize', handleResize);
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (rewindTimerRef.current) clearTimeout(rewindTimerRef.current);
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
      texturesRef.current.forEach((t) => t.dispose());
      texturesRef.current.clear();
    };
  }, [updateSpreadTextures, renderScene, animateCoverOpen, book, pages, getTexture, getCoverTexture, getInsideCoverTexture, getInsideBackCoverTexture, applyPaperDeformation, animateTurn]);

  const firstVisible = currentSpreadIndex === 0 ? 0 : currentSpreadIndex * 2 - 1;
  const visiblePages = pages.slice(firstVisible, firstVisible + (currentSpreadIndex === 0 ? 1 : 2));

  return (
    <div 
      ref={containerRef}
      className="absolute inset-0 w-full h-full select-none overflow-hidden pointer-events-auto"
    >
      {/* 3D WebGL Canvas Mount (Full-Screen Viewport, Zero Invisible Boundaries) */}
      <div 
        ref={mountRef}
        aria-hidden="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={(e) => {
          if (isClosingRef.current || flipStateRef.current.isFlipping) return;
          const hit = getBookHitInfo(e.clientX, e.clientY);
          if (!hit) return;
          if (hit.isRightPage) {
            flipNext();
          } else {
            flipPrev();
          }
        }}
        className="absolute inset-0 w-full h-full cursor-default touch-none select-none"
      />

      <p role="status" className="sr-only" aria-live="polite">
        {visiblePages.map((page, index) => 'Page ' + (firstVisible + index + 1) + ', ' + page.title + (page.description ? '. ' + page.description : '')).join('. ')}
      </p>

      <CoverInscription element={coverInscription} book={book} inscription={{ text: book.quotation || book.title, author: book.quoteAuthor }}
        backOwner={book.artist || 'Studio Khushang Singh'} />

      {/* Floating Bottom Funky Studio Controls */}
      <div className="absolute bottom-5 sm:bottom-7 left-0 right-0 w-full flex items-center justify-between px-6 sm:px-12 md:px-16 lg:px-24 pointer-events-none z-30 select-none">
        <button
          onClick={handleInitiateClose}
          disabled={isClosing}
          className={`inline-flex items-center gap-2 px-4 py-1.5 rounded bg-[#FFEE32] text-[#121814] hover:bg-[#FF2E93] hover:text-white font-['Mouse_Memoirs'] text-lg uppercase tracking-wider border-2 border-black shadow-[2px_2px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 transition-all cursor-pointer pointer-events-auto ${
            isClosing ? 'opacity-40 cursor-not-allowed' : ''
          }`}
        >
          <span>←</span>
          <span>ALL SKETCHBOOKS</span>
          <span className="text-xs opacity-70">[ESC]</span>
        </button>

        {/* Spread Navigation Controls (placed towards right) */}
        <div className="flex items-center gap-3 pointer-events-auto">
          <button 
            onClick={flipPrev}
            disabled={currentSpreadIndex <= 0 || isOpening || isClosing}
            className={`px-3 py-1 rounded bg-[#FFEE32] text-[#121814] hover:bg-[#00F0FF] font-['Mouse_Memoirs'] text-lg uppercase tracking-wider border-2 border-black shadow-[2px_2px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 transition-all cursor-pointer ${
              currentSpreadIndex <= 0 || isOpening || isClosing ? 'opacity-30 cursor-not-allowed' : ''
            }`}
          >
            ← PREV
          </button>
          <span className="font-['Mouse_Memoirs'] text-lg text-[#C5FAD5] px-3 py-1 rounded bg-[#103D29] border-2 border-[#4EA87A]/50 shadow-[1px_1px_0px_#000]">
            PAGES {String(currentSpreadIndex + 1).padStart(2, '0')} / {String(totalSpreads).padStart(2, '0')}
          </span>
          <button 
            onClick={flipNext}
            disabled={currentSpreadIndex >= totalSpreads - 1 || isOpening || isClosing}
            className={`px-3 py-1 rounded bg-[#FFEE32] text-[#121814] hover:bg-[#00F0FF] font-['Mouse_Memoirs'] text-lg uppercase tracking-wider border-2 border-black shadow-[2px_2px_0px_#000] hover:translate-x-0.5 hover:translate-y-0.5 transition-all cursor-pointer ${
              currentSpreadIndex >= totalSpreads - 1 || isOpening || isClosing ? 'opacity-30 cursor-not-allowed' : ''
            }`}
          >
            NEXT →
          </button>
        </div>
      </div>
    </div>
  );
}
