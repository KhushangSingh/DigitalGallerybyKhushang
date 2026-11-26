const fs = require('fs');
const https = require('https');
const path = require('path');

const booksData = [
  {
    folder: 'book-1',
    images: {
      'plate-1.jpg': 'https://images.unsplash.com/photo-1579783901586-d88db74b4fe4?w=1000&q=80',
      'plate-2.jpg': 'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?w=1000&q=80',
      'plate-3.jpg': 'https://images.unsplash.com/photo-1580136579312-94651dfd596d?w=1000&q=80',
      'plate-4.jpg': 'https://images.unsplash.com/photo-1580136607993-fd598cf5c4f5?w=1000&q=80'
    }
  },
  {
    folder: 'book-2',
    images: {
      'plate-1.jpg': 'https://images.unsplash.com/photo-1577720643272-265f09367456?w=1000&q=80',
      'plate-2.jpg': 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=1000&q=80',
      'plate-3.jpg': 'https://images.unsplash.com/photo-1579783483458-83d02161294e?w=1000&q=80',
      'plate-4.jpg': 'https://images.unsplash.com/photo-1579783928621-7a13d66a62d1?w=1000&q=80'
    }
  },
  {
    folder: 'book-3',
    images: {
      'plate-1.jpg': 'https://images.unsplash.com/photo-1577083552792-a0d461cb1dd6?w=1000&q=80',
      'plate-2.jpg': 'https://images.unsplash.com/photo-1576769267415-9642010aa962?w=1000&q=80',
      'plate-3.jpg': 'https://images.unsplash.com/photo-1582561424760-0321d75e81fa?w=1000&q=80',
      'plate-4.jpg': 'https://images.unsplash.com/photo-1580136608079-72029d0de130?w=1000&q=80'
    }
  },
  {
    folder: 'book-4',
    images: {
      'plate-1.jpg': 'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?w=1000&q=80',
      'plate-2.jpg': 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1000&q=80',
      'plate-3.jpg': 'https://images.unsplash.com/photo-1580136579312-94651dfd596d?w=1000&q=80',
      'plate-4.jpg': 'https://images.unsplash.com/photo-1577720643272-265f09367456?w=1000&q=80'
    }
  },
  {
    folder: 'book-5',
    images: {
      'plate-1.jpg': 'https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?w=1000&q=80',
      'plate-2.jpg': 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=1000&q=80',
      'plate-3.jpg': 'https://images.unsplash.com/photo-1576769267415-9642010aa962?w=1000&q=80',
      'plate-4.jpg': 'https://images.unsplash.com/photo-1580136608079-72029d0de130?w=1000&q=80'
    }
  },
  {
    folder: 'book-6',
    images: {
      'plate-1.jpg': 'https://images.unsplash.com/photo-1579783928621-7a13d66a62d1?w=1000&q=80',
      'plate-2.jpg': 'https://images.unsplash.com/photo-1578301978693-85fa9c0320b9?w=1000&q=80',
      'plate-3.jpg': 'https://images.unsplash.com/photo-1582561424760-0321d75e81fa?w=1000&q=80',
      'plate-4.jpg': 'https://images.unsplash.com/photo-1579783901586-d88db74b4fe4?w=1000&q=80'
    }
  }
];

function download(url, dest) {
  return new Promise((resolve) => {
    const file = fs.createWriteStream(dest);
    const req = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } }, res => {
      if (res.statusCode === 200) {
        res.pipe(file);
        file.on('finish', () => { file.close(); resolve(true); });
      } else {
        file.close();
        fs.unlink(dest, () => resolve(false));
      }
    });
    req.setTimeout(8000, () => {
      req.destroy();
      file.close();
      fs.unlink(dest, () => resolve(false));
    });
    req.on('error', () => {
      file.close();
      fs.unlink(dest, () => resolve(false));
    });
  });
}

(async () => {
  const fallbackSource = path.join(__dirname, '..', 'public', 'artworks', 'test-art.jpg');

  for (const b of booksData) {
    const bDir = path.join(__dirname, '..', 'public', 'artworks', b.folder);
    if (!fs.existsSync(bDir)) fs.mkdirSync(bDir, { recursive: true });
    for (const [filename, url] of Object.entries(b.images)) {
      const dest = path.join(bDir, filename);
      if (!fs.existsSync(dest) || fs.statSync(dest).size < 1000) {
        process.stdout.write(`Downloading ${b.folder}/${filename}... `);
        const ok = await download(url, dest);
        if (ok) {
          console.log('OK');
        } else {
          console.log('Fallback copy');
          if (fs.existsSync(fallbackSource)) {
            fs.copyFileSync(fallbackSource, dest);
          }
        }
      } else {
        console.log(`Exists: ${b.folder}/${filename}`);
      }
    }
  }
  console.log('All books populated with artwork images!');
})();
