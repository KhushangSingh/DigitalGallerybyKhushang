import fs from 'fs';

function cleanSvg(inputPath, outputPath, pathsToRemovePred) {
  let content = fs.readFileSync(inputPath, 'utf8');
  let removed = 0;
  
  content = content.replace(/<path d="([^"]+)" fill="([^"]+)" transform="translate\(([^)]+)\)"\/>/g, (match, d, fill, tr) => {
    if (pathsToRemovePred(d, fill, tr)) {
      removed++;
      return '';
    }
    return match;
  });

  fs.writeFileSync(outputPath, content, 'utf8');
  console.log(`${inputPath} -> ${outputPath}: Removed ${removed} background paths`);
}

// In dark-lantern:
cleanSvg('public/icons/dark-lantern.svg', 'public/icons/dark-lantern.svg', (d, fill, tr) => {
  // Path 0: full canvas #E7E6E6
  if (tr === '0,0' && d.includes('1122 1402')) return true;
  // Path 2: #F9F8F8 at 0,0
  if (tr === '0,0' && fill === '#F9F8F8') return true;
  // Path 3: #EFEFEF at 0,0
  if (tr === '0,0' && fill === '#EFEFEF') return true;
  // Path 4: #E5E5E6 at 0,0
  if (tr === '0,0' && fill === '#E5E5E6') return true;
  return false;
});

// In light-sconce:
cleanSvg('public/icons/light-sconce.svg', 'public/icons/light-sconce.svg', (d, fill, tr) => {
  // Path 0: full canvas #EDEDED
  if (tr === '0,0' && d.includes('1122 1402')) return true;
  // Path 1: #FDFDFD at 0,0
  if (tr === '0,0' && fill === '#FDFDFD') return true;
  return false;
});
