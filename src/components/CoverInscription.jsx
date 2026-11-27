import React from 'react';
import { Vector3 } from 'three';
import { coverTextColors, PAGE_HEIGHT, PAGE_WIDTH } from '../utils/bookDimensions.js';

export function placeCoverInscription(element, side, meshes, frame) {
  if (!element) return;
  const mesh = side === 'front' ? meshes.staticLeft : meshes.staticRight;
  if (!side || !mesh?.visible || meshes.turningGroup?.visible) {
    element.hidden = true;
    return;
  }
  const left = side === 'front' ? -PAGE_WIDTH : 0;
  const topLeft = mesh.localToWorld(new Vector3(left, PAGE_HEIGHT / 2, 0)).project(frame.camera);
  const bottomRight = mesh.localToWorld(new Vector3(left + PAGE_WIDTH, -PAGE_HEIGHT / 2, 0)).project(frame.camera);
  const px = (ndc) => (ndc + 1) * frame.width / 2;
  const py = (ndc) => (1 - ndc) * frame.height / 2;
  Object.assign(element.style, {
    left: px(topLeft.x) + 'px',
    top: py(topLeft.y) + 'px',
    width: (px(bottomRight.x) - px(topLeft.x)) + 'px',
    height: (py(bottomRight.y) - py(topLeft.y)) + 'px',
  });
  element.dataset.side = side;
  element.hidden = false;
}

export default function CoverInscription({ element, book, inscription, backOwner }) {
  const color = book.cover?.spineColor || '#3A281E';
  const { primary, muted } = coverTextColors(color);
  return (
    <div ref={element} hidden aria-hidden="true" className="gallery-inside-cover"
      style={{ '--cover-color': color, '--cover-ink': primary, '--cover-muted': muted }}>
      <div className="gallery-inside-front">
        <p className="gallery-cover-owner">{book.artist}</p>
        <div className="gallery-cover-quote">
          <p>{inscription.text}</p>
          {inscription.author && <p className="gallery-cover-author">— {inscription.author}</p>}
        </div>
        <div className="gallery-cover-caption">
          <p>{book.title}</p>
          <p className="gallery-cover-date">{[book.startDate, book.endDate].filter(Boolean).join(' – ')}</p>
        </div>
      </div>
      <div className="gallery-inside-back">
        <p>EX LIBRIS · {backOwner}</p>
        <p className="gallery-cover-fin">Finis · End of Sketchbook</p>
      </div>
    </div>
  );
}
