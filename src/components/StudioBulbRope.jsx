import React, { useState, useRef, useEffect, useCallback } from 'react';

// Physics parameters adapted from LampPullRope Verlet simulation
const SEGMENTS = 16;
const ITER = 18; // Length constraint relaxation passes
const REST_ROPE_LENGTH = 82; // Hanging length beside bulb
const ANCHOR_X = 108; // X coordinate of switch eyelet ring on the brass socket
const ANCHOR_Y = 68;  // Y coordinate on socket side
const PULL_TRIGGER_DISTANCE = 20; // Distance pulled down to trigger switch mid-drag
const MAX_STRETCH = 110; // Max downward stretch limit

export const StudioBulbRope = () => {
  // Sync state with DOM document.documentElement (dark class)
  const [isLit, setIsLit] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [initialHintVisible, setInitialHintVisible] = useState(true);
  const [isFlashing, setIsFlashing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const fixtureRef = useRef(null);
  const bulbRef = useRef(null);
  const isDraggingRef = useRef(false);
  const hasSwitchedThisPullRef = useRef(false);
  const startCoordRef = useRef({ x: 0, y: 0 });
  const lastMoveTimeRef = useRef(Date.now());
  const lastMovePosRef = useRef({ x: 0, y: 0 });
  const releaseVelocityRef = useRef({ vx: 0, vy: 0 });
  const pointerDownTimeRef = useRef(0);
  const activeTransitionRef = useRef(null);
  const isLitRef = useRef(true);
  const executeToggleRef = useRef(null);

  // Sync initial theme from document on mount
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const themeParam = urlParams.get('theme');
      if (themeParam === 'dark') {
        document.documentElement.classList.add('dark');
        try { localStorage.setItem('art-portfolio-theme', 'dark'); } catch (e) {}
      } else if (themeParam === 'light') {
        document.documentElement.classList.remove('dark');
        try { localStorage.setItem('art-portfolio-theme', 'light'); } catch (e) {}
      }

      const isDark = document.documentElement.classList.contains('dark');
      const initialLit = !isDark;
      isLitRef.current = initialLit;
      setIsLit(initialLit);

      // Listen for external class changes
      const observer = new MutationObserver(() => {
        const currentlyDark = document.documentElement.classList.contains('dark');
        const currentlyLit = !currentlyDark;
        if (isLitRef.current !== currentlyLit) {
          isLitRef.current = currentlyLit;
          setIsLit(currentlyLit);
        }
      });

      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['class']
      });

      return () => observer.disconnect();
    }
  }, []);

  // Show rope instruction hint for 3 seconds on initial load
  useEffect(() => {
    const timer = setTimeout(() => {
      setInitialHintVisible(false);
    }, 3200);
    return () => clearTimeout(timer);
  }, []);

  // Synthesize tactile mechanical switch snap sound
  const playClickSound = useCallback((toLit) => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const t = ctx.currentTime;

      // 1. High-frequency switch snap transient
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(toLit ? 1750 : 1150, t);
      osc1.frequency.exponentialRampToValueAtTime(toLit ? 520 : 310, t + 0.04);
      gain1.gain.setValueAtTime(0.24, t);
      gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.042);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(t);
      osc1.stop(t + 0.045);

      // 2. Resonant metallic click body
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'square';
      osc2.frequency.setValueAtTime(toLit ? 440 : 330, t + 0.005);
      osc2.frequency.exponentialRampToValueAtTime(140, t + 0.06);
      gain2.gain.setValueAtTime(0.001, t + 0.005);
      gain2.gain.linearRampToValueAtTime(0.16, t + 0.012);
      gain2.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(t + 0.005);
      osc2.stop(t + 0.07);
    } catch (e) {}
  }, []);

  // Main Toggle Function (Brighten vs Dull) - Always reads live DOM state to prevent stale closures
  const executeToggle = useCallback(() => {
    if (typeof document === 'undefined') return;

    // 1. Always evaluate next state dynamically from live DOM class (source of truth)
    const isCurrentlyDark = document.documentElement.classList.contains('dark');
    const nextLit = isCurrentlyDark; // If currently dark, next state is lit (ON); if lit, next is dull (OFF)
    const willBeDark = !nextLit;

    isLitRef.current = nextLit;
    setIsLit(nextLit);

    playClickSound(nextLit);
    setIsFlashing(true);
    setTimeout(() => setIsFlashing(false), 220);

    // 2. Abort any previous running View Transition immediately
    if (activeTransitionRef.current) {
      try {
        activeTransitionRef.current.skipTransition();
      } catch (e) {}
      activeTransitionRef.current = null;
    }

    // 3. Immediately apply class to DOM so UI updates instantaneously with zero delay
    if (willBeDark) {
      document.documentElement.classList.add('dark');
      try { localStorage.setItem('art-portfolio-theme', 'dark'); } catch (e) {}
    } else {
      document.documentElement.classList.remove('dark');
      try { localStorage.setItem('art-portfolio-theme', 'light'); } catch (e) {}
    }

    // 4. Get exact screen coordinates of bulb center
    let originX = window.innerWidth - 65;
    let originY = 115;
    if (bulbRef.current) {
      const rect = bulbRef.current.getBoundingClientRect();
      originX = rect.left + rect.width / 2;
      originY = rect.top + rect.height / 2;
    }

    const maxDist = Math.hypot(
      Math.max(originX, window.innerWidth - originX),
      Math.max(originY, window.innerHeight - originY)
    );

    // 5. Flare bloom element
    const bloom = document.getElementById('lamp-flare-bloom');
    if (bloom) {
      bloom.style.left = `${originX}px`;
      bloom.style.top = `${originY}px`;
      bloom.style.width = '34px';
      bloom.style.height = '34px';
      bloom.style.backgroundColor = nextLit ? '#FFEE32' : '#2A3B32';
      bloom.style.boxShadow = nextLit
        ? '0 0 55px 28px rgba(255, 238, 50, 0.95), 0 0 100px 50px rgba(255, 94, 26, 0.70)'
        : '0 0 30px 15px rgba(20, 30, 25, 0.8)';

      bloom.animate([
        { opacity: 0, transform: 'translate(-50%, -50%) scale(0.6)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(2.8)', offset: 0.35 },
        { opacity: 0, transform: 'translate(-50%, -50%) scale(4.2)' }
      ], {
        duration: 480,
        easing: 'cubic-bezier(0.16, 1, 0.3, 1)'
      });
    }

    // 6. View Transitions API (only when NOT continuously dragging to avoid freezing interaction)
    if (!isDraggingRef.current && document.startViewTransition) {
      try {
        const transition = document.startViewTransition(() => {
          // DOM state is already applied above
        });
        activeTransitionRef.current = transition;

        if (transition.ready) {
          transition.ready.then(() => {
            document.documentElement.animate(
              {
                clipPath: [
                  `circle(0px at ${originX}px ${originY}px)`,
                  `circle(${maxDist * 1.05}px at ${originX}px ${originY}px)`
                ]
              },
              {
                duration: 650,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)'
              }
            );
          }).catch(() => {});
        }
      } catch (e) {
        // Fallback already handled
      }
    }
  }, [playClickSound]);

  // Keep executeToggleRef always pointing to current function
  executeToggleRef.current = executeToggle;

  // Verlet Rope State
  const [ropePath, setRopePath] = useState(
    `M ${ANCHOR_X} ${ANCHOR_Y} L ${ANCHOR_X} ${ANCHOR_Y + REST_ROPE_LENGTH}`
  );
  const [handleState, setHandleState] = useState({
    x: ANCHOR_X,
    y: ANCHOR_Y + REST_ROPE_LENGTH,
    angle: 0
  });

  const ropeRef = useRef({
    pts: [],
    ax: ANCHOR_X,
    ay: ANCHOR_Y,
    len: REST_ROPE_LENGTH,
    dragging: false,
    tx: ANCHOR_X,
    ty: ANCHOR_Y + REST_ROPE_LENGTH,
    quiet: 0
  });

  const animFrameRef = useRef(null);
  const runningRef = useRef(false);

  // Initialize nodes
  const resetRope = useCallback(() => {
    const r = ropeRef.current;
    const seg = r.len / SEGMENTS;
    r.pts = [];
    for (let i = 0; i <= SEGMENTS; i++) {
      const y = r.ay + seg * i;
      r.pts.push({ x: r.ax, y, px: r.ax, py: y });
    }
    r.quiet = 0;
  }, []);

  if (ropeRef.current.pts.length === 0) {
    resetRope();
  }

  // Tighten rope nodes towards segment length
  const tightenRope = (r, k) => {
    const pts = r.pts;
    const seg = r.len / SEGMENTS;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-4;
      const cx = (a.x + (dx / d) * seg - b.x) * k;
      const cy = (a.y + (dy / d) * seg - b.y) * k;
      b.x += cx;
      b.y += cy;
      b.px += cx;
      b.py += cy;
    }
  };

  // Step Verlet Physics
  const stepRope = (r) => {
    const pts = r.pts;
    const seg = r.len / SEGMENTS;
    const friction = 0.98; // Fluid air resistance
    const g = 0.48; // Gravity

    for (let i = 1; i < pts.length; i++) {
      const p = pts[i];
      let vx = (p.x - p.px) * friction;
      let vy = (p.y - p.py) * friction;

      const sp = Math.hypot(vx, vy);
      if (sp > 16) {
        vx *= 16 / sp;
        vy *= 16 / sp;
      }

      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + g;
    }

    let tx = r.tx;
    let ty = r.ty;
    if (r.dragging) {
      const dx = tx - r.ax;
      const dy = ty - r.ay;
      const d = Math.hypot(dx, dy) || 1;
      const max = r.len + MAX_STRETCH;
      if (d > max) {
        tx = r.ax + (dx / d) * max;
        ty = r.ay + (dy / d) * max;
      }
    }

    const last = pts[pts.length - 1];

    for (let k = 0; k < ITER; k++) {
      pts[0].x = r.ax;
      pts[0].y = r.ay;

      if (r.dragging) {
        last.x = tx;
        last.y = ty;
      }

      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1e-4;
        const diff = (d - seg) / d;

        const wa = i === 0 ? 0 : 0.5;
        const wb = r.dragging && i === pts.length - 2 ? 0 : i === 0 ? 1 : 0.5;
        const s = wa + wb || 1;

        dx *= diff;
        dy *= diff;
        a.x += dx * (wa / s);
        a.y += dy * (wa / s);
        b.x -= dx * (wb / s);
        b.y -= dy * (wb / s);
      }
    }

    pts[0].x = r.ax;
    pts[0].y = r.ay;
    if (r.dragging) {
      last.x = tx;
      last.y = ty;
    }

    if (!r.dragging) {
      tightenRope(r, 0.42);
    }
  };

  // SVG Spline Generator
  const generateRopePath = (pts) => {
    if (pts.length < 2) return '';
    let d = 'M ' + pts[0].x.toFixed(1) + ' ' + pts[0].y.toFixed(1);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2;
      const my = (pts[i].y + pts[i + 1].y) / 2;
      d += ' Q ' + pts[i].x.toFixed(1) + ' ' + pts[i].y.toFixed(1) + ', ' + mx.toFixed(1) + ' ' + my.toFixed(1);
    }
    const l = pts[pts.length - 1];
    d += ' L ' + l.x.toFixed(1) + ' ' + l.y.toFixed(1);
    return d;
  };

  // Main Loop
  useEffect(() => {
    let isMounted = true;

    const stopLoop = () => {
      runningRef.current = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };

    const loop = () => {
      if (!runningRef.current || !isMounted) return;

      const r = ropeRef.current;
      stepRope(r);

      const pts = r.pts;
      if (pts.length >= 2) {
        setRopePath(generateRopePath(pts));

        const a = pts[pts.length - 2];
        const b = pts[pts.length - 1];
        const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI - 90;
        const clampedAngle = Math.max(-45, Math.min(45, ang));

        setHandleState({
          x: b.x,
          y: b.y,
          angle: clampedAngle
        });
      }

      let maxMove = 0;
      for (const q of pts) {
        maxMove = Math.max(maxMove, Math.abs(q.x - q.px), Math.abs(q.y - q.py));
      }

      if (!r.dragging && maxMove < 0.06) {
        r.quiet = (r.quiet || 0) + 1;
      } else {
        r.quiet = 0;
      }

      if (r.quiet > 45) {
        tightenRope(r, 1);
        for (const q of pts) {
          q.px = q.x;
          q.py = q.y;
        }
        stopLoop();
        return;
      }

      animFrameRef.current = requestAnimationFrame(loop);
    };

    const wake = () => {
      if (runningRef.current || !isMounted) return;
      runningRef.current = true;
      ropeRef.current.quiet = 0;
      animFrameRef.current = requestAnimationFrame(loop);
    };

    ropeRef.current.wake = wake;

    return () => {
      isMounted = false;
      stopLoop();
    };
  }, []);

  const wake = useCallback(() => {
    if (ropeRef.current?.wake) {
      ropeRef.current.wake();
    }
  }, []);

  // Pointer Down on Rope Handle
  const handlePointerDown = (e) => {
    e.preventDefault();
    e.stopPropagation();

    const r = ropeRef.current;
    const last = r.pts[r.pts.length - 1];
    if (!last) return;

    pointerDownTimeRef.current = Date.now();
    isDraggingRef.current = true;
    setIsDragging(true);
    hasSwitchedThisPullRef.current = false;

    startCoordRef.current = { x: e.clientX, y: e.clientY };
    lastMoveTimeRef.current = Date.now();
    lastMovePosRef.current = { x: e.clientX, y: e.clientY };
    releaseVelocityRef.current = { vx: 0, vy: 0 };

    r.dragging = true;
    r.tx = last.x;
    r.ty = last.y;

    wake();

    const onPointerMove = (moveEv) => {
      if (!isDraggingRef.current) return;

      const now = Date.now();
      const dt = Math.max(1, now - lastMoveTimeRef.current);
      const vx = ((moveEv.clientX - lastMovePosRef.current.x) / dt) * 16;
      const vy = ((moveEv.clientY - lastMovePosRef.current.y) / dt) * 16;
      releaseVelocityRef.current = { vx, vy };
      lastMoveTimeRef.current = now;
      lastMovePosRef.current = { x: moveEv.clientX, y: moveEv.clientY };

      const deltaX = moveEv.clientX - startCoordRef.current.x;
      const deltaY = moveEv.clientY - startCoordRef.current.y;

      const pullY = Math.max(0, deltaY);
      const stretchAmount = Math.min(MAX_STRETCH, pullY * 0.88);
      const targetY = ANCHOR_Y + REST_ROPE_LENGTH + stretchAmount;
      const targetX = ANCHOR_X + Math.max(-85, Math.min(85, deltaX * 0.82));

      r.tx = targetX;
      r.ty = targetY;

      // Immediate theme toggle on crossing threshold
      if (pullY >= PULL_TRIGGER_DISTANCE && !hasSwitchedThisPullRef.current) {
        hasSwitchedThisPullRef.current = true;
        if (executeToggleRef.current) {
          executeToggleRef.current();
        }
      }

      // Re-arm switch if moved upward towards resting position or on upward gesture
      // Allows continuously pulling down and up to turn the bulb ON and OFF repeatedly while holding!
      if (pullY < 12 || (vy < -1.2 && pullY < PULL_TRIGGER_DISTANCE - 4)) {
        hasSwitchedThisPullRef.current = false;
      }

      wake();
    };

    const onPointerUp = () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);

      const duration = Date.now() - pointerDownTimeRef.current;
      const deltaX = lastMovePosRef.current.x - startCoordRef.current.x;
      const deltaY = lastMovePosRef.current.y - startCoordRef.current.y;
      const isQuickClick = duration < 320 && Math.abs(deltaX) < 14 && Math.abs(deltaY) < 14;
      const didSwitchMidPull = hasSwitchedThisPullRef.current;

      hasSwitchedThisPullRef.current = false;

      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);

      r.dragging = false;

      // Quick click tap switch with mechanical spring jerk
      if (!didSwitchMidPull && isQuickClick) {
        const lastPt = r.pts[r.pts.length - 1];
        if (lastPt) {
          lastPt.py = lastPt.y + 24;
          lastPt.px = lastPt.x - 3;
        }
        if (executeToggleRef.current) {
          executeToggleRef.current();
        }
      }

      // Swing impulse upon release
      const last = r.pts[r.pts.length - 1];
      if (last) {
        const dx = last.x - ANCHOR_X;
        const throwVx = Math.max(-12, Math.min(12, releaseVelocityRef.current.vx * 0.55));
        const naturalSwing = Math.abs(dx) < 2
          ? (Math.random() > 0.5 ? 3.5 : -3.5)
          : (dx * 0.12);

        last.px = last.x - (Math.abs(throwVx) > 0.8 ? throwVx : naturalSwing);
        last.py = last.y - Math.max(-8, Math.min(8, releaseVelocityRef.current.vy * 0.5));
      }

      wake();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
  };

  // Keyboard accessibility
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      executeToggle();
      const last = ropeRef.current.pts[ropeRef.current.pts.length - 1];
      if (last) {
        last.py += 26;
        last.px -= 4;
      }
      wake();
    }
  };

  return (
    <div
      ref={fixtureRef}
      className="fixed top-0 right-4 sm:right-8 md:right-14 z-40 select-none flex flex-col items-center pointer-events-none"
    >
      {/* 1. Ambient Studio Glow Behind Bulb (Luminous when ON, Extinguished when OFF) */}
      <div
        className={`absolute top-[40px] left-[-40px] w-[240px] h-[240px] rounded-full pointer-events-none transition-all duration-700 ease-out z-10 ${
          isLit
            ? 'opacity-100 scale-100 bg-[radial-gradient(circle_at_center,rgba(255,238,50,0.5)_0%,rgba(255,94,26,0.28)_40%,rgba(255,46,147,0.12)_60%,transparent_75%)] blur-2xl'
            : 'opacity-0 scale-75'
        }`}
      />

      {/* 2. Unified SVG Stage: Real Hemp Suspension Rope, Brass Socket, Bulb, Real Pull Rope & Toggle */}
      <svg
        width="220"
        height="320"
        viewBox="0 0 220 320"
        className="overflow-visible select-none z-20 pointer-events-none"
      >
        <defs>
          {/* Filament Glowing Filters */}
          <filter id="filament-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.8" result="blur1" />
            <feGaussianBlur stdDeviation="4.2" result="blur2" />
            <feMerge>
              <feMergeNode in="blur2" />
              <feMergeNode in="blur1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          {/* Lit Bulb Inner Glow Gradient */}
          <radialGradient id="bulb-lit-glow" cx="48%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#FFF9E6" stopOpacity="0.85" />
            <stop offset="35%" stopColor="#FFEE32" stopOpacity="0.65" />
            <stop offset="70%" stopColor="#FF7A1A" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#C74006" stopOpacity="0.18" />
          </radialGradient>

          {/* Dull Unlit Bulb Glass Gradient */}
          <radialGradient id="bulb-unlit-glass" cx="42%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#4A5852" stopOpacity="0.35" />
            <stop offset="55%" stopColor="#1E2824" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#0B1310" stopOpacity="0.88" />
          </radialGradient>

          {/* Brass Vintage Socket Gradient */}
          <linearGradient id="brass-socket-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#634407" />
            <stop offset="25%" stopColor="#C49B28" />
            <stop offset="55%" stopColor="#E5C158" />
            <stop offset="85%" stopColor="#966F12" />
            <stop offset="100%" stopColor="#4A3105" />
          </linearGradient>

          {/* Lathed Hardwood Toggle Gradient */}
          <linearGradient id="wood-toggle-grad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#5E3814" />
            <stop offset="25%" stopColor="#8C5824" />
            <stop offset="50%" stopColor="#B37736" />
            <stop offset="75%" stopColor="#8C5824" />
            <stop offset="100%" stopColor="#4A290A" />
          </linearGradient>

          {/* Glass Specular Reflection Gradient */}
          <linearGradient id="glass-specular-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.75" />
            <stop offset="60%" stopColor="#FFFFFF" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.0" />
          </linearGradient>

          {/* Handle Shadow */}
          <filter id="handle-drop-shadow" x="-50%" y="-50%" width="200%" height="200%">
            <feDropShadow
              dx="0"
              dy="3"
              stdDeviation="3"
              floodColor={isLit ? "rgba(0, 0, 0, 0.35)" : "rgba(0, 0, 0, 0.65)"}
            />
          </filter>
        </defs>

        {/* --- A. CEILING MOUNT & NATURAL HEMP SUSPENSION ROPE --- */}
        <g id="ceiling-mount">
          {/* Vintage ceiling brass rose bracket at top */}
          <rect x="68" y="0" width="24" height="6" rx="2" fill="url(#brass-socket-grad)" stroke="#382504" strokeWidth="0.8" />
          
          {/* Heavy Twisted 3-Strand Natural Manila/Hemp Rope */}
          {/* Core shadow */}
          <line x1="80" y1="6" x2="80" y2="44" stroke="#482F13" strokeWidth="6.5" strokeLinecap="round" />
          {/* Natural jute fiber body */}
          <line x1="80" y1="6" x2="80" y2="44" stroke="#B8863D" strokeWidth="5.5" strokeLinecap="round" />
          {/* Helical twisted rope ridges */}
          <line x1="80" y1="6" x2="80" y2="44" stroke="#DCA85C" strokeWidth="5.5" strokeDasharray="5 4" strokeLinecap="round" />
          {/* Sunlit fiber twist highlights */}
          <line x1="80" y1="6" x2="80" y2="44" stroke="#F5D899" strokeWidth="2.5" strokeDasharray="3 6" strokeDashoffset="1.5" strokeLinecap="round" />
          {/* Fine raw spun fiber flecks */}
          <line x1="80" y1="6" x2="80" y2="44" stroke="#FFF5D6" strokeWidth="1" strokeDasharray="1.2 7" strokeDashoffset="3" />
          
          {/* Authentic Whipped Twine Binding (Marlinspike Seizing Collar above socket) */}
          <g id="socket-whipping">
            <rect x="76" y="42" width="8" height="6.5" rx="1" fill="#75481B" stroke="#452709" strokeWidth="0.8" />
            <line x1="76" y1="44" x2="84" y2="44" stroke="#D4A15A" strokeWidth="0.8" />
            <line x1="76" y1="46" x2="84" y2="46" stroke="#D4A15A" strokeWidth="0.8" />
          </g>
        </g>

        {/* --- B. VINTAGE BRASS SOCKET --- */}
        <g id="vintage-socket">
          {/* Knurled upper threaded collar */}
          <rect x="71" y="48" width="18" height="6" rx="1.5" fill="url(#brass-socket-grad)" stroke="#2E1C03" strokeWidth="0.8" />
          
          {/* Main socket body shell */}
          <rect x="67" y="54" width="26" height="22" rx="2" fill="url(#brass-socket-grad)" stroke="#2E1C03" strokeWidth="1" />
          {/* Lathe ring grooves on socket */}
          <line x1="68" y1="59" x2="92" y2="59" stroke="#362204" strokeWidth="0.9" />
          <line x1="68" y1="65" x2="92" y2="65" stroke="#362204" strokeWidth="0.9" />
          <line x1="68" y1="71" x2="92" y2="71" stroke="#362204" strokeWidth="0.9" />

          {/* Lower socket skirt holding the bulb neck */}
          <rect x="65" y="76" width="30" height="7" rx="1.5" fill="url(#brass-socket-grad)" stroke="#2E1C03" strokeWidth="0.8" />

          {/* Switch Eyelet Collar from which the pull-rope emerges */}
          <g id="socket-rope-eyelet">
            <rect x="92" y="65" width="8" height="6" rx="1.5" fill="#C49B28" stroke="#362204" strokeWidth="0.8" />
            <circle cx={ANCHOR_X} cy={ANCHOR_Y} r="5" fill="#E5C158" stroke="#362204" strokeWidth="1" />
            <circle cx={ANCHOR_X} cy={ANCHOR_Y} r="2.2" fill={isLit ? "#1A1A1A" : "#0A0A0A"} />
          </g>
        </g>

        {/* --- C. EDISON GLASS BULB ENVELOPE (Illuminated Lamp) --- */}
        <g
          id="edison-bulb"
          ref={bulbRef}
          className="cursor-default pointer-events-none select-none"
        >
          {/* Bulb Outer Glass Contour (Centered at X = 80, Neck from 69 to 91 at Y = 83, Teardrop body down to Y = 150) */}
          <path
            d="M 69 83 C 69 95, 52 104, 52 118 C 52 136, 65 150, 80 150 C 95 150, 108 136, 108 118 C 108 104, 91 95, 91 83 Z"
            fill={isLit ? "url(#bulb-lit-glow)" : "url(#bulb-unlit-glass)"}
            stroke={isLit ? "#FFC44D" : "#32433C"}
            strokeWidth={isLit ? "1.6" : "1.2"}
            className="transition-all duration-500 ease-out"
            style={{
              filter: isLit
                ? 'drop-shadow(0 0 16px rgba(255, 238, 50, 0.85)) drop-shadow(0 0 32px rgba(255, 94, 26, 0.5))'
                : 'drop-shadow(0 8px 18px rgba(0, 0, 0, 0.75))'
            }}
          />

          {/* Internal Mount Glass Pillar */}
          <path
            d="M 76 83 L 77 101 L 83 101 L 84 83 Z"
            fill={isLit ? "#FFE8A3" : "#25312C"}
            opacity="0.8"
          />

          {/* Internal Copper Support Lead Wires */}
          <path
            d="M 78 101 L 71 114"
            fill="none"
            stroke={isLit ? "#FFB833" : "#3D3126"}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <path
            d="M 82 101 L 89 114"
            fill="none"
            stroke={isLit ? "#FFB833" : "#3D3126"}
            strokeWidth="1.2"
            strokeLinecap="round"
          />

          {/* --- TUNGSTEN FILAMENT --- */}
          {/* When Lit: Glowing white-hot with amber corona. When Unlit: Cold dark wire */}
          <g id="tungsten-filament">
            {/* Filament Support Loop 1 */}
            <path
              d="M 71 114 C 71 104, 75 103, 80 103 C 85 103, 89 104, 89 114"
              fill="none"
              stroke={isLit ? "#FFEE32" : "#29211B"}
              strokeWidth={isLit ? "2.6" : "1.2"}
              filter={isLit ? "url(#filament-glow)" : undefined}
              className="transition-colors duration-400"
            />
            {/* White-Hot Core Layer when Lit */}
            {isLit && (
              <path
                d="M 71 114 C 71 104, 75 103, 80 103 C 85 103, 89 104, 89 114"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
            )}

            {/* Central Incandescent Filament Spark Point */}
            {isLit && (
              <circle
                cx="80"
                cy="103"
                r="3"
                fill="#FFFFFF"
                filter="url(#filament-glow)"
              />
            )}
          </g>

          {/* Glass Specular Curved Highlights */}
          {/* Left arc highlight */}
          <path
            d="M 57 112 C 57 126, 66 142, 76 146"
            fill="none"
            stroke="url(#glass-specular-grad)"
            strokeWidth={isLit ? "2.2" : "1.5"}
            strokeLinecap="round"
            opacity={isLit ? "0.9" : "0.4"}
          />
          {/* Top-right subtle glass sheen */}
          <path
            d="M 103 112 C 103 104, 96 96, 89 93"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity={isLit ? "0.55" : "0.22"}
          />
        </g>

        {/* --- D. NATURAL BRAIDED HEMP PULL ROPE (Verlet Simulation Path) --- */}
        <g id="braided-cord" className="pointer-events-auto cursor-grab active:cursor-grabbing" onPointerDown={handlePointerDown}>
          {/* Broad invisible grab zone along the entire rope length */}
          <path
            d={ropePath}
            fill="none"
            stroke="transparent"
            strokeWidth="32"
            strokeLinecap="round"
            className="cursor-grab active:cursor-grabbing"
          />
          {/* Layer 1: Core underlying rope shadow */}
          <path
            d={ropePath}
            fill="none"
            stroke="#3D250F"
            strokeWidth="6"
            strokeLinecap="round"
          />
          {/* Layer 2: Natural rustic jute/hemp fiber body */}
          <path
            d={ropePath}
            fill="none"
            stroke="#B8863D"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Layer 3: Helical twisted rope strand ridges */}
          <path
            d={ropePath}
            fill="none"
            stroke="#E0AC5E"
            strokeWidth="4.8"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
          {/* Layer 4: Twisted strand highlight crests */}
          <path
            d={ropePath}
            fill="none"
            stroke="#F7DE9E"
            strokeWidth="2.4"
            strokeDasharray="2.5 6.5"
            strokeDashoffset="1.2"
            strokeLinecap="round"
          />
          {/* Layer 5: Fine raw spun fiber flecks */}
          <path
            d={ropePath}
            fill="none"
            stroke="#FFF8E3"
            strokeWidth="1.1"
            strokeDasharray="1.2 7"
            strokeDashoffset="3"
            strokeLinecap="round"
          />
        </g>

        {/* --- E. TACTILE REAL ROPE WHIPPED KNOT & LATHED TOGGLE HANDLE --- */}
        <g
          id="knurled-handle"
          transform={`translate(${handleState.x}, ${handleState.y}) rotate(${handleState.angle})`}
          className="cursor-grab active:cursor-grabbing pointer-events-auto outline-none select-none"
          tabIndex={0}
          role="button"
          aria-label={isLit ? "Rope pull switch. Pull down to turn off." : "Rope pull switch. Pull down to turn on."}
          onPointerDown={handlePointerDown}
          onKeyDown={handleKeyDown}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          {/* Large invisible hit-box for effortless grabbing */}
          <rect
            x={-30}
            y={-14}
            width={60}
            height={72}
            fill="#000000"
            fillOpacity={0.001}
            pointerEvents="all"
            className="cursor-grab active:cursor-grabbing"
          />

          {/* Authentic Whipped Twine Seizing (Cord wrapping the rope end at 0, 0) */}
          <rect
            x={-4.5}
            y={-2}
            width={9}
            height={6}
            rx={1.5}
            fill="#80501E"
            stroke="#452709"
            strokeWidth="0.8"
          />
          <line x1={-4} y1={0} x2={4} y2={0} stroke="#D4A15A" strokeWidth="0.8" />
          <line x1={-4} y1={2} x2={4} y2={2} stroke="#D4A15A" strokeWidth="0.8" />

          {/* Brass Ferrule Ring */}
          <rect
            x={-5.5}
            y={4}
            width={11}
            height={3}
            rx={1}
            fill="url(#brass-socket-grad)"
            stroke="#382504"
            strokeWidth="0.7"
          />

          {/* Lathed Natural Wood / Polished Brass Bell Toggle Body */}
          <path
            d="M -7 7 Q -9 18, -6 28 C -3 33, 3 33, 6 28 Q 9 18, 7 7 Z"
            fill={isFlashing ? "#FFFFFF" : "url(#wood-toggle-grad)"}
            stroke="#382504"
            strokeWidth="1"
            filter="url(#handle-drop-shadow)"
            className="transition-colors duration-200"
          />

          {/* Lathe Turning Groove Accents */}
          <ellipse cx="0" cy="14" rx="7.2" ry="1.4" fill="none" stroke="#52320E" strokeWidth="0.9" />
          <ellipse cx="0" cy="20" rx="7.4" ry="1.4" fill="none" stroke="#52320E" strokeWidth="0.9" />

          {/* Bottom Brass Stud / Cap */}
          <circle
            cx={0}
            cy={30}
            r={3.2}
            fill={isFlashing ? "#FFFFFF" : (isLit ? "#E5C158" : "#2E1C03")}
            stroke="#8C6F12"
            strokeWidth={0.8}
            className="transition-colors duration-200"
          />

          {/* Tactile Down Arrow */}
          <text
            x={0}
            y={44}
            textAnchor="middle"
            fontSize={11}
            fontFamily="'Mouse Memoirs', monospace"
            fontWeight="bold"
            fill="#C9934B"
            opacity={isHovered || isDragging ? 1 : 0.65}
            className="transition-opacity duration-200 pointer-events-none"
          >
            ↓
          </text>
        </g>
      </svg>

      {/* 3. ARCHIVAL TOOLTIP SPEECH BUBBLE (To the Left of Bulb & Rope) */}
      <div
        className={`absolute right-full mr-3 top-[88px] whitespace-nowrap pointer-events-none transition-all duration-400 z-50 ${
          isHovered || initialHintVisible || isDragging
            ? 'opacity-100 translate-x-0'
            : 'opacity-0 translate-x-3'
        }`}
      >
        <div
          className={`relative px-3 py-1.5 rounded-sm border-2 border-black shadow-[3px_3px_0px_#000] flex flex-col items-center select-none transition-colors duration-300 ${
            isLit
              ? 'bg-[#FFEE32] text-[#121814]'
              : 'bg-[#0E2017] text-[#C5FAD5]'
          }`}
        >
          {/* Triangular Pointer Beak (Pointing Right towards Fixture) */}
          <div
            className={`absolute -right-[6px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 border-r-2 border-t-2 border-black ${
              isLit ? 'bg-[#FFEE32]' : 'bg-[#0E2017]'
            }`}
          />

          <span className="relative z-10 text-xs sm:text-sm font-['Mouse_Memoirs'] uppercase tracking-wider leading-none">
            {isLit ? '★ PULL FOR DARK ★' : '★ PULL FOR LIGHT ★'}
          </span>
          <span className="relative z-10 text-[10px] sm:text-xs font-body italic opacity-85 leading-tight mt-0.5">
            Pull rope to toggle light
          </span>
        </div>
      </div>
    </div>
  );
};

export default StudioBulbRope;
