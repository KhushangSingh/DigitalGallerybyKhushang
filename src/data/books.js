/**
 * Khushang Singh — Art & Sketchbook Catalog
 * 
 * Modular architecture:
 * Curated masterwork sketchbooks with 8 horizontal plates per book (4 spreads each).
 * High-resolution 1.45:1 landscape plates for realistic heavy-GSM page turning.
 * Funky, maximalist, cosmic, cyberpunk, anime, and studio doodle collections.
 */

export const BOOKS = [
  {
    id: 'cosmic-horizons',
    volume: 'Vol. 01',
    title: 'Cosmic Horizons & Astral Nebulas',
    artist: 'Khushang Singh',
    year: '2024',
    category: 'Deep Cosmos & Astrophotography',
    medium: 'JWST Infrared & Composite Deep Field',
    artCount: '8 Pages',
    dimensions: 'Vertical Portrait',
    description: 'Breathtaking deep-space nebulae, starburst clusters, and cosmic stellar nurseries captured across the ultraviolet and infrared spectrum.',
    cover: {
      image: '/book-covers/1057431187526565360.webp',
      spineColor: '#0E1726',
      spineTextColor: '#38BDF8',
      coverBorderColor: '#1E293B',
      accentColor: '#0EA5E9',
      paperTint: '#0B1120',
      label: 'COSMOS'
    },
    colophon: {
      edition: 'Studio Khushang Singh · Folio 01',
      paperType: 'Ultra-Gloss Archival Astral Print'
    },
    startDate: 'January 2024',
    endDate: 'April 2024',
    quotation: '“Somewhere, something incredible is waiting to be known.”',
    quoteAuthor: 'Carl Sagan',
    pages: [
      {
        id: 'p1',
        title: 'Cosmic Cliffs of Carina',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'NIRCam & MIRI Infrared Composite',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-1/plate-1-jpg.webp',
        notes: 'Towering gaseous peaks in the Carina Nebula sparkling with hundreds of newly born infant stars.'
      },
      {
        id: 'p2',
        title: 'Pillars of Creation',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Near-Infrared Active Stellar Nursery',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-1/plate-2-jpg.webp',
        notes: 'Colossal columns of cool interstellar gas and dust in the Eagle Nebula, 6,500 light-years away.'
      },
      {
        id: 'p3',
        title: 'Giant Starburst Cluster NGC 3603',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Wide Field Planetary Deep Exposure',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-1/plate-3-jpg.webp',
        notes: 'Dense super-cluster harboring some of the most massive luminous stars known in our Milky Way.'
      },
      {
        id: 'p4',
        title: 'Neon Thermal Geometry',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Chroma Thermal Gradient & Digital Vector',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-1/plate-4-jpg.webp',
        notes: 'Vibrant false-color heat dissipation study mapping kinetic facial geometry in blazing amber.'
      },
      {
        id: 'p5',
        title: 'Stellar Jets in the Cosmic Web',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Deep Field Emission Line Composite',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-1/plate-5-jpg.webp',
        notes: 'Bipolar proto-stellar outflows cutting through dense molecular gas filaments.'
      },
      {
        id: 'p6',
        title: 'Midnight Studio Overlooking City Lights',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Digital Matte Painting & Ambient Glow',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-1/plate-6-jpg.webp',
        notes: 'The creative nocturne: dual displays glowing softly against the endless skyline of a rainy metropolis.'
      },
      {
        id: 'p7',
        title: 'Bay Window Night Sanctuary',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Digital Illustration & Volumetric Light',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-1/plate-7-jpg.webp',
        notes: 'A quiet high-rise sanctuary bathed in soft blues, ambient neon reflections, and midnight mist.'
      },
      {
        id: 'p8',
        title: 'Spectral Thermal Expression',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Thermal Spectrum & Neon Overlay',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-1/plate-8-jpg.webp',
        notes: 'Expressive cybernetic study analyzing high-intensity heat contours on kinetic facial silhouettes.'
      }
    ]
  },
  {
    id: 'retro-futurism',
    volume: 'Vol. 02',
    title: 'Retro-Futurism & Shonen Legends',
    artist: 'Khushang Singh',
    year: '2024',
    category: 'Retro Sci-Fi & Manga',
    medium: 'NASA JPL Lithographs & Shonen Ink',
    artCount: '8 Pages',
    dimensions: 'Vertical Portrait',
    description: 'Iconic retro-futuristic travel posters celebrating humanity’s greatest planetary voyages paired with legendary manga heroes.',
    cover: {
      image: '/book-covers/download-35.webp',
      spineColor: '#7C2D12',
      spineTextColor: '#FDBA74',
      coverBorderColor: '#9A3412',
      accentColor: '#FB923C',
      paperTint: '#FFF7ED',
      label: 'SCI-FI'
    },
    colophon: {
      edition: 'Studio Khushang Singh · Folio 02',
      paperType: 'Heavyweight Matte Lithograph Stock'
    },
    startDate: 'March 2024',
    endDate: 'June 2024',
    quotation: '“The sky is not the limit, it’s just the view.”',
    quoteAuthor: 'Neil deGrasse Tyson',
    pages: [
      {
        id: 'p1',
        title: 'The Grand Tour — Outer Planets',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Retro-Futuristic Screenprint Litho',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-2/plate-1-jpg.webp',
        notes: 'NASA JPL tribute commemorating the rare planetary alignment that sent Voyager past Jupiter, Saturn, Uranus, and Neptune.'
      },
      {
        id: 'p2',
        title: 'Mars — Historic Sites & Agriculture',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Mid-Century Modern Travel Poster',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-2/plate-2-jpg.webp',
        notes: 'Visionary retro travel poster depicting human exploration, biodomes, and ancient red planet valleys.'
      },
      {
        id: 'p3',
        title: 'Europa — Ocean Beneath the Ice',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Vintage Offset Lithograph',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-2/plate-3-jpg.webp',
        notes: 'Astonishing subterranean marine world awaiting discovery below the cracked ice shell of Jupiter’s moon.'
      },
      {
        id: 'p4',
        title: 'Naruto Uzumaki — Way of the Shinobi',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Dynamic Manga Ink & Vibrant Gouache',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-2/plate-4-jpg.webp',
        notes: 'Unwavering determination and vibrant orange chakra energy capturing the spirit of never giving up.'
      },
      {
        id: 'p5',
        title: 'Code Geass — The Rebellion Strategy',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Dramatic Key Visual & Shaded Cel',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-2/plate-5-jpg.webp',
        notes: 'Intense psychological duel and royal theatrical drama led by the master of the Geass command.'
      },
      {
        id: 'p6',
        title: 'Kepler-16b — Where Your Shadow Has Company',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Retro Screenprint & Dual-Sun Gradient',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-2/plate-6-jpg.webp',
        notes: 'Circumbinary exoplanet orbiting two suns where every traveler casts a double shadow on alien sands.'
      },
      {
        id: 'p7',
        title: 'Hunter x Hunter — Hunter Exam Expedition',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Adventure Key Visual & Clean Linework',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-2/plate-7-jpg.webp',
        notes: 'Gon, Killua, Kurapika, and Leorio embarking into the dangerous, wonder-filled world of professional Hunters.'
      },
      {
        id: 'p8',
        title: 'The Apothecary Diaries — Maomao’s Curiosities',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Imperial Color Palette & Herbalist Aesthetic',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-2/plate-8-jpg.webp',
        notes: 'Sharp intellect and medical eccentricities unraveling court mysteries inside the imperial rear palace.'
      }
    ]
  },
  {
    id: 'cyberpunk-tokyo',
    volume: 'Vol. 03',
    title: 'Cyberpunk Tokyo & Neon Nocturnes',
    artist: 'Khushang Singh',
    year: '2024',
    category: 'Neon Concept Art',
    medium: 'Digital Glow, Synthwave & Matte Painting',
    artCount: '8 Pages',
    dimensions: 'Vertical Portrait',
    description: 'Electric rain-soaked alleys, high-tech hacker dens, and midnight cyber-lofi cityscapes humming with neon vibrancy.',
    cover: {
      image: '/book-covers/1141099625184757042.webp',
      spineColor: '#1E1035',
      spineTextColor: '#E879F9',
      coverBorderColor: '#3B0764',
      accentColor: '#C084FC',
      paperTint: '#180B26',
      label: 'CYBER'
    },
    colophon: {
      edition: 'Studio Khushang Singh · Folio 03',
      paperType: 'Matte Coated Cyber-Lustre Stock'
    },
    startDate: 'May 2024',
    endDate: 'August 2024',
    quotation: '“The future is already here — it’s just not evenly distributed.”',
    quoteAuthor: 'William Gibson',
    pages: [
      {
        id: 'p1',
        title: 'Night City Edgerunner',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Neon Cel Art & Cyberpunk Aesthetic',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-3/plate-1-jpg.webp',
        notes: 'Adrenaline-soaked chrome and high-contrast yellow hues from the brutal streets of Night City.'
      },
      {
        id: 'p2',
        title: 'Cybernetic Thermal Scan',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Ultraviolet Thermal Imaging',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-3/plate-2-jpg.webp',
        notes: 'Futuristic biometric facial scan mapping synthetic neural flows and optic sensory nodes.'
      },
      {
        id: 'p3',
        title: 'Neon Gamer Studio Skylight',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Digital Matte Concept & Neon Glow',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-3/plate-3-jpg.webp',
        notes: 'Immersive battlestation overlooking the glowing towers and holographic billboards of a 2077 metropolis.'
      },
      {
        id: 'p4',
        title: 'City Night Creative Loft',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Ambient Digital Illustration',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-3/plate-4-jpg.webp',
        notes: 'Late night code and design flow surrounded by warm desktop lights and distant skyscraper beacons.'
      },
      {
        id: 'p5',
        title: 'Rainy Bay Window Reflection',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Volumetric Lofi City Atmosphere',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-3/plate-5-jpg.webp',
        notes: 'Water droplets trickling down panoramic glass overlooking misty neon bridges and tranquil riverbanks.'
      },
      {
        id: 'p6',
        title: 'ClanForge Obsidian Studio',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Dark Minimalist Architectural Render',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-3/plate-6-jpg.webp',
        notes: 'Sleek matte black workstation with mechanical keyboard and focused overhead pendant lighting.'
      },
      {
        id: 'p7',
        title: 'Midnight Desk Synthesis',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Warm Isometric Studio Scene',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-3/plate-7-jpg.webp',
        notes: 'Cozy study sanctuary illuminated by brass desk lamp and glowing digital canvases.'
      },
      {
        id: 'p8',
        title: 'Daft Punk — Discovery Retro Homage',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Synthwave Chrome & Hologram Finish',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-3/plate-8-jpg.webp',
        notes: 'Legendary robotic helmet duo reflecting multicolored disco lasers and cosmic anime nostalgia.'
      }
    ]
  },
  {
    id: 'otaku-chronicles',
    volume: 'Vol. 04',
    title: 'Otaku Chronicles & Iconic Frames',
    artist: 'Khushang Singh',
    year: '2024',
    category: 'Anime & Storyboard Art',
    medium: 'Animation Cel, Gouache & Key Animation',
    artCount: '8 Pages',
    dimensions: 'Vertical Portrait',
    description: 'A curated journey through the masterworks of Japanese animation — timeless cinematic moments, emotional vistas, and legendary storyboards.',
    cover: {
      image: '/book-covers/download-56.webp',
      spineColor: '#164E63',
      spineTextColor: '#67E8F9',
      coverBorderColor: '#0E7490',
      accentColor: '#22D3EE',
      paperTint: '#ECFEFF',
      label: 'ANIME'
    },
    colophon: {
      edition: 'Studio Khushang Singh · Folio 04',
      paperType: 'Studio Cel-Finish High Tone Rag'
    },
    startDate: 'July 2024',
    endDate: 'October 2024',
    quotation: '“Art is not what you see, but what you make others see.”',
    quoteAuthor: 'Edgar Degas',
    pages: [
      {
        id: 'p1',
        title: 'Your Name — The Twilight Divide',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Cinematic Sky Gouache & Shinkai Palette',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-4/plate-1-jpg.webp',
        notes: 'Tiamat comet splitting the golden twilight sky above Lake Itomori as two fates intertwine across time.'
      },
      {
        id: 'p2',
        title: 'Cowboy Bebop — See You Space Cowboy',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Jazz Noir Cel & Smoked Amber Wash',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-4/plate-2-jpg.webp',
        notes: 'Spike Spiegel strolling under neon shadows with his signature laissez-faire swagger and jazz trumpet melancholy.'
      },
      {
        id: 'p3',
        title: 'Blue Period — Shibuya in Blue Light',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Heavy Impasto Oil on Canvas Texture',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-4/plate-3-jpg.webp',
        notes: 'The intoxicating morning when Yatora first sees the quiet blue streets of Shibuya and discovers his soul in oil paint.'
      },
      {
        id: 'p4',
        title: 'Spirited Away — Train over Flooded Rails',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Ghibli Watercolor & Traditional Cel Art',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-4/plate-4-jpg.webp',
        notes: 'Chihiro and No-Face riding the gentle sea railway through the boundless mirrored waters of the spirit realm.'
      },
      {
        id: 'p5',
        title: 'Witch Hat Atelier — Ink of Magic',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Classical Engraving & Fine Dip-Pen Ink',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-4/plate-5-jpg.webp',
        notes: 'Exquisite crosshatching and whimsical spell circles drawn with magical silvered fountain pens.'
      },
      {
        id: 'p6',
        title: 'Ranking of Kings — The Bravest Heart',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Storybook Crayon & Radiant Tempera',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-4/plate-6-jpg.webp',
        notes: 'Prince Bojji and loyal Kage standing tall against adversity with pure innocence and noble courage.'
      },
      {
        id: 'p7',
        title: 'Death Note — The Apple of Justice',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'High-Contrast Chiaroscuro & Pen Hatch',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-4/plate-7-jpg.webp',
        notes: 'Ryuk’s sinister silhouette looming over Light Yagami in a tense cat-and-mouse battle of cosmic intellect.'
      },
      {
        id: 'p8',
        title: 'Attack on Titan — Freedom’s Horizon',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Brutal Line Weight & Dramatic Charcoal',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-4/plate-8-jpg.webp',
        notes: 'The Scout Regiment gazing across the endless sea, questioning what truly lies beyond the walls.'
      }
    ]
  },
  {
    id: 'studio-sketches',
    volume: 'Vol. 05',
    title: 'Kinetic Doodles & Pop Energy',
    artist: 'Khushang Singh',
    year: '2024',
    category: 'Dynamic Ink & Pop Culture',
    medium: 'Ballpoint, Brush Pen & Marker Sketch',
    artCount: '8 Pages',
    dimensions: 'Vertical Portrait',
    description: 'Loose, frantic, unfiltered creative dumps: kinetic acrobatics, expressive portraits, athletic courts, and everyday doodles.',
    cover: {
      image: '/book-covers/download-15.webp',
      spineColor: '#831843',
      spineTextColor: '#F472B6',
      coverBorderColor: '#9D174D',
      accentColor: '#EC4899',
      paperTint: '#FDF2F8',
      label: 'SKETCH'
    },
    colophon: {
      edition: 'Studio Khushang Singh · Folio 05',
      paperType: 'Cream Rough Tooth Studio Sketch Paper'
    },
    startDate: 'August 2024',
    endDate: 'November 2024',
    quotation: '“Don’t think about making art, just get it done. Let everyone else decide if it’s good or bad.”',
    quoteAuthor: 'Andy Warhol',
    pages: [
      {
        id: 'p1',
        title: 'Spider-Man — Kinetic Skyline Swing',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Dynamic Comic Ink & Vibrant Red Wash',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-5/plate-1-jpg.webp',
        notes: 'Acrobatic foreshortening and electric web tension soaring across towering Manhattan skyscrapers.'
      },
      {
        id: 'p2',
        title: 'Heroic Anatomy Gesture',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Raw Black Brush Pen & Charcoal Scribble',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-5/plate-2-jpg.webp',
        notes: 'Muscular balance and dynamic tension captured in under 90 seconds without a single pencil guideline.'
      },
      {
        id: 'p3',
        title: 'Expressive Ink Portrait Profile',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Japanese Dip Pen & India Ink Wash',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-5/plate-3-jpg.webp',
        notes: 'Bold emotive brush strokes defining jaw contour, intense gaze, and windblown hair.'
      },
      {
        id: 'p4',
        title: 'Open Studio Sketchbook',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Field Photography & Studio Workspace',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-5/plate-4-jpg.webp',
        notes: 'The tangible magic of open cream pages, drafting pencils, and morning coffee stains.'
      },
      {
        id: 'p5',
        title: 'Sunset Hardwood Basketball Court',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Warm Golden Hour Photography',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-5/plate-5-jpg.webp',
        notes: 'Sunlight streaming across the polished court floorboards through tall gymnasium windows.'
      },
      {
        id: 'p6',
        title: 'Volleyball Spike — Peak Flight',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Kinetic Shonen Sports Pose',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-5/plate-6-jpg.webp',
        notes: 'Suspended mid-air at the highest apex of a vertical leap, locking eyes on the defense block.'
      },
      {
        id: 'p7',
        title: 'Street Court Afternoon Hoops',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Urban Photography & Sunlight Lens Flare',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-5/plate-7-jpg.webp',
        notes: 'Chain-link fences, worn asphalt rims, and long afternoon shadows on the neighbourhood court.'
      },
      {
        id: 'p8',
        title: 'Wanderlust Explorer Journal',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Vintage Camera, Compasses & Travel Notes',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-5/plate-8-jpg.webp',
        notes: 'Map pins, analog film rolls, and compass readings plotted for the next great mountain trek.'
      }
    ]
  },
  {
    id: 'shonen-pulse',
    volume: 'Vol. 06',
    title: 'Celestial Horizons & Shonen Pulse',
    artist: 'Khushang Singh',
    year: '2024',
    category: 'Modern Manga & Concept Art',
    medium: 'Digital Ink, Screen Tones & Key Visuals',
    artCount: '8 Pages',
    dimensions: 'Vertical Portrait',
    description: 'Explosive combat choreography, unbreakable willpower, and whimsical daily-life charm from beloved modern manga folios.',
    cover: {
      image: '/book-covers/download-36.webp',
      spineColor: '#3F1500',
      spineTextColor: '#FDBA74',
      coverBorderColor: '#5C1D00',
      accentColor: '#F97316',
      paperTint: '#FFFBEB',
      label: 'SHONEN'
    },
    colophon: {
      edition: 'Studio Khushang Singh · Folio 06',
      paperType: 'Heavyweight Coated Comic Book Plate Stock'
    },
    startDate: 'September 2024',
    endDate: 'December 2024',
    quotation: '“If you don’t take risks, you can’t create a future.”',
    quoteAuthor: 'Monkey D. Luffy',
    pages: [
      {
        id: 'p1',
        title: 'Keyvisuals — Cyber Guardian',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Sci-Fi Key Art & Neon Holographic Wash',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-6/plate-1-jpg.webp',
        notes: 'Futuristic armored hero guarding the cybernetic frontier against rogue cosmic storms.'
      },
      {
        id: 'p2',
        title: 'Demon Slayer — Sun Breathing Stance',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Traditional Ukiyo-e Waves & Flaming Blade',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-6/plate-2-jpg.webp',
        notes: 'Tanjiro Kamado unleashing fiery Hinokami Kagura arcs against the moonlit mountain forest.'
      },
      {
        id: 'p3',
        title: 'Jujutsu Kaisen — Limitless Void',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Infinite Domain Expansion Blue Energy',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-6/plate-3-jpg.webp',
        notes: 'Satoru Gojo pulling down his blindfold to unleash the boundless information of the Six Eyes.'
      },
      {
        id: 'p4',
        title: 'One Punch Man — The Serious Punch',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Shockwave Screen Tones & Massive Impact Ink',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-6/plate-4-jpg.webp',
        notes: 'Saitama parting cloud systems across half the globe with effortless, deadpan perfection.'
      },
      {
        id: 'p5',
        title: 'Vinland Saga — The True Warrior',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Gritty Nordic Crosshatching & Cold Steel Ink',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-6/plate-5-jpg.webp',
        notes: 'Thorfinn discovering that a true warrior needs no sword to defend what is precious.'
      },
      {
        id: 'p6',
        title: 'Yotsuba&! — Today Is Always the Most Fun',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Joyful Clean Linework & Summer Sunlight',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-6/plate-6-jpg.webp',
        notes: 'Green pigtails, cicada songs, cardboard robot suits, and the pure uninhibited wonder of childhood.'
      },
      {
        id: 'p7',
        title: 'Delicious in Dungeon — Gourmet Feast',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Whimsical Fantasy Line & Cooking Colors',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-6/plate-7-jpg.webp',
        notes: 'Laios and the party savoring monster delicacies cooked deep inside the enchanted subterranean labyrinth.'
      },
      {
        id: 'p8',
        title: 'Sweat & Soap — Scent of True Warmth',
        artist: 'Khushang Singh',
        year: '2024',
        medium: 'Tender Romance Watercolor & Soft Pastel',
        dimensions: 'Landscape 1.45:1',
        image: '/artwork-webp/artworks/book-6/plate-8-jpg.webp',
        notes: 'Wholesome everyday office romance blossoming between two gentle, earnest hearts.'
      }
    ]
  }
];
