// Two loose paper faces precede the fixed right-hand rear board.
export function sketchbookEndSpread(artworkCount) {
  return Math.ceil((artworkCount + 2) / 2);
}

export function sketchbookSpread(artwork, spread) {
  const finalSpread = sketchbookEndSpread(artwork.length);
  const leftIndex = spread * 2 - 1;
  const rightIndex = spread * 2;
  return {
    leftPage: artwork[leftIndex] || null,
    rightPage: artwork[rightIndex] || null,
    isLeftSpecial: spread === 0 ? 'insideCover' : leftIndex >= artwork.length + 2 ? 'rearLiner' : null,
    isRightSpecial: spread === finalSpread ? 'insideBackCover' : null,
  };
}
