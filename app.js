// Smart Soft Limited — Corporate Website Controller & Complete Data Store

(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // -------------------------------------------------------
  // 0. ENTRY SPLASH INTRO + WATER DROPLETS & AUDIBLE CHIME/DROP AUDIO
  // -------------------------------------------------------
  (() => {
    const initialIntro = $('#siteIntro');
    if (!initialIntro) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      initialIntro.remove();
      return;
    }

    // Save clean HTML template so "▶ Intro" can replay anytime
    const introTemplate = initialIntro.outerHTML;
    let currentHost = initialIntro;

    function runSiteIntro(fromUserGesture = false) {
      const intro = currentHost;
      if (!intro) return;

      const canvas = $('#introWaterCanvas', intro);
      const skipBtn = $('#skipIntroBtn', intro);
      const soundBtn = $('#introSoundBtn', intro);
      const soundIcon = $('#introSoundIcon', intro);
      const soundLabel = $('#introSoundLabel', intro);
      const tapHint = $('#introTapHint', intro);

      let rafId = null;
      let dismissed = false;
      let soundMuted = localStorage.getItem('ssb-sound') === 'off';
      if (fromUserGesture) soundMuted = false;

      let audioCtx = null;
      let masterGain = null;
      let wetGain = null;
      let dryGain = null;
      let noiseBuffer = null;
      let chimePlayed = false;
      let lastDropAudioAt = 0;
      let autoTimer = null;
      const introStartAt = performance.now();

      function scheduleClose(ms) {
        if (autoTimer) clearTimeout(autoTimer);
        autoTimer = setTimeout(closeIntro, ms);
      }

      function updateSoundUI(needsTap = false) {
        if (soundIcon && soundLabel) {
          if (soundMuted) {
            soundIcon.textContent = '🔇';
            soundLabel.textContent = 'Muted';
          } else if (needsTap) {
            soundIcon.textContent = '🔊';
            soundLabel.textContent = 'Tap for Sound';
          } else {
            soundIcon.textContent = '🔊';
            soundLabel.textContent = 'Sound On';
          }
        }
        if (tapHint) {
          tapHint.classList.toggle('hidden', !needsTap || soundMuted);
          tapHint.classList.toggle('inline-flex', needsTap && !soundMuted);
        }
      }

      function createImpulseResponse(ctx, seconds = 1.15, decay = 2.6) {
        const rate = ctx.sampleRate;
        const length = Math.floor(rate * seconds);
        const impulse = ctx.createBuffer(2, length, rate);
        for (let ch = 0; ch < 2; ch++) {
          const data = impulse.getChannelData(ch);
          let prev = 0;
          for (let i = 0; i < length; i++) {
            const env = Math.pow(1 - i / length, decay);
            const white = Math.random() * 2 - 1;
            prev = prev * 0.72 + white * 0.28;
            data[i] = prev * env;
          }
        }
        return impulse;
      }

      document.body.classList.add('intro-active');
      const isCompactScreen = (window.innerWidth || 1200) < 640;

      function ensureAudioContextOnly() {
        if (soundMuted || dismissed) return null;
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!audioCtx) audioCtx = new AudioCtx();
        return audioCtx;
      }

      function ensureAudio() {
        const ctx = ensureAudioContextOnly();
        if (!ctx || ctx.state !== 'running') return ctx;
        if (!masterGain) {
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.value = -16;
          comp.knee.value = 18;
          comp.ratio.value = 4;

          masterGain = ctx.createGain();
          masterGain.gain.value = 0.85;

          dryGain = ctx.createGain();
          dryGain.gain.value = 0.68;

          wetGain = ctx.createGain();
          wetGain.gain.value = 0.48;

          const convolver = ctx.createConvolver();
          convolver.buffer = createImpulseResponse(ctx, 1.15, 2.8);

          dryGain.connect(masterGain);
          convolver.connect(wetGain);
          wetGain.connect(masterGain);
          masterGain.connect(comp);
          comp.connect(ctx.destination);
          masterGain._reverbIn = convolver;

          const nbLen = Math.floor(ctx.sampleRate * 0.05);
          noiseBuffer = ctx.createBuffer(1, nbLen, ctx.sampleRate);
          const nbData = noiseBuffer.getChannelData(0);
          for (let i = 0; i < nbLen; i++) nbData[i] = Math.random() * 2 - 1;
        }
        return ctx;
      }

      function playWelcomeChime() {
        if (soundMuted || dismissed || chimePlayed) return;
        const ctx = ensureAudio();
        if (!ctx || ctx.state !== 'running') return;
        chimePlayed = true;

        // Gentle harmonic water breath while logo & letters assemble (no drop spam)
        const now = ctx.currentTime;
        const warmFreqs = [196.0, 293.66, 392.0];
        warmFreqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now);

          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.028 - idx * 0.006, now + 0.5);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);

          osc.connect(g);
          g.connect(masterGain._reverbIn);
          osc.start(now);
          osc.stop(now + 2.7);
        });
      }

      function playDropletPlink(xNorm = 0.5, sizeScale = 1, force = false) {
        if (soundMuted || dismissed || !audioCtx || audioCtx.state !== 'running') return;
        const nowMs = performance.now();
        // Wait until title letters finish assembling before droplet audio starts
        const minIntroMs = isCompactScreen ? 600 : 750;
        if (!force && nowMs - introStartAt < minIntroMs) return;
        if (!force && nowMs - lastDropAudioAt < 650) return;
        lastDropAudioAt = nowMs;

        const now = audioCtx.currentTime;
        const clampedSize = Math.max(0.75, Math.min(1.4, sizeScale));
        const liquidScale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25];
        const baseFreq =
          (liquidScale[Math.floor(Math.random() * liquidScale.length)] / clampedSize) *
          (0.985 + Math.random() * 0.03);

        const voiceOut = audioCtx.createGain();
        voiceOut.gain.setValueAtTime(1, now);

        const pan = Math.max(-0.75, Math.min(0.75, (xNorm - 0.5) * 1.4));
        let destNode = voiceOut;
        if (typeof audioCtx.createStereoPanner === 'function') {
          const panner = audioCtx.createStereoPanner();
          panner.pan.setValueAtTime(pan, now);
          panner.connect(voiceOut);
          destNode = panner;
        }

        // Minnaert resonant bubble cavity glide
        const bubbleOsc = audioCtx.createOscillator();
        const bubbleGain = audioCtx.createGain();
        bubbleOsc.type = 'sine';
        bubbleOsc.frequency.setValueAtTime(baseFreq, now);
        bubbleOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.72, now + 0.068);

        const peakGain = 0.085 / Math.sqrt(clampedSize);
        bubbleGain.gain.setValueAtTime(0.0001, now);
        bubbleGain.gain.exponentialRampToValueAtTime(peakGain, now + 0.005);
        bubbleGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.135);

        bubbleOsc.connect(bubbleGain);
        bubbleGain.connect(destNode);
        bubbleOsc.start(now);
        bubbleOsc.stop(now + 0.15);

        // Micro surface-kiss noise transient
        if (noiseBuffer) {
          const splash = audioCtx.createBufferSource();
          splash.buffer = noiseBuffer;
          const bp = audioCtx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.setValueAtTime(2100 + Math.random() * 700, now);
          bp.Q.setValueAtTime(4.5, now);

          const splashGain = audioCtx.createGain();
          splashGain.gain.setValueAtTime(0.0001, now);
          splashGain.gain.exponentialRampToValueAtTime(0.024, now + 0.002);
          splashGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);

          splash.connect(bp);
          bp.connect(splashGain);
          splashGain.connect(destNode);
          splash.start(now);
          splash.stop(now + 0.028);
        }

        if (dryGain) voiceOut.connect(dryGain);
        if (masterGain && masterGain._reverbIn) voiceOut.connect(masterGain._reverbIn);
      }

      async function unlockAudio(extendTimer = false) {
        if (soundMuted || dismissed) return;
        const ctx = ensureAudio();
        if (!ctx) return;
        if (ctx.state === 'suspended') {
          try {
            await Promise.race([
              ctx.resume(),
              new Promise((resolve) => setTimeout(resolve, 120))
            ]);
          } catch (_) {}
        }
        if (ctx.state === 'running') {
          ensureAudio();
          updateSoundUI(false);
          playWelcomeChime();
          if (extendTimer) scheduleClose(isCompactScreen ? 1800 : 2200);
        } else {
          updateSoundUI(true);
          ctx.onstatechange = () => {
            if (!dismissed && !soundMuted && ctx.state === 'running') {
              ensureAudio();
              updateSoundUI(false);
              playWelcomeChime();
            }
          };
        }
      }

      function onTryResume() {
        if (!dismissed && !soundMuted && (!audioCtx || audioCtx.state === 'suspended')) {
          unlockAudio(false);
        }
      }

      function closeIntro() {
        if (dismissed) return;
        dismissed = true;
        if (autoTimer) clearTimeout(autoTimer);
        document.body.classList.remove('intro-active');
        window.removeEventListener('resize', resize);
        window.removeEventListener('focus', onTryResume);
        window.removeEventListener('pageshow', onTryResume);
        document.removeEventListener('visibilitychange', onTryResume);
        document.removeEventListener('keydown', onKeyDown);
        intro.classList.add('is-done');
        setTimeout(() => {
          if (rafId) cancelAnimationFrame(rafId);
          if (audioCtx && audioCtx.state !== 'closed') {
            try { audioCtx.close(); } catch (_) {}
          }
          intro.remove();
          currentHost = null;
        }, 460);
      }

      function onKeyDown(e) {
        if (dismissed) return;
        if (e.key === 'Escape') {
          closeIntro();
        } else if (!soundMuted) {
          unlockAudio(true);
        }
      }

      updateSoundUI(false);
      unlockAudio(false);
      scheduleClose(isCompactScreen ? 1800 : 2200);
      setTimeout(() => { if (document.body.classList.contains('intro-active')) closeIntro(); }, 3000);

      window.addEventListener('focus', onTryResume);
      window.addEventListener('pageshow', onTryResume);
      document.addEventListener('visibilitychange', onTryResume);

      // Unlock audio on ANY click/tap inside the intro overlay
      intro.addEventListener('pointerdown', async (e) => {
        if (skipBtn && skipBtn.contains(e.target)) return;
        if (soundBtn && soundBtn.contains(e.target)) return;
        if (!soundMuted) {
          await unlockAudio(true);
          playDropletPlink((e.clientX || window.innerWidth / 2) / (window.innerWidth || 1200), 1.0, true);
        }
      });

      document.addEventListener('keydown', onKeyDown);

      if (skipBtn) {
        skipBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          closeIntro();
        });
      }

      if (soundBtn) {
        soundBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          soundMuted = !soundMuted;
          try { localStorage.setItem('ssb-sound', soundMuted ? 'off' : 'on'); } catch (_) {}
          if (!soundMuted) {
            await unlockAudio(true);
            playDropletPlink(0.5, 1.0, true);
          } else {
            updateSoundUI(false);
          }
        });
      }

      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      let W = 0;
      let H = 0;
      let frameT = 0;
      let cachedPoolGrad = null;

      function resize() {
        W = canvas.clientWidth || window.innerWidth;
        H = canvas.clientHeight || window.innerHeight;
        const dpr = W < 640 ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.floor(W * dpr);
        canvas.height = Math.floor(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const waterTop = H * 0.76;
        cachedPoolGrad = ctx.createLinearGradient(0, waterTop, 0, H);
        cachedPoolGrad.addColorStop(0, 'rgba(14, 116, 244, 0)');
        cachedPoolGrad.addColorStop(0.25, 'rgba(56, 189, 248, 0.11)');
        cachedPoolGrad.addColorStop(0.7, 'rgba(14, 116, 244, 0.18)');
        cachedPoolGrad.addColorStop(1, 'rgba(5, 13, 33, 0.45)');
      }
      resize();
      window.addEventListener('resize', resize);

      const drops = [];
      const ripples = [];
      const beads = [];
      const moteCount = (window.innerWidth || 1200) < 640 ? 10 : 18;
      const motes = Array.from({ length: moteCount }, (_, idx) => ({
        x: Math.random() * (window.innerWidth || 1200),
        y: Math.random() * (window.innerHeight || 800) * 0.78,
        vy: -(0.16 + Math.random() * 0.28),
        phase: idx * 0.7,
        r: 1.8 + Math.random() * 1.8,
        a: 0.22 + Math.random() * 0.28,
        hue: idx % 3 === 0 ? '52, 211, 153' : '125, 211, 252'
      }));

      let lastSpawnAt = 0;

      function spawnDrop(startHigh = true) {
        const surfaceY = H * (0.79 + Math.random() * 0.13);
        drops.push({
          x: W * (0.14 + Math.random() * 0.72),
          y: startHigh ? H * (0.44 + Math.random() * 0.10) : H * (0.50 + Math.random() * 0.15),
          vy: (W < 640 ? 3.8 : 3.3) + Math.random() * 1.5,
          r: 3.5 + Math.random() * 2.0,
          targetY: surfaceY,
          alpha: 0.85 + Math.random() * 0.15
        });
      }

      function drawTeardrop(x, y, vy, r, alpha) {
        ctx.strokeStyle = `rgba(125, 211, 252, ${alpha * 0.28})`;
        ctx.lineWidth = r * 0.44;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y - vy * 3.8);
        ctx.lineTo(x, y);
        ctx.stroke();

        ctx.save();
        ctx.translate(x, y);
        ctx.beginPath();
        ctx.arc(0, r * 0.15, r * 1.6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(56, 189, 248, ${alpha * 0.14})`;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(0, -r * 2.3);
        ctx.bezierCurveTo(r * 0.95, -r * 0.85, r * 1.05, r * 0.42, 0, r);
        ctx.bezierCurveTo(-r * 1.05, r * 0.42, -r * 0.95, -r * 0.85, 0, -r * 2.3);
        ctx.closePath();
        ctx.fillStyle = `rgba(125, 211, 252, ${alpha * 0.95})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(-r * 0.26, r * 0.12, r * 0.26, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
        ctx.fill();
        ctx.restore();
      }

      function step() {
        if (dismissed) return;
        frameT += 0.028;
        ctx.clearRect(0, 0, W, H);

        // Soft glowing bokeh motes drifting smoothly upward with gentle sway
        for (let i = 0; i < motes.length; i++) {
          const m = motes[i];
          m.y += m.vy;
          m.x += Math.sin(frameT + m.phase) * 0.22;
          if (m.y < 0) { m.y = H * 0.76; m.x = Math.random() * W; }
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r * 2.1, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${m.hue}, ${m.a * 0.24})`;
          ctx.fill();
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r * 0.72, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(240, 249, 255, ${m.a * 0.88})`;
          ctx.fill();
        }

        const waterTop = H * 0.76;
        if (cachedPoolGrad) {
          ctx.fillStyle = cachedPoolGrad;
          ctx.fillRect(0, waterTop, W, H - waterTop);
        }

        // Silk counter-phase dual horizon water waves
        const waveY = H * 0.79;
        const stepX = W < 640 ? 26 : 18;
        ctx.beginPath();
        for (let x = 0; x <= W; x += stepX) {
          const y = waveY + Math.sin(x * 0.013 + frameT) * 2.6 + Math.cos(x * 0.007 - frameT * 0.6) * 1.4;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.30)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.beginPath();
        for (let x = 0; x <= W; x += stepX) {
          const y = waveY + 5 + Math.cos(x * 0.011 - frameT * 0.85) * 2.1;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.20)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        const nowPerf = performance.now();
        const dropStartMs = W < 640 ? 380 : 520;
        const maxDrops = W < 640 ? 2 : 3;
        if (nowPerf - introStartAt >= dropStartMs && drops.length < maxDrops && nowPerf - lastSpawnAt >= 540) {
          lastSpawnAt = nowPerf;
          spawnDrop(true);
        }

        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.vy += 0.17;
          d.y += d.vy;
          drawTeardrop(d.x, d.y, d.vy, d.r, d.alpha);

          if (d.y >= d.targetY) {
            playDropletPlink(W > 0 ? d.x / W : 0.5, 0.8 + (d.r - 3.4) * 0.15);
            ripples.push({ x: d.x, y: d.targetY, r: 5, maxR: 54 + Math.random() * 20, a: 0.88, lw: 1.7, c: '186, 230, 253' });
            ripples.push({ x: d.x, y: d.targetY, r: 3, maxR: 34 + Math.random() * 14, a: 0.65, lw: 1.3, c: '110, 231, 183' });
            ripples.push({ x: d.x, y: d.targetY, r: 1.5, maxR: 18 + Math.random() * 8, a: 0.55, lw: 1.0, c: '255, 255, 255' });
            beads.push({ x: d.x, y: d.targetY, vx: 0, vy: -3.1, r: 2.1, a: 0.92 });
            for (let k = 0; k < 4; k++) {
              beads.push({
                x: d.x,
                y: d.targetY,
                vx: (Math.random() - 0.5) * 2.9,
                vy: -(1.6 + Math.random() * 1.9),
                r: 1.2 + Math.random(),
                a: 0.86
              });
            }
            drops.splice(i, 1);
          }
        }

        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.r += 1.22;
          rp.a *= 0.952;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.25, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${rp.c}, ${rp.a})`;
          ctx.lineWidth = rp.lw;
          ctx.stroke();
          if (rp.r >= rp.maxR || rp.a < 0.04) ripples.splice(i, 1);
        }

        for (let i = beads.length - 1; i >= 0; i--) {
          const b = beads[i];
          b.vy += 0.16;
          b.x += b.vx;
          b.y += b.vy;
          b.a -= 0.03;
          if (b.a <= 0) {
            beads.splice(i, 1);
            continue;
          }
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(224, 242, 254, ${b.a})`;
          ctx.fill();
        }

        rafId = requestAnimationFrame(step);
      }
      rafId = requestAnimationFrame(step);
    }

    runSiteIntro(false);

    $$('.replay-intro-trigger').forEach((replayBtn) => {
      replayBtn.addEventListener('click', () => {
        if (currentHost) currentHost.remove();
        document.body.insertAdjacentHTML('afterbegin', introTemplate);
        currentHost = $('#siteIntro');
        runSiteIntro(true);
      });
    });
  })();

  // -------------------------------------------------------
  // 1. THEME & LANGUAGE STATE
  // -------------------------------------------------------
  const htmlEl = document.documentElement;
  const savedTheme = localStorage.getItem('ssb-theme') || 'light';
  htmlEl.setAttribute('data-theme', savedTheme);

  const currentLang = 'en';
  htmlEl.setAttribute('data-lang', 'en');
  try { localStorage.removeItem('ssb-lang'); } catch (_) {}

  $$('.theme-toggle').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = htmlEl.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      htmlEl.setAttribute('data-theme', next);
      try { localStorage.setItem('ssb-theme', next); } catch (_) {}
    });
  });

  // -------------------------------------------------------
  // 2. MOBILE MENU & SCROLL UI
  // -------------------------------------------------------
  const mobileBtn = $('#mobileMenuBtn');
  const mobileMenu = $('#mobileMenu');
  if (mobileBtn && mobileMenu) {
    mobileBtn.addEventListener('click', () => {
      const hidden = mobileMenu.classList.toggle('hidden');
      mobileBtn.setAttribute('aria-expanded', String(!hidden));
    });
    $$('a', mobileMenu).forEach((link) => {
      link.addEventListener('click', () => {
        mobileMenu.classList.add('hidden');
        mobileBtn.setAttribute('aria-expanded', 'false');
      });
    });
  }

  const scrollBar = $('#scrollProgress');
  const backTopBtn = $('#backToTop');
  const siteHeader = $('.site-header');
  const hero = $('#home');
  const handLeft = $('#phHandLeft');
  const handRight = $('#phHandRight');
  const handCore = $('#phHandCore');
  const navLinks = $$('.nav-link[href^="#"]');
  const observedSections = $$('main section[id]');
  let scrollFrame = 0;

  function handleScroll() {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      const scrollY = window.scrollY;
      const viewportHeight = window.innerHeight;
      const docH = document.documentElement.scrollHeight - viewportHeight;
      const pct = docH > 0 ? (scrollY / docH) * 100 : 0;
      let currentId = '';
      if (navLinks.length && observedSections.length) {
        observedSections.forEach((sec) => {
          if (sec.getBoundingClientRect().top <= 140) currentId = sec.id;
        });
      }
      const heroAtTop = hero && hero.getBoundingClientRect().bottom > 80;
      const handProgress = Math.min(1, Math.max(0, scrollY / 360));
      const handShift = Math.round(-130 + handProgress * 150);

      if (scrollBar) scrollBar.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      if (siteHeader) {
        siteHeader.classList.toggle('scrolled', scrollY > 24);
        if (hero) siteHeader.classList.toggle('is-hero-top', heroAtTop);
      }
      if (backTopBtn) {
        const show = scrollY > 420;
        backTopBtn.classList.toggle('opacity-0', !show);
        backTopBtn.classList.toggle('pointer-events-none', !show);
        backTopBtn.classList.toggle('translate-y-3', !show);
      }
      navLinks.forEach((link) => {
        link.classList.toggle('active', link.getAttribute('href') === `#${currentId}`);
      });
      if (handLeft && handRight) {
        handLeft.style.transform = `translate3d(${handShift}px, 0, 0)`;
        handRight.style.transform = `translate3d(${-handShift}px, 0, 0)`;
        if (handCore) handCore.style.transform = `scale(${(1 + handProgress * 0.35).toFixed(2)})`;
      }
    });
  }
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  if (backTopBtn) {
    backTopBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  // Smooth scroll-reveal
  const revealEls = $$('.reveal-up');
  if ('IntersectionObserver' in window && revealEls.length) {
    const revObs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revObs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.01, rootMargin: '0px 0px 60px 0px' });
    revealEls.forEach((el) => revObs.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  // -------------------------------------------------------
  // 3. FLAGSHIP SOLUTIONS TABS
  // -------------------------------------------------------
  const solTabs = $$('[data-sol-tab]');
  const solPanels = $$('[data-sol-panel]');
  solTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.solTab;
      solTabs.forEach((t) => {
        const active = t.dataset.solTab === target;
        t.setAttribute('aria-selected', String(active));
        t.className = active
          ? 'inline-flex items-center gap-2 rounded-full bg-[var(--ac2)] px-3.5 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-semibold text-white shadow-sm transition'
          : 'inline-flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--card)] px-3.5 py-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-semibold text-[var(--txt)] hover:border-[var(--ac)] hover:text-[var(--ac)] transition';
      });
      solPanels.forEach((p) => p.classList.toggle('hidden', p.dataset.solPanel !== target));
    });
  });

  // -------------------------------------------------------
  // 4. SMART CLASSROOM INTERACTIVE COMPONENT SELECTOR
  // -------------------------------------------------------
  const CLASSROOM_NODES = [
    {
      id: 0,
      title: 'LearnER Software Hub',
      titleBn: 'LearnER সফটওয়্যার হাব',
      short: 'Central Dashboard',
      shortBn: 'কেন্দ্রীয় ড্যাশবোর্ড',
      color: '#0b64e0',
      desc: 'Central software hub connecting all classroom systems. Manages attendance, grades, fees, LMS content, and live dashboards.',
      descBn: 'সব ক্লাসরুম সিস্টেম সংযুক্তকারী কেন্দ্রীয় সফটওয়্যার হাব — উপস্থিতি, গ্রেড, ফি, LMS ও লাইভ ড্যাশবোর্ড।',
      tags: ['PHP Laravel', 'MySQL', 'REST API', 'AI Engine', 'Mobile App']
    },
    {
      id: 1,
      title: 'IFP — Interactive Flat Panel',
      titleBn: 'IFP — ইন্টারেক্টিভ ফ্ল্যাট প্যানেল',
      short: '4K Touch Display',
      shortBn: '৪K টাচ ডিসপ্লে',
      color: '#0088b8',
      desc: '86" 4K Interactive Flat Panel with multi-touch, annotation tools, wireless screen sharing, and cloud lesson sync with LearnER.',
      descBn: '৮৬" ৪K ইন্টারেক্টিভ প্যানেল — মাল্টি-টাচ, অ্যানোটেশন, স্ক্রিন শেয়ারিং ও LearnER ক্লাউড সিংক।',
      tags: ['4K UHD', 'Multi-Touch', 'HDMI', 'WiFi', 'Android 11']
    },
    {
      id: 2,
      title: 'AI CCTV Monitoring',
      titleBn: 'AI সিসিটিভি মনিটরিং',
      short: 'Face Recognition',
      shortBn: 'ফেস রিকগনিশন',
      color: '#c81e42',
      desc: 'AI-powered CCTV cameras with facial recognition, motion detection, automated attendance marking, and real-time security alerts.',
      descBn: 'AI ক্যামেরা — ফেস রিকগনিশন, মোশন ডিটেকশন, স্বয়ংক্রিয় উপস্থিতি ও রিয়েল-টাইম সতর্কতা।',
      tags: ['2MP HD', 'Face AI', 'Motion Detect', 'Night Vision', 'Cloud Storage']
    },
    {
      id: 3,
      title: 'HD Sound System',
      titleBn: 'HD সাউন্ড সিস্টেম',
      short: 'Acoustic Audio',
      shortBn: 'অ্যাকুস্টিক অডিও',
      color: '#b45309',
      desc: 'Professional HD classroom audio with noise cancellation, echo suppression, wireless teacher mic, and digital amplifier.',
      descBn: 'পেশাদার HD অডিও — নয়েজ ক্যান্সেলেশন, ইকো দমন, ওয়্যারলেস শিক্ষক মাইক ও অ্যাম্প্লিফায়ার।',
      tags: ['Noise Cancel', 'Wireless Mic', 'Bluetooth', '20W Amp', 'HD Voice']
    },
    {
      id: 4,
      title: 'Biometric Access Control',
      titleBn: 'বায়োমেট্রিক অ্যাক্সেস কন্ট্রোল',
      short: 'RFID + Biometric',
      shortBn: 'RFID + বায়োমেট্রিক',
      color: '#007242',
      desc: 'Smart classroom door locks with fingerprint, RFID card, face unlock, and real-time SMS/mobile notifications to parents and admins.',
      descBn: 'স্মার্ট দরজা — আঙুলের ছাপ, RFID কার্ড, ফেস আনলক এবং অভিভাবক ও অ্যাডমিনের কাছে তাৎক্ষণিক SMS সতর্কতা।',
      tags: ['Fingerprint', 'RFID', 'Face Unlock', 'SMS Alert', 'Auto Log']
    },
    {
      id: 5,
      title: 'Dedicated Network & Firewall',
      titleBn: 'নেটওয়ার্ক ও ফায়ারওয়াল',
      short: 'High-Speed LAN/WiFi',
      shortBn: 'হাই-স্পিড LAN/WiFi',
      color: '#6a3fd0',
      desc: 'Dedicated high-speed LAN/WiFi with content filtering, firewall protection, VPN, and bandwidth QoS for uninterrupted classes.',
      descBn: 'উচ্চ-গতির LAN/WiFi — কন্টেন্ট ফিল্টারিং, ফায়ারওয়াল, VPN এবং নিরবচ্ছিন্ন ক্লাসের জন্য ব্যান্ডউইথ QoS।',
      tags: ['100Mbps+', 'Firewall', 'VPN', 'Content Filter', 'Bandwidth QoS']
    },
    {
      id: 6,
      title: 'Cloud LED Display Board',
      titleBn: 'ক্লাউড LED ডিসপ্লে বোর্ড',
      short: 'Digital Notice Board',
      shortBn: 'ডিজিটাল নোটিশ বোর্ড',
      color: '#b45309',
      desc: 'Cloud-managed LED notice board with remote content updates, automated class timetables, announcements, and emergency alerts.',
      descBn: 'ক্লাউড পরিচালিত LED নোটিশ বোর্ড — রিমোট কন্ট্রোল, অটো সময়সূচী, ঘোষণা এবং জরুরি সতর্কতা।',
      tags: ['P4 Full Color', 'Cloud CMS', 'Auto Schedule', 'Emergency Alert']
    }
  ];

  const CR_NODE_ICONS = [
    '<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/></svg>',
    '<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
    '<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
    '<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    '<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9"><path d="M12 11c0 3.5-1.5 6.5-4 8m8-8c0 2.5-.8 4.8-2 6.5M8 11a4 4 0 0 1 8 0M5 11a7 7 0 0 1 14 0"/></svg>',
    '<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9"><path d="M5 12.55a11 11 0 0 1 14.08 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01M1.42 9a16 16 0 0 1 21.16 0"/></svg>',
    '<svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.9"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 12h12M6 9h4M14 15h4"/></svg>'
  ];

  let activeClassroomId = 0;
  function renderClassroomDetail(id) {
    activeClassroomId = id;
    const node = CLASSROOM_NODES.find((n) => n.id === id) || CLASSROOM_NODES[0];
    const titleEl = $('#crDetailTitle');
    const descEl = $('#crDetailDesc');
    const tagsEl = $('#crDetailTags');
    const badgeEl = $('#crDetailBadge');
    const iconEl = $('#crDetailIcon');
    if (!titleEl || !descEl || !tagsEl) return;

    const isBn = currentLang === 'bn';
    titleEl.textContent = isBn ? node.titleBn : node.title;
    descEl.textContent = isBn ? node.descBn : node.desc;
    if (badgeEl) {
      badgeEl.textContent = isBn ? node.shortBn : node.short;
      badgeEl.style.backgroundColor = `color-mix(in srgb, ${node.color} 14%, transparent)`;
      badgeEl.style.color = node.color;
    }
    if (iconEl) {
      iconEl.innerHTML = CR_NODE_ICONS[node.id] || CR_NODE_ICONS[0];
      iconEl.style.color = node.color;
      iconEl.style.backgroundColor = `color-mix(in srgb, ${node.color} 12%, transparent)`;
    }
    tagsEl.innerHTML = node.tags
      .map((tag) => `<span class="chip rounded-full px-3 py-1 text-xs font-medium text-[var(--txt)]">${tag}</span>`)
      .join('');

    $$('[data-cr-node]').forEach((btn) => {
      const active = Number(btn.dataset.crNode) === id;
      btn.classList.toggle('ring-2', active);
      btn.classList.toggle('ring-[var(--ac)]', active);
    });
  }

  $$('[data-cr-node]').forEach((btn) => {
    btn.addEventListener('click', () => renderClassroomDetail(Number(btn.dataset.crNode)));
  });
  renderClassroomDetail(0);

  // -------------------------------------------------------
  // 5. 18 PRODUCTS & INDUSTRY SOLUTIONS (COMPACT PHOTO CARDS)
  // -------------------------------------------------------
  const PRODUCTS_DATA = [
    { cat: 'erp', badge: 'ERP', color: '#0b64e0', img: './assets/img/products/01-business-erp.jpg', title: 'Business ERP Software', titleBn: 'বিজনেস ERP সফটওয়্যার', desc: 'Inventory, sales, purchase, HR, accounts & reporting in one cloud platform.', descBn: 'ইনভেন্টরি, বিক্রয়, ক্রয়, HR, হিসাব ও রিপোর্টিং এক প্ল্যাটফর্মে।', modules: ['Inventory', 'Sales', 'Accounts'], stat: '500+ Clients', statBn: '৫০০+ ক্লায়েন্ট' },
    { cat: 'education', badge: 'Education', color: '#6a3fd0', img: './assets/img/products/02-education-erp.jpg', href: './learnerp.html', title: 'Education ERP (LearnER)', titleBn: 'এডুকেশন ERP (LearnER)', desc: 'School, college & university admissions, fees, exams & Policy 2026 LMS.', descBn: 'স্কুল-কলেজের ভর্তি, ফি, পরীক্ষা, ফলাফল ও নীতিমালা ২০২৬।', modules: ['Student', 'SPG Fee', 'Exam'], stat: '500+ Campuses', statBn: '৫০০+ প্রতিষ্ঠান' },
    { cat: 'service', badge: 'Legal SaaS', color: '#10b77f', img: './assets/img/advocate/dashboard.png', href: 'https://advocate.smartsoft.bd/', external: true, title: 'Smart Advocate (Legal SaaS)', titleBn: 'এডভোকেট ম্যানেজমেন্ট (Smart Advocate)', desc: 'Law firm case tracking, court calendars, client portal, documents & billing.', descBn: 'মামলার নথি, কোর্ট ক্যালেন্ডার, ক্লায়েন্ট পোর্টাল ও বিলিং।', modules: ['Cases', 'Calendar', 'Billing'], stat: 'Cloud SaaS', statBn: 'ক্লাউড SaaS' },
    { cat: 'service', badge: 'Attendance', color: '#007242', img: './assets/img/checkin/dashboard.jpeg', href: './smart-attendance.html', title: 'SmartHazira (CHECK-IN)', titleBn: 'স্মার্ট হাজিরা (CHECK-IN)', desc: 'Face AI, fingerprint, RFID & GPS attendance with 3s cloud sync & payroll.', descBn: 'ফেস AI, ফিঙ্গারপ্রিন্ট ও GPS হাজিরা, অটো পে-রোল।', modules: ['Face AI', 'Fingerprint', 'Payroll'], stat: '5,000+ Sites', statBn: '৫,০০০+ সাইট' },
    { cat: 'erp', badge: 'POS', color: '#007242', img: './assets/img/products/05-pos-retail.jpg', title: 'Point of Sale (POS)', titleBn: 'পয়েন্ট অব সেল (POS)', desc: 'Fast retail billing, barcode scanning, stock sync & daily profit reports.', descBn: 'দ্রুত রিটেইল বিলিং, বারকোড স্ক্যানিং ও স্টক সিংক।', modules: ['Billing', 'Barcode', 'Stock'], stat: '150+ Stores', statBn: '১৫০+ স্টোর' },
    { cat: 'erp', badge: 'CRM', color: '#b45309', img: './assets/img/products/06-crm-billing.jpg', title: 'CRM & Billing System', titleBn: 'CRM ও বিলিং সিস্টেম', desc: 'Client pipeline management, automated invoicing, and payment reminders.', descBn: 'গ্রাহক ব্যবস্থাপনা, স্বয়ংক্রিয় ইনভয়েস ও পেমেন্ট ট্র্যাকিং।', modules: ['CRM', 'Invoice', 'Pipeline'], stat: '80+ Firms', statBn: '৮০+ ব্যবসা' },
    { cat: 'erp', badge: 'Finance', color: '#0088b8', img: './assets/img/products/07-accounting-erp.jpg', title: 'Accounting ERP', titleBn: 'অ্যাকাউন্টিং ERP', desc: 'Double-entry ledger, trial balance, P&L, balance sheet & VAT compliance.', descBn: 'ডাবল-এন্ট্রি লেজার, ট্রায়াল ব্যালেন্স, লাভ-ক্ষতি ও VAT।', modules: ['Ledger', 'P&L', 'VAT/TAX'], stat: '120+ Firms', statBn: '১২০+ কোম্পানি' },
    { cat: 'industry', badge: 'Distribution', color: '#d97706', img: './assets/img/products/08-distribution.jpg', title: 'Distribution Software', titleBn: 'ডিস্ট্রিবিউশন সফটওয়্যার', desc: 'Multi-warehouse stock, dealer routes, territory sales & delivery tracking.', descBn: 'মাল্টি-ওয়্যারহাউস, রুট প্ল্যানিং ও ডিলার ব্যবস্থাপনা।', modules: ['Warehouse', 'Routes', 'Dealers'], stat: '60+ Depots', statBn: '৬০+ ডিপো' },
    { cat: 'industry', badge: 'Jewellery', color: '#b45309', img: './assets/img/products/09-jewellery.jpg', title: 'Gold & Diamond ERP', titleBn: 'গোল্ড ও ডায়মন্ড ERP', desc: 'Gold weight, purity, making charge, old-gold exchange & hallmark stock.', descBn: 'সোনার ওজন, খাঁটিত্ব, মেকিং চার্জ ও হলমার্ক হিসাব।', modules: ['Purity', 'Exchange', 'Hallmark'], stat: '40+ Shops', statBn: '৪০+ জুয়েলার্স' },
    { cat: 'industry', badge: 'Factory', color: '#c81e42', img: './assets/img/products/10-manufacturing.jpg', title: 'Manufacturing ERP', titleBn: 'ম্যানুফ্যাকচারিং ERP', desc: 'Production planning, BOM, work orders, raw materials & quality checks.', descBn: 'উৎপাদন পরিকল্পনা, BOM, কাঁচামাল ও কোয়ালিটি কন্ট্রোল।', modules: ['BOM', 'Work Order', 'QC'], stat: '35+ Plants', statBn: '৩৫+ কারখানা' },
    { cat: 'service', badge: 'HMS', color: '#e11d48', img: './assets/img/products/11-hospital-hms.jpg', title: 'Hospital Management (HMS)', titleBn: 'হাসপাতাল ব্যবস্থাপনা (HMS)', desc: 'OPD/IPD patient care, pharmacy, pathology lab, billing & bed scheduling.', descBn: 'OPD/IPD, ফার্মেসি, ল্যাব, বিলিং ও বেড ব্যবস্থাপনা।', modules: ['OPD/IPD', 'Lab', 'Pharmacy'], stat: '25+ Clinics', statBn: '২৫+ হাসপাতাল' },
    { cat: 'service', badge: 'Logistics', color: '#0055c8', img: './assets/img/products/12-courier.jpg', title: 'Courier & Logistics ERP', titleBn: 'কুরিয়ার ও লজিস্টিক্স', desc: 'Parcel booking, hub tracking, COD reconciliation & rider SMS alerts.', descBn: 'পার্সেল বুকিং, লাইভ ট্র্যাকিং, COD ও এজেন্ট নেটওয়ার্ক।', modules: ['Tracking', 'COD', 'SMS'], stat: '20+ Hubs', statBn: '২০+ কুরিয়ার' },
    { cat: 'service', badge: 'Queue', color: '#007242', img: './assets/img/products/13-token-queue.jpg', title: 'Token-Queue System', titleBn: 'টোকেন-কিউ ব্যবস্থাপনা', desc: 'Smart digital queue tokens, TV display counter & SMS turn alerts.', descBn: 'ডিজিটাল কিউ টোকেন, ডিসপ্লে স্ক্রিন ও SMS নোটিফিকেশন।', modules: ['Token', 'Display', 'Analytics'], stat: '50+ Desks', statBn: '৫০+ অফিস' },
    { cat: 'industry', badge: 'Fleet', color: '#6a3fd0', img: './assets/img/products/14-vehicle-fleet.jpg', title: 'Vehicle & Fleet ERP', titleBn: 'ভেহিকেল ও ফ্লিট ERP', desc: 'GPS trip logs, fuel consumption, driver roster & service maintenance.', descBn: 'ফ্লিট ট্র্যাকিং, জ্বালানি খরচ ও ড্রাইভার ব্যবস্থাপনা।', modules: ['Trips', 'Fuel', 'Service'], stat: '30+ Fleets', statBn: '৩০+ ফ্লিট' },
    { cat: 'erp', badge: 'Trading', color: '#b45309', img: './assets/img/products/15-trading-erp.jpg', title: 'Trading Business ERP', titleBn: 'ট্রেডিং বিজনেস ERP', desc: 'Import/export LC management, supplier ledger, stock & profit analysis.', descBn: 'আমদানি-রপ্তানি LC, সাপ্লায়ার, স্টক ও লাভ বিশ্লেষণ।', modules: ['LC Mgmt', 'Suppliers', 'Profit'], stat: '45+ Traders', statBn: '৪৫+ ট্রেডার' },
    { cat: 'industry', badge: 'RMG', color: '#be185d', img: './assets/img/products/16-rmg-garments.jpg', title: 'RMG / Garments ERP', titleBn: 'গার্মেন্টস ERP', desc: 'Order costing, fabric tracking, cutting, sewing line & export compliance.', descBn: 'অর্ডার কস্টিং, ফেব্রিক, কাটিং-সুইং ও বায়ার কমপ্লায়েন্স।', modules: ['Costing', 'Cutting', 'Export'], stat: '15+ Mills', statBn: '১৫+ ফ্যাক্টরি' },
    { cat: 'service', badge: 'MFI / NGO', color: '#0f766e', img: './assets/img/products/17-microcredit.jpg', title: 'Microcredit ERP', titleBn: 'মাইক্রোক্রেডিট ERP', desc: 'NGO loan disbursement, EMI collection, savings & field officer tracking.', descBn: 'NGO ঋণ বিতরণ, EMI সংগ্রহ, সঞ্চয় ও ফিল্ড ট্র্যাকিং।', modules: ['Loans', 'EMI', 'Savings'], stat: '20+ NGOs', statBn: '২০+ এনজিও' },
    { cat: 'erp', badge: 'Custom', color: '#0b64e0', img: './assets/img/products/18-custom-dev.jpg', title: 'Custom Software & IoT', titleBn: 'কাস্টম সফটওয়্যার ও IoT', desc: 'Tailor-made web, mobile app, REST API, AI/ML & IoT automation builds.', descBn: 'ওয়েব, মোবাইল অ্যাপ, API, AI ও IoT-এর কাস্টম ডেভেলপমেন্ট।', modules: ['Web/App', 'API', 'AI/IoT'], stat: '50% Savings', statBn: '৫০% সাশ্রয়' }
  ];

  let activeProdCat = 'all';
  let prodQuery = '';

  function renderProducts() {
    const grid = $('#productsGrid');
    const emptyEl = $('#productsEmpty');
    if (!grid) return;

    const isBn = currentLang === 'bn';
    const q = prodQuery.trim().toLowerCase();
    const filtered = PRODUCTS_DATA.filter((p) => {
      const catOk = activeProdCat === 'all' || p.cat === activeProdCat;
      if (!catOk) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.titleBn.toLowerCase().includes(q) ||
        p.desc.toLowerCase().includes(q) ||
        p.modules.some((m) => m.toLowerCase().includes(q))
      );
    });

    if (emptyEl) emptyEl.classList.toggle('hidden', filtered.length > 0);
    grid.innerHTML = filtered
      .map((p) => {
        const title = isBn ? p.titleBn : p.title;
        const desc = isBn ? p.descBn : p.desc;
        const stat = isBn ? p.statBn : p.stat;
        const targetHref = p.href || '#contact';
        const extAttrs = p.external ? ' target="_blank" rel="noopener noreferrer"' : '';
        const learnMore = p.href
          ? (isBn ? 'ফিচার দেখুন' : 'Explore features')
          : (isBn ? 'বিস্তারিত' : 'Learn more');
        const mods = p.modules
          .slice(0, 3)
          .map((m) => `<span class="chip rounded-full px-2 py-0.5 text-[10px] font-medium text-[var(--muted)]">${m}</span>`)
          .join('');
        return `
          <article class="glass group flex flex-col overflow-hidden rounded-2xl">
            <div class="relative h-24 overflow-hidden bg-slate-200">
              <img src="${p.img}" alt="${title}" class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" loading="lazy">
              <div class="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent"></div>
              <span class="absolute left-2.5 top-2.5 inline-flex items-center rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold shadow-xs" style="color:${p.color}">${p.badge}</span>
              <span class="absolute right-2.5 bottom-2 rounded-full bg-black/55 backdrop-blur-xs px-2 py-0.5 text-[10px] font-semibold text-white">${stat}</span>
            </div>
            <div class="flex flex-1 flex-col p-3.5">
              <h3 class="text-[15px] font-bold leading-snug text-[var(--txt)]">${p.href ? `<a href="${targetHref}"${extAttrs} class="hover:text-[var(--ac)] transition-colors">${title}</a>` : title}</h3>
              <p class="mt-1 text-xs leading-relaxed text-[var(--muted)] line-clamp-2">${desc}</p>
              <div class="mt-2.5 flex flex-wrap gap-1">${mods}</div>
              <div class="mt-auto pt-3">
                <div class="border-t border-[var(--line)] pt-2.5">
                  <a href="${targetHref}"${extAttrs} class="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ac)] hover:underline">
                    ${learnMore}
                    <svg class="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6"/></svg>
                  </a>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  $$('[data-prod-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeProdCat = btn.dataset.prodCat;
      $$('[data-prod-cat]').forEach((b) => {
        const active = b.dataset.prodCat === activeProdCat;
        b.setAttribute('aria-pressed', String(active));
        b.className = active
          ? 'rounded-full bg-[var(--ac2)] px-4 py-1.5 text-sm font-semibold text-white transition'
          : 'rounded-full border border-[var(--line)] bg-[var(--card)] px-4 py-1.5 text-sm font-medium text-[var(--muted)] hover:border-[var(--ac)] hover:text-[var(--txt)] transition';
      });
      renderProducts();
    });
  });

  const searchInput = $('#productSearch');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      prodQuery = e.target.value;
      renderProducts();
    });
  }
  renderProducts();

  // -------------------------------------------------------
  // 5B. PROJECT PORTFOLIO (SOILSENSE + DOWNLOADED CLIENT LOGOS + CASE STUDIES)
  // -------------------------------------------------------
  const PORTFOLIO_CASE_STUDIES = {
    srdi: {
      cat: 'gov',
      sector: 'GovTech & Agritech GIS',
      sectorBn: 'সরকারি এগ্রিটেক ও GIS',
      color: '#007242',
      title: 'SoilSense — Soil Resource & Agricultural GIS Platform',
      titleBn: 'SoilSense — মৃত্তিকা সম্পদ ও কৃষি GIS প্ল্যাটফর্ম',
      scope: 'SRDI Decision Platform · Upazila Soil Mapping · Lab Analytics · Crop Fertilizer Advisory',
      summary: 'Engineered SoilSense, a full-stack Laravel + Inertia.js agricultural GIS decision system for soil research scientists to map Upazila soil series polygons via Leaflet, track GPS-referenced laboratory soil chemistry (pH, OM, N, P, K, S, Zn, B, Ca, Mg), generate crop-specific fertilizer schedules, and evaluate multi-season cropping suitability across highland to lowland zones.',
      summaryBn: 'SoilSense — উপজেলা ভিত্তিক মৃত্তিকা সিরিজ GIS মানচিত্র, GPS-যুক্ত ল্যাব মাটি পরীক্ষা (pH, OM, N, P, K, Zn, B), ফসলভিত্তিক সুষম সার সুপারিশ এবং মৌসুমি শস্য বিন্যাস বিশ্লেষণের জন্য পূর্ণাঙ্গ বাংলা ইউনিকোড প্ল্যাটফর্ম।',
      metrics: [
        { label: 'Architecture', value: 'Laravel + Inertia + Leaflet GIS' },
        { label: 'Soil Chemistry', value: '10+ Lab Parameters' },
        { label: 'Access Security', value: '2FA & Passkey Auth' }
      ],
      deliverables: ['Interactive Upazila Soil Series Atlas (ha / Acre / Bigha)', 'Geo-tagged Soil Sample Points & Layer Depth Profiler', 'Crop Variety Fertilizer Calculator with Split Schedule', 'Cropping Pattern & Land Suitability Matrix'],
      stack: ['PHP Laravel', 'Inertia.js', 'Leaflet GIS', 'GeoJSON', 'Passkey / 2FA', 'Bengali Unicode UI']
    }
  };

  const PORTFOLIO_ITEMS = [
    {
      id: 'shomaji-legal',
      cat: 'legal',
      sector: 'Law Firm & Chambers',
      sectorBn: 'ল-ফার্ম ও লিগ্যাল প্র্যাকটিস',
      color: '#0b4bb8',
      badge: 'Since 1986 · Dhaka',
      domain: 'shomaji-legal.com',
      logo: './assets/img/portfolio/shomaji-legal.webp',
      title: 'Shomaji & Associates',
      titleBn: 'শমাজি অ্যান্ড অ্যাসোসিয়েটস (লিগ্যাল প্র্যাকটিশনার্স)',
      scope: 'Criminal Litigation · Civil Disputes · Corporate Law · Press Archive',
      summary: 'Full-service Dhaka law firm portal led by Advocate Ehsanul Haque Shomaji — featuring Practice Areas, Notable Cases & Suits, Attorney Directory, Print & Electronic Press Archive, and Client Inquiry.',
      summaryBn: 'ঢাকার স্বনামধন্য পূর্ণাঙ্গ ল-ফার্ম ওয়েব পোর্টাল — ক্রিমিনাল লিটিগেশন, সিভিল বিরোধ, কর্পোরেট ল, নোটেবল কেস আর্কাইভ এবং প্রেস ব্রিফিং।',
      metrics: [
        { label: 'Practice Areas', value: 'Criminal · Civil · Corporate' },
        { label: 'Legacy', value: 'Dhaka Law Chambers Since 1986' },
        { label: 'CMS Modules', value: 'Cases · Insights · Press · Gallery' }
      ],
      deliverables: ['Notable Cases, Suits & Legal Insights Repository', 'Electronic & Print Media Press Briefing Archive', 'Service Area Pages (Criminal, Civil, Corporate, Family)', 'Multi-Slide Chambers Showcase & Direct Consultation Routing'],
      stack: ['Web Platform', 'Case Archive', 'Media Repository', 'Dark Mode UI']
    },
    {
      id: 'blackstone-legal',
      cat: 'legal',
      sector: 'Law Firm & Advocacy',
      sectorBn: 'সুপ্রিম কোর্ট ও কর্পোরেট ল-ফার্ম',
      color: '#1e293b',
      badge: 'Bar Council Registered',
      domain: 'blackstonebd.legal',
      logo: './assets/img/portfolio/blackstone-legal.jpeg',
      title: 'Blackstone Legal Associates',
      titleBn: 'ব্ল্যাকস্টোন লিগ্যাল অ্যাসোসিয়েটস',
      scope: 'Practice Areas · Attorneys · Judicial Precedents · Consultation',
      summary: 'Distinguished Bangladesh law chamber platform showcasing Legal Research, Landmark Supreme Court Precedents, Courtroom Stories, TV Talkshow & Print Journalism archives, and Request Consultation workflows.',
      summaryBn: 'বাংলাদেশ বার কাউন্সিল নিবন্ধিত ল-ফার্ম পোর্টাল — জুডিশিয়াল প্রিসিডেন্ট, কোর্টরুম স্টোরি, টিভি টকশো ও প্রিন্ট মিডিয়া আর্কাইভ এবং কনসালটেশন সিস্টেম।',
      metrics: [
        { label: 'Focus', value: 'Corporate · Constitutional · Civil' },
        { label: 'Knowledge Hub', value: 'Precedents & Research Articles' },
        { label: 'Client Intake', value: 'Structured Consultation Form' }
      ],
      deliverables: ['Publications, Statutory Commentaries & Law Chamber Repository', 'Broadcast Talkshow & Print Journalism Press Archive', 'Attorney Profiles & Practice Area Showcase', 'Client Testimonials & Online Consultation Booking'],
      stack: ['Laravel Web App', 'Attorney Profiles', 'Precedents Hub', 'Media Gallery']
    },
    {
      id: 'legallens-bd',
      cat: 'legal',
      sector: 'LegalTech Portal',
      sectorBn: 'লিগ্যাল টেকনোলজি',
      color: '#6a3fd0',
      badge: 'Legal Intelligence',
      domain: 'legallensbd.com',
      logoHtml: `
        <div class="flex items-center gap-2.5 text-[#0b1f4b]">
          <span class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-[#0b4bb8] to-[#6a3fd0] text-white shadow">
            <svg class="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 3v18M4 7h16M6 7l-2 5h4l-2-5Zm12 0-2 5h4l-2-5Z"/></svg>
          </span>
          <div class="text-left leading-tight">
            <span class="block text-base font-extrabold tracking-tight text-[#0b1f4b]">LegalLens <span class="text-[#6a3fd0]">BD</span></span>
            <span class="block text-[10px] font-semibold text-slate-500">Legal Intelligence &amp; Case Lens</span>
          </div>
        </div>
      `,
      title: 'LegalLens BD',
      titleBn: 'লিগ্যাল লেন্স বিডি',
      scope: 'Legal Advisory · Digital Knowledge Base · Client Portal',
      summary: 'Dedicated legal research and digital advisory portal designed for streamlined statutory lookup, legal insights publishing, and digital client case discovery.',
      summaryBn: 'আইনি গবেষণা, স্ট্যাচুটরি তথ্য অনুসন্ধান এবং ক্লায়েন্ট লিগ্যাল অ্যাডভাইজরি পোর্টাল।',
      metrics: [
        { label: 'Domain', value: 'LegalTech & Research' },
        { label: 'UI Architecture', value: 'Fast Searchable Knowledge Hub' },
        { label: 'Experience', value: 'Responsive Bilingual Layout' }
      ],
      deliverables: ['Structured Legal Insights & Advisory Directory', 'Searchable Case & Practice Topic Architecture', 'Responsive Client Inquiry & Document Workflow', 'SEO-Optimized Legal Content Publishing Engine'],
      stack: ['Web Platform', 'Legal Research UI', 'Content Engine', 'Responsive UI']
    },
    {
      id: 'iuba-org',
      cat: 'corp',
      sector: 'Association & Cooperative',
      sectorBn: 'সদস্য ওয়েলফেয়ার ও কোঅপারেটিভ',
      color: '#059669',
      badge: 'Banani, Dhaka',
      domain: 'iubabd.org',
      logo: './assets/img/portfolio/iuba.jpg',
      title: 'Islamic University Bright Alliance (IUBA)',
      titleBn: 'ইসলামিক ইউনিভার্সিটি ব্রাইট অ্যালায়েন্স (IUBA)',
      scope: 'Member Directory · Cooperative Savings · AGM Events · Portal Login',
      summary: 'Member cooperative and welfare association portal facilitating structured member onboarding & login, AGM gallery showcases, executive committee governance, and socioeconomic savings programs.',
      summaryBn: 'বনানী, ঢাকা ভিত্তিক সমবায় ও কল্যাণ সমিতির ওয়েব পোর্টাল — সদস্য নিবন্ধন ও লগইন, কার্যনির্বাহী কমিটি, AGM ইভেন্ট ও সঞ্চয়/বিনিয়োগ কর্মসূচি।',
      metrics: [
        { label: 'Governance', value: 'Executive Committee & Messages' },
        { label: 'Portal Access', value: 'Member Registration & Login' },
        { label: 'Community', value: 'AGM Events & Impact Tracker' }
      ],
      deliverables: ['Member Registration, Verification & Directory Search', 'Executive Committee & Leadership Messages Showcase', 'AGM 2026 Events Gallery & Cooperative News Hub', 'Financial Cooperation & Welfare Program Overview'],
      stack: ['PHP Laravel', 'Member Auth', 'Committee CMS', 'Event Gallery']
    },
    {
      id: 'interx-developers',
      cat: 'corp',
      sector: 'Real Estate & Property',
      sectorBn: 'রিয়েল এস্টেট ও ডেভেলপার',
      color: '#0f172a',
      badge: 'Domain Private',
      domain: null,
      logo: './assets/img/portfolio/interx.png',
      title: 'InterX Ltd. (InterX Developers)',
      titleBn: 'ইন্টারএক্স লিমিটেড (রিয়েল এস্টেট ডেভেলপার)',
      scope: 'Residential Projects · NRB Landowners · Homeowners Stats',
      summary: 'Real estate developer corporate platform presenting ongoing apartment developments across Dhaka, dedicated NRB (Non-Resident Bangladeshi) Landowners portal, Quality Policy, and homeownership guides.',
      summaryBn: 'ঢাকার রিয়েল এস্টেট ডেভেলপমেন্ট পোর্টাল — চলমান আবাসন প্রকল্প, প্রবাসী বাংলাদেশি (NRB) ল্যান্ডওনার পোর্টাল, কোয়ালিটি পলিসি ও বুকিং ব্যবস্থাপনা।',
      metrics: [
        { label: 'Track Record', value: '5 Ongoing · 66 Units Sold' },
        { label: 'Clientele', value: '52+ Happy Homeowners' },
        { label: 'Special Wing', value: 'NRB & Landowners Portal' }
      ],
      deliverables: ['Interactive Residential Project Showcase & Floor Resources', 'Dedicated NRB (Non-Resident Bangladeshi) & Landowner Desk', 'Management Team, Quality Policy & Testimonial Modules', 'News Briefing, Careers & Homeownership Inquiry System'],
      stack: ['Modern Web Stack', 'Project Showcase', 'NRB Desk', 'Lead Capture']
    },
    {
      id: 'carehome-bd',
      cat: 'corp',
      sector: 'Student Residence & Housing',
      sectorBn: 'নিরাপদ ছাত্রী নিবাস ও আবাসন',
      color: '#e11d48',
      badge: 'Dhaka Residence',
      domain: 'carehomebd.com',
      logo: './assets/img/portfolio/carehome.png',
      title: 'Care Girls Hostel (CareHomeBD)',
      titleBn: 'কেয়ার গার্লস হোস্টেল — নিরাপদ নারী আবাসন',
      scope: 'AC/Non-AC Rooms · 24/7 Security · Transport · Meal Plan',
      summary: 'Bilingual student housing platform tailored for school, college, and university female students in Dhaka — highlighting room tiers, 24/7 security & transport, hostel facilities, and guardian booking.',
      summaryBn: 'ঢাকার ইব্রাহিমপুরে স্কুল, কলেজ ও বিশ্ববিদ্যালয়ের ছাত্রীদের জন্য নিরাপদ আবাসন ও কোচিং সুবিধা সংক্রান্ত দ্বিভাষিক ওয়েব পোর্টাল।',
      metrics: [
        { label: 'Target Residents', value: 'School · College · University' },
        { label: 'Facilities', value: '24/7 Security · Transport · Dining' },
        { label: 'Booking UX', value: 'Bengali + English Language Switch' }
      ],
      deliverables: ['Bilingual Bangla/English Landing & Facility Experience', 'AC & Non-AC Room Tier Visual Showcase', '24/7 Security, Transport & Study Room Highlights', 'Guardian Inquiry & Seat Reservation Workflow'],
      stack: ['Alpine.js + Tailwind', 'Bilingual EN/BN', 'Room Showcase', 'Seat Inquiry']
    },
    {
      id: 'learner-portal',
      cat: 'erp',
      sector: 'Education Technology',
      sectorBn: 'শিক্ষা প্রযুক্তি',
      color: '#6a3fd0',
      badge: '15+ Live Institutions',
      logoHtml: `
        <img src="./assets/img/learner-logo.png" alt="LearnER ERP" class="max-h-14 w-auto object-contain" loading="lazy">
      `,
      title: 'LearnER Campus ERP & Policy 2026 Suite',
      titleBn: 'LearnER ক্যাম্পাস ERP ও নীতিমালা ২০২৬ পোর্টাল',
      scope: 'Online Admission · SPG Fees · Exam & Digital Admit',
      summary: 'End-to-end institutional management platform powering multi-campus schools, colleges, and madrasas with Sonali Payment Gateway (SPG) reconciliation, automated GPA/CGPA processing, and QR-verified digital admit cards.',
      summaryBn: 'বহু শিক্ষাপ্রতিষ্ঠানে অনলাইন ভর্তি, সোনালী ব্যাংক SPG ফি সংগ্রহ, স্বয়ংক্রিয় GPA/CGPA ফলাফল ও QR-যুক্ত ডিজিটাল এডমিট কার্ড ব্যবস্থাপনা।',
      metrics: [
        { label: 'Deployments', value: '15+ Institutions' },
        { label: 'Banking', value: 'Sonali Bank SPG & PayStation' },
        { label: 'Compliance', value: 'BD National Policy 2026' }
      ],
      deliverables: ['Online Admission & Student Information System', 'Sonali Payment Gateway Fee Collection & Receipting', 'Printable QR-Verified Admit Card & Marksheet Generator', 'Role-Based Principal, Teacher, Student & Guardian Dashboards'],
      stack: ['PHP Laravel', 'SPG API', 'QR Security', 'SMS Gateway', 'Android App']
    },
    {
      id: 'smarthazira-cloud',
      cat: 'erp',
      sector: 'Biometric & Cloud IoT',
      sectorBn: 'বায়োমেট্রিক ও ক্লাউড IoT',
      color: '#0055c8',
      badge: '5,000+ Terminals',
      logo: './assets/img/checkin/logo.png',
      title: 'SmartHazira (CHECK-IN) Biometric Suite',
      titleBn: 'SmartHazira বায়োমেট্রিক ক্লাউড প্ল্যাটফর্ম',
      scope: 'Face AI · Fingerprint · GPS · Payroll Integration',
      summary: 'Real-time cloud attendance orchestration connecting Hikvision/ZKTeco biometric terminals across schools, RMG factories, hospitals, and offices with <3s punch push, guardian SMS alerts, and automated shift payroll.',
      summaryBn: 'স্কুল, কারখানা, হাসপাতাল ও অফিসের বায়োমেট্রিক ডিভাইস থেকে ৩ সেকেন্ডের মধ্যে ক্লাউড সিংক, অভিভাবক SMS অ্যালার্ট ও অটো শিফট পে-রোল।',
      metrics: [
        { label: 'Response Speed', value: '<3 Seconds Cloud Push' },
        { label: 'Capture Modes', value: 'Face AI · Finger · RFID · GPS' },
        { label: 'Sectors', value: 'Edu · RMG · Govt · Health' }
      ],
      deliverables: ['Real-Time Device Push Listener & Multi-Branch Aggregation', 'Automated Late/Absent Guardian & HR SMS Triggers', 'Shift, Roster, Overtime & Leave Payroll Engine', 'Mobile App Geo-Fence Punching for Field Officers'],
      stack: ['Cloud Sync API', 'Biometric SDK', 'Shift Payroll', 'SMS Engine', 'Flutter App']
    },
    {
      id: 'hospital-hms',
      cat: 'erp',
      sector: 'Healthcare Enterprise',
      sectorBn: 'স্বাস্থ্যসেবা ও হাসপাতাল',
      color: '#e11d48',
      badge: '25+ Hospitals',
      logoHtml: `
        <div class="flex items-center gap-2.5 text-[#881337]">
          <span class="grid h-10 w-10 place-items-center rounded-xl bg-rose-600 text-white shadow">
            <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path d="M12 6v12M6 12h12"/><rect x="3" y="3" width="18" height="18" rx="4"/></svg>
          </span>
          <span class="text-sm font-extrabold tracking-tight">SmartHMS · Clinical ERP</span>
        </div>
      `,
      title: 'Hospital & Diagnostic Management Platform',
      titleBn: 'হাসপাতাল ও ডায়াগনস্টিক ম্যানেজমেন্ট ERP',
      scope: 'OPD/IPD · Diagnostic Lab · Pharmacy · Billing',
      summary: 'Complete healthcare ERP streamlining patient registration, OPD ticketing, IPD bed allocation, automated diagnostic lab reporting, pharmacy batch/expiry inventory, and centralized financial ledgers.',
      summaryBn: 'রোগী নিবন্ধন, OPD/IPD, বেড ব্যবস্থাপনা, ডায়াগনস্টিক ল্যাব রিপোর্ট, ফার্মেসি স্টক ও সেন্ট্রাল বিলিং অটোমেশন।',
      metrics: [
        { label: 'Installations', value: '25+ Hospitals & Clinics' },
        { label: 'Core Modules', value: 'OPD · IPD · Lab · Pharmacy' },
        { label: 'Reporting', value: 'Commission & Ledger Ready' }
      ],
      deliverables: ['OPD Queue Ticketing & Doctor Roster Scheduling', 'Diagnostic Test Invoice & Barcode Sample Workflow', 'IPD Admission, Ward/Cabin Billing & Discharge Summary', 'Pharmacy Expiry Alerts & Double-Entry Accounting'],
      stack: ['Laravel ERP', 'Barcode Lab', 'Pharmacy Inventory', 'Double-Entry Ledger']
    },
    {
      id: 'rmg-factory-erp',
      cat: 'erp',
      sector: 'RMG & Manufacturing',
      sectorBn: 'গার্মেন্টস ও উৎপাদন শিল্প',
      color: '#d97706',
      badge: '15+ Factories',
      logoHtml: `
        <div class="flex items-center gap-2.5 text-[#78350f]">
          <span class="grid h-10 w-10 place-items-center rounded-xl bg-amber-600 text-white shadow">
            <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M2 20h20M4 20V8l6 4V8l6 4V4h4v16"/></svg>
          </span>
          <span class="text-sm font-extrabold tracking-tight">Garments &amp; Factory ERP</span>
        </div>
      `,
      title: 'Garments Production & Merchandising ERP',
      titleBn: 'গার্মেন্টস প্রোডাকশন ও মার্চেন্ডাইজিং ERP',
      scope: 'BOM Costing · Cutting · Sewing · Export Compliance',
      summary: 'Industrial ERP engineered for garment and manufacturing plants to monitor buyer orders, fabric consumption BOM, cutting-to-finishing hourly line output, LC tracking, and compliance audits.',
      summaryBn: 'বায়ার অর্ডার, ফেব্রিক কস্টিং ও BOM, কাটিং-সুইং-ফিনিশিং লাইন ট্র্যাকিং, LC ব্যবস্থাপনা ও কমপ্লায়েন্স রিপোর্টিং।',
      metrics: [
        { label: 'Factory Footprint', value: '15+ Production Plants' },
        { label: 'Efficiency', value: 'BOM to Shipment Tracking' },
        { label: 'Compliance', value: 'Buyer Audit & LC Ready' }
      ],
      deliverables: ['Merchandising Style Costing & Material BOM', 'Cutting, Sewing Line Output & Quality Defect Tracking', 'Commercial Back-to-Back LC & Shipment Documentation', 'Biometric Shift Attendance & Piece-Rate Payroll Sync'],
      stack: ['PHP Laravel', 'BOM Engine', 'LC Commercial', 'Biometric Payroll']
    }
  ];

  // Store item lookup in PORTFOLIO_CASE_STUDIES
  PORTFOLIO_ITEMS.forEach((item) => {
    PORTFOLIO_CASE_STUDIES[item.id] = item;
  });

  // SoilSense Spotlight interactive preview module tabs
  $$('[data-srdi-tab]').forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.srdiTab;
      $$('[data-srdi-tab]').forEach((t) => {
        const active = t.dataset.srdiTab === target;
        t.setAttribute('aria-selected', String(active));
        t.className = active
          ? 'rounded-full bg-[#059669] px-3.5 py-1 text-[11px] font-bold text-white shadow-sm transition'
          : 'rounded-full bg-slate-100 px-3.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-200 transition';
      });
      $$('[data-srdi-panel]').forEach((panel) => {
        panel.classList.toggle('hidden', panel.dataset.srdiPanel !== target);
      });
    });
  });

  let activePortfolioCat = 'all';

  function renderPortfolio() {
    const grid = $('#portfolioGrid');
    const spotlight = $('#srdiSpotlightCard');
    if (!grid) return;

    const isBn = currentLang === 'bn';
    if (spotlight) {
      const showSpotlight = activePortfolioCat === 'all' || activePortfolioCat === 'gov';
      spotlight.classList.toggle('hidden', !showSpotlight);
    }

    const filtered = PORTFOLIO_ITEMS.filter((item) => activePortfolioCat === 'all' || item.cat === activePortfolioCat);
    grid.innerHTML = filtered
      .map((item) => {
        const title = isBn ? item.titleBn : item.title;
        const sector = isBn ? item.sectorBn : item.sector;
        const summary = isBn ? item.summaryBn : item.summary;
        const stackTags = item.stack
          .slice(0, 4)
          .map((t) => `<span class="chip rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-[var(--muted)]">${t}</span>`)
          .join('');
        const visualBox = item.logo
          ? `<div class="flex h-24 items-center justify-center rounded-xl border border-slate-200/80 bg-white px-5 py-3 shadow-xs">
               <img src="${item.logo}" alt="${item.title} logo" class="max-h-16 max-w-full w-auto object-contain" loading="lazy">
             </div>`
          : `<div class="flex h-24 items-center justify-center rounded-xl border border-slate-200/80 bg-white px-5 py-3 shadow-xs">
               ${item.logoHtml || ''}
             </div>`;
        const footerRight = item.domain
          ? `<a href="https://${item.domain}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-xs font-bold text-[var(--grn)] hover:underline">
               <span>${item.domain}</span>
               <svg class="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6m4-3h6v6m-11 5L21 3"/></svg>
             </a>`
          : `<span class="text-[11px] font-semibold text-[var(--muted)]">Domain Private</span>`;
        return `
          <article class="glass group flex flex-col rounded-2xl p-5 sm:p-6">
            <div class="flex items-center justify-between gap-2 mb-3">
              <span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold" style="background:color-mix(in srgb, ${item.color} 13%, transparent);color:${item.color}">${sector}</span>
              <span class="text-[11px] font-semibold text-[var(--muted)]">${item.badge}</span>
            </div>
            ${visualBox}
            <h3 class="mt-4 text-lg font-extrabold text-[var(--txt)] leading-snug">${title}</h3>
            <p class="mt-1 text-[11px] font-semibold text-[var(--ac)]">${item.scope}</p>
            <p class="mt-2 text-sm leading-relaxed text-[var(--muted)]">${summary}</p>
            <div class="mt-4 flex flex-wrap gap-1.5">${stackTags}</div>
            <div class="mt-auto pt-4">
              <div class="border-t border-[var(--line)] pt-3.5 flex items-center justify-between gap-2">
                <button type="button" data-pf-open="${item.id}" class="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[var(--ac)] hover:underline">
                  <span class="en">Case Study</span><span class="bn">বিস্তারিত</span>
                  <svg class="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6"/></svg>
                </button>
                ${footerRight}
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  $$('[data-pf-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activePortfolioCat = btn.dataset.pfCat;
      $$('[data-pf-cat]').forEach((b) => {
        const active = b.dataset.pfCat === activePortfolioCat;
        b.setAttribute('aria-pressed', String(active));
        b.className = active
          ? 'rounded-full bg-[var(--ac2)] px-4 py-1.5 text-xs sm:text-sm font-semibold text-white transition'
          : 'rounded-full border border-[var(--line)] bg-[var(--card)] px-4 py-1.5 text-xs sm:text-sm font-medium text-[var(--muted)] hover:border-[var(--ac)] hover:text-[var(--txt)] transition';
      });
      renderPortfolio();
    });
  });

  const pfDialog = $('#portfolioDialog');
  const pfDialogBody = $('#portfolioDialogBody');

  function openPortfolioCaseStudy(id) {
    const item = PORTFOLIO_CASE_STUDIES[id];
    if (!item || !pfDialog || !pfDialogBody) return;
    const domainAction = item.domain
      ? `<a href="https://${item.domain}" target="_blank" rel="noopener noreferrer" class="rounded-full bg-[var(--grn)] px-5 py-2 text-xs font-semibold text-white shadow hover:opacity-90 transition">Visit ${item.domain} ↗</a>`
      : `<a href="#contact" id="pfRequestDemoLink" class="rounded-full bg-[var(--ac2)] px-5 py-2 text-xs font-semibold text-white shadow hover:opacity-90 transition">Request Similar Project →</a>`;
    const subLabel = item.domain ? `${item.scope} · ${item.domain}` : `${item.scope} · Client Domain Protected`;
    pfDialogBody.innerHTML = `
      <div class="p-6 sm:p-8 space-y-5 text-[var(--txt)]">
        <div class="flex items-start justify-between gap-4 border-b border-[var(--line)] pb-4">
          <div class="flex items-center gap-4 min-w-0">
            ${item.logo ? `<div class="hidden sm:flex h-14 w-20 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white p-2"><img src="${item.logo}" alt="${item.title}" class="max-h-10 w-auto object-contain"></div>` : ''}
            <div class="min-w-0">
              <span class="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold" style="background:color-mix(in srgb, ${item.color} 14%, transparent);color:${item.color}">${item.sector}</span>
              <h3 class="mt-2 text-xl sm:text-2xl font-extrabold">${item.title}</h3>
              <p class="mt-1 text-xs font-semibold text-[var(--muted)]">${subLabel}</p>
            </div>
          </div>
          <button type="button" id="pfDialogClose" aria-label="Close case study" class="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-[var(--line)] hover:bg-[var(--glass)]">
            <svg class="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <p class="text-sm leading-relaxed text-[var(--muted)]">${item.summary}</p>

        <div class="grid gap-3 sm:grid-cols-3">
          ${item.metrics.map((m) => `
            <div class="glass-flat rounded-xl p-3.5">
              <div class="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">${m.label}</div>
              <div class="mt-1 text-sm font-extrabold text-[var(--txt)]">${m.value}</div>
            </div>
          `).join('')}
        </div>

        <div>
          <h4 class="text-xs font-bold uppercase tracking-[0.15em] text-[var(--muted)]">Key System Deliverables</h4>
          <ul class="mt-2.5 grid gap-2 sm:grid-cols-2 text-sm">
            ${item.deliverables.map((d) => `
              <li class="flex items-start gap-2 rounded-xl border border-[var(--line)] bg-[var(--glass)] px-3.5 py-2.5">
                <svg class="mt-0.5 h-4 w-4 shrink-0 text-[var(--grn)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M20 6 9 17l-5-5"/></svg>
                <span>${d}</span>
              </li>
            `).join('')}
          </ul>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
          <div class="flex flex-wrap gap-1.5">
            ${item.stack.map((s) => `<span class="chip rounded-full px-3 py-1 text-xs font-semibold">${s}</span>`).join('')}
          </div>
          ${domainAction}
        </div>
      </div>
    `;
    pfDialog.showModal();
    const closeBtn = $('#pfDialogClose');
    if (closeBtn) closeBtn.addEventListener('click', () => pfDialog.close());
    const reqLink = $('#pfRequestDemoLink');
    if (reqLink) reqLink.addEventListener('click', () => pfDialog.close());
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-pf-open]');
    if (btn) openPortfolioCaseStudy(btn.dataset.pfOpen);
  });
  if (pfDialog) {
    pfDialog.addEventListener('click', (e) => {
      if (e.target === pfDialog) pfDialog.close();
    });
  }
  renderPortfolio();

  // -------------------------------------------------------
  // 5C. ANIMATED HOMEPAGE CLIENT MARQUEE (REAL LOCAL LOGOS)
  // -------------------------------------------------------
  const CLIENT_MARQUEE_EDU = [
    { name: 'Victoria Jubilee Govt. High School', sub: 'Chuadanga · Est. 1880', logo: './assets/img/learnerp/inst/vjghs.png', href: './learnerp.html#institutions' },
    { name: 'Govt. Keshab Chandra College', sub: 'Jhenaidah · Govt. College', logo: './assets/img/learnerp/inst/kcc.jpeg', href: './learnerp.html#institutions' },
    { name: 'Chuadanga Collectorate School & College', sub: 'Chuadanga · LearnER ERP', logo: './assets/img/learnerp/inst/ccsc.png', href: './learnerp.html#institutions' },
    { name: 'Chuadanga Poura Degree College', sub: 'Chuadanga · Est. 1983', logo: './assets/img/learnerp/inst/cpdc.jpg', href: './learnerp.html#institutions' },
    { name: 'Gokulkhali Secondary School', sub: 'Alamdanga · Est. 1947', logo: './assets/img/learnerp/inst/gkh.jpg', href: './learnerp.html#institutions' },
    { name: 'Tikary Bazar Secondary School', sub: 'Jhenaidah Sadar · LearnER', logo: './assets/img/learnerp/inst/tbss.jpg', href: './learnerp.html#institutions' },
    { name: 'Insight International Academy', sub: 'Smart Campus · Chuadanga', logo: './assets/img/learnerp/inst/iia.png', href: './learnerp.html#institutions' },
    { name: 'Ahsanullah College', sub: 'Khulna · EIIN 117427', logo: './assets/img/learnerp/inst/ahsanullah.png', href: './learnerp.html#institutions' },
    { name: 'Monohardi Govt. Pilot Model High School', sub: 'Narsingdi · Govt. School', logo: './assets/img/learnerp/inst/monohordi.jpeg', href: './learnerp.html#institutions' },
    { name: "Chandanbari S.A. Pilot Girls' High School", sub: 'Monohardi, Narsingdi', logo: './assets/img/learnerp/inst/csapghs.jpeg', href: './learnerp.html#institutions' },
    { name: 'Gangni Pilot School & College', sub: 'Gangni, Meherpur', logo: './assets/img/learnerp/inst/gpmsc.png', href: './learnerp.html#institutions' },
    { name: 'Jibannagar Govt. Adarsha Mohila College', sub: 'Chuadanga · Govt. College', logo: './assets/img/learnerp/inst/jgamdc.jpg', href: './learnerp.html#institutions' },
    { name: 'Jibannagar Degree College', sub: 'Chuadanga · SPG Enabled', logo: './assets/img/learnerp/inst/jdc.png', href: './learnerp.html#institutions' },
    { name: "Carew's High School", sub: 'Darshana · Est. 1947', logo: './assets/img/learnerp/inst/carews.jpg', href: './learnerp.html#institutions' },
    { name: 'Shaplakoli Adarsha Secondary School', sub: 'Jibannagar, Chuadanga', logo: './assets/img/learnerp/inst/skass.png', href: './learnerp.html#institutions' },
    { name: 'Baluakandi High School', sub: 'Raipura, Narsingdi · Est. 1906', logo: './assets/img/learnerp/inst/baluakandischool.jpg', href: './learnerp.html#institutions' },
    { name: 'Chhoto Dadpur Dakhil Madrasah', sub: 'Chapainawabganj · Est. 1995', logo: './assets/img/learnerp/inst/chdm.png', href: './learnerp.html#institutions' },
    { name: 'Dhankhola Secondary School', sub: 'Gangni, Meherpur · Est. 1967', logo: './assets/img/learnerp/inst/dhsg.png', href: './learnerp.html#institutions' },
    { name: 'Kanaidanga Secondary School', sub: 'Damurhuda, Chuadanga · Est. 1995', logo: './assets/img/learnerp/inst/kanaidangass.png', href: './learnerp.html#institutions' },
    { name: "Mokterpur Secondary Girls' School", sub: 'Damurhuda, Chuadanga · Est. 2004', logo: './assets/img/learnerp/inst/mokterpursgs.jpg', href: './learnerp.html#institutions' },
    { name: "Meherpur Secondary Girls' School & College", sub: 'Meherpur · Est. 1970', logo: './assets/img/learnerp/inst/msghsac.png', href: './learnerp.html#institutions' },
    { name: 'Natipota Secondary School', sub: 'Damurhuda, Chuadanga · Est. 1942', logo: './assets/img/learnerp/inst/natipotass.jpg', href: './learnerp.html#institutions' },
    { name: 'Nezampur High School', sub: 'Nachole, Chapainawabganj', logo: './assets/img/learnerp/inst/nhsn.jpg', href: './learnerp.html#institutions' },
    { name: 'Talshari Secondary School', sub: 'Damurhuda, Chuadanga · Est. 2001', logo: './assets/img/learnerp/inst/tss115413.png', href: './learnerp.html#institutions' }
  ];

  const CLIENT_MARQUEE_CORP = [
    { name: 'Shomaji & Associates', sub: 'Law Chambers · Est. 1986', logo: './assets/img/portfolio/shomaji-legal.webp', pfId: 'shomaji-legal' },
    { name: 'Blackstone Legal Associates', sub: 'Supreme Court & Corporate Law', logo: './assets/img/portfolio/blackstone-legal.jpeg', pfId: 'blackstone-legal' },
    { name: 'LegalLens BD', sub: 'Legal Intelligence & Research', badgeSvg: '<svg class="h-6 w-6 text-[#6a3fd0]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 3v18M4 7h16M6 7l-2 5h4l-2-5Zm12 0-2 5h4l-2-5Z"/></svg>', pfId: 'legallens-bd' },
    { name: 'Islamic University Bright Alliance (IUBA)', sub: 'Cooperative Society · Banani', logo: './assets/img/portfolio/iuba.jpg', pfId: 'iuba-org' },
    { name: 'InterX Ltd. (InterX Developers)', sub: 'Real Estate & Residences', logo: './assets/img/portfolio/interx.png', pfId: 'interx-developers' },
    { name: 'Care Girls Hostel (CareHomeBD)', sub: 'Student Housing · Dhaka', logo: './assets/img/portfolio/carehome.png', pfId: 'carehome-bd' },
    { name: 'SoilSense (SRDI GIS)', sub: 'National Soil Resource GIS', badgeSvg: '<svg class="h-6 w-6 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M12 22s7-5.5 7-12a7 7 0 1 0-14 0c0 6.5 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/></svg>', pfId: 'srdi' },
    { name: 'SmartHazira (CHECK-IN)', sub: 'Biometric Attendance Cloud', logo: './assets/img/checkin/logo.png', pfId: 'smarthazira-cloud' },
    { name: 'Smart Advocate SaaS', sub: 'Legal Case Management', logo: './assets/img/advocate/logo-dark.png', href: 'https://advocate.smartsoft.bd/', external: true }
  ];

  function buildClientPillHtml(item) {
    const thumb = item.logo
      ? `<span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white p-1 shadow-2xs overflow-hidden"><img src="${item.logo}" alt="${item.name}" class="h-full w-full object-contain" loading="lazy"></span>`
      : `<span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-emerald-200 bg-emerald-50 p-1 shadow-2xs">${item.badgeSvg || ''}</span>`;
    const body = `${thumb}<span class="leading-tight"><span class="block text-xs sm:text-[13px] font-bold text-[var(--txt)] whitespace-nowrap">${item.name}</span><span class="block text-[10px] font-medium text-[var(--muted)] whitespace-nowrap">${item.sub}</span></span>`;
    if (item.pfId) {
      return `<button type="button" data-pf-open="${item.pfId}" class="client-pill-card text-left">${body}</button>`;
    }
    const ext = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${item.href}"${ext} class="client-pill-card">${body}</a>`;
  }

  function renderClientMarquees() {
    const r1 = $('#clientMarqueeRow1');
    const r2 = $('#clientMarqueeRow2');
    if (r1) {
      const groupHtml = CLIENT_MARQUEE_EDU.map(buildClientPillHtml).join('');
      r1.innerHTML = `<div class="client-marquee-group">${groupHtml}</div><div class="client-marquee-group" aria-hidden="true">${groupHtml}</div>`;
    }
    if (r2) {
      const groupHtml = CLIENT_MARQUEE_CORP.map(buildClientPillHtml).join('');
      r2.innerHTML = `<div class="client-marquee-group">${groupHtml}</div><div class="client-marquee-group" aria-hidden="true">${groupHtml}</div>`;
    }
  }
  renderClientMarquees();

  // -------------------------------------------------------
  // 6. LEADERSHIP & TEAM (All Data + All 28 Achievement Photos + Official Corporate Design)
  //    Strictly hides any field/section a member does NOT have!
  // -------------------------------------------------------
  const HASAN_HIGHLIGHTS = [
    { src: './assets/img/hasan/highlight-1.jpg', alt: 'Speaker on a red stage at the DigiMark and Hikvision Product Launching Ceremony and Partner Meet 2024', title: 'Product Launching Ceremony', meta: 'Partner Meet 2024 · DigiMark + Hikvision' },
    { src: './assets/img/hasan/highlight-2.jpg', alt: 'Presentation to a seated audience with the Smart Soft Limited slide on screen', title: 'Smart Soft Limited presentation', meta: 'Innovation in every step' },
    { src: './assets/img/hasan/highlight-3.jpg', alt: 'Committee members seated around a long table in the BASIS meeting room', title: 'Meeting at BASIS', meta: 'BASIS, Dhaka' },
    { src: './assets/img/hasan/highlight-4.jpg', alt: 'Group photo on stage at the National Youth Policy Dialogue 2025', title: 'National Youth Policy Dialogue 2025', meta: 'Radisson Blu Water Garden Hotel, Dhaka · 10 Sep 2025' },
    { src: './assets/img/hasan/highlight-5.jpg', alt: 'Partner meetup with a presenter at a whiteboard and Smart Soft Limited on the screen', title: 'Partner meetup', meta: 'Smart Soft Limited' },
    { src: './assets/img/hasan/highlight-6.jpg', alt: 'Group photo in front of the Huawei logo at the Huawei Bangladesh Academy', title: 'Huawei Bangladesh Academy', meta: 'Visit to Huawei' }
  ];

  const HASAN_TOUR = {
    src: './assets/img/hasan/tour-feature.jpg',
    alt: 'All delegates posing beneath the Hikvision towers behind the 2024 HikTech Star Tour banner',
    badge: '2024 HikTech Star Tour · Hangzhou, China',
    title: 'Hikvision Tech Star Tour',
    lead: 'A technology tour in Hangzhou, China, with a headquarters visit, product workshops and the Tech Star Gala.',
    facts: [
      { label: 'Recognition', value: 'HikTech Ambassador 2024' },
      { label: 'Location', value: 'Hangzhou, China' },
      { label: 'Workshop topic', value: 'Access control in real installations' }
    ]
  };

  const HASAN_ALBUM = [
    { cat: 'gala', src: './assets/img/hasan/tour-1.jpg', alt: 'Ambassadors lined up on stage at the Tech Star Gala signing ceremony', title: 'Ambassador signing ceremony' },
    { cat: 'hq', src: './assets/img/hasan/tour-2.jpg', alt: 'All delegates posing beneath the Hikvision towers behind the 2024 HikTech Star Tour banner', title: 'The whole 2024 tour group' },
    { cat: 'city', src: './assets/img/hasan/tour-3.jpg', alt: 'Tour group waving at the Leifeng Pagoda entrance', title: 'Hello from Leifeng Pagoda' },
    { cat: 'gala', src: './assets/img/hasan/tour-4.jpg', alt: 'Ambassadors with certificates on the Tech Star Gala stage', title: 'Tech Star Gala stage' },
    { cat: 'hq', src: './assets/img/hasan/tour-5.jpg', alt: 'Tour group in front of the Hikvision logo wall', title: 'At the Hikvision entrance' },
    { cat: 'workshop', src: './assets/img/hasan/tour-6.jpg', alt: 'Delegates seated at the Group 1 table during the workshop', title: 'Group 1 workshop' },
    { cat: 'city', src: './assets/img/hasan/tour-7.jpg', alt: 'Group portrait on the steps below Leifeng Pagoda', title: 'Below the pagoda' },
    { cat: 'hq', src: './assets/img/hasan/tour-8.jpg', alt: 'Delegates holding the Connecting Stars for Brilliance banner', title: 'Connecting Stars for Brilliance' },
    { cat: 'hq', src: './assets/img/hasan/tour-9.jpg', alt: 'Delegates standing beside a coach outside the campus', title: 'Beside the tour coach' },
    { cat: 'city', src: './assets/img/hasan/tour-10.jpg', alt: 'Group photo in front of a white wall with calligraphy at Xixi Wetland', title: 'Xixi Wetland' },
    { cat: 'gala', src: './assets/img/hasan/tour-11.jpg', alt: 'A handshake on stage during the certificate presentation', title: 'Certificates on stage' },
    { cat: 'workshop', src: './assets/img/hasan/tour-12.jpg', alt: 'Three participants at a workshop table', title: 'Workshop table' },
    { cat: 'hq', src: './assets/img/hasan/tour-13.jpg', alt: 'Delegates gathered in the Hikvision lobby for a briefing', title: 'Welcome in the lobby' },
    { cat: 'city', src: './assets/img/hasan/tour-14.jpg', alt: 'Delegates posing with thumbs up at a dinner table', title: 'Dinner with new friends' },
    { cat: 'hq', src: './assets/img/hasan/tour-15.jpg', alt: 'Guests posing in the Hikvision reception lobby', title: 'Hikvision reception' },
    { cat: 'workshop', src: './assets/img/hasan/tour-16.jpg', alt: 'A participant presenting group findings beside a whiteboard', title: 'Presenting workshop findings' },
    { cat: 'city', src: './assets/img/hasan/tour-17.jpg', alt: 'Evening group photo outside a noodle restaurant', title: 'An evening in Hangzhou' },
    { cat: 'hq', src: './assets/img/hasan/tour-18.jpg', alt: 'Delegates watching a display in the Hikvision showcase', title: 'Inside the technology showcase' },
    { cat: 'city', src: './assets/img/hasan/tour-19.jpg', alt: 'Friends cheering at the gate of the Leifeng Pagoda scenic area', title: 'Leifeng Pagoda gate' },
    { cat: 'hq', src: './assets/img/hasan/tour-20.jpg', alt: 'Tour briefing in the car park beside two coaches', title: 'Briefing before the coaches' },
    { cat: 'city', src: './assets/img/hasan/tour-21.jpg', alt: 'Tour delegates posing together indoors', title: 'Tour friends' }
  ];

  const TEAM_MEMBERS = [
    {
      id: 'nahidur',
      name: 'Md. Nahidur Rahman',
      designation: 'Chairman',
      companies: ['Smart Soft Limited'],
      photo: './assets/img/member-nahidur.jpg',
      bio: 'Md. Nahidur Rahman is the Chairman of Smart Soft Limited, providing strategic vision, corporate leadership, and governance to drive continuous innovation and institutional digital transformation.',
      email: 'nahid@smartsoft.bd',
      phone: '+8801712308623',
      linkedin: '/' // placeholder on devsite -> auto-hidden
    },
    {
      id: 'hasan',
      name: 'Hasan Mahmud',
      designation: 'Managing Director',
      companies: ['Smart Soft Limited'],
      photo: './assets/img/member-hasan.jpg',
      summary: 'Building software for education, enterprise and digital services from Dhaka.',
      years: '13+',
      yearsCaption: 'years in software, data and digital transformation',
      bio: 'Hasan Mahmud is a technology entrepreneur and business development leader with over 13 years of experience in the IT and software industry. As Founder and Managing Director of Smart Soft Limited, he leads strategic business development, software architecture, and public-private digital partnerships nationwide. He is active in Bangladesh’s ICT ecosystem through BASIS and currently serves on its Standing Committee on Startups.',
      email: 'hasan@smartsoft.bd',
      secondaryEmail: 'hasan.smartsoft@gmail.com',
      phone: '+8801725713675',
      whatsapp: 'https://wa.me/8801725713675',
      linkedin: 'https://www.linkedin.com/in/hasanzohan/',
      facebook: 'https://facebook.com/mahmudzohan',
      tickerTags: [
        'Technology entrepreneur',
        'Young business leader',
        'Startup ecosystem builder',
        'Innovation leader',
        'Education technology',
        'Payment gateways',
        'Digital transformation'
      ],
      stats: [
        { value: '13+', label: 'Years of professional experience' },
        { value: '6+', label: 'Years leading Smart Soft' },
        { value: '4', label: 'Companies led as MD or Director' }
      ],
      experience: [
        {
          period: 'Jan 2026 – Present',
          org: 'BASIS',
          roles: [{ title: 'Member, Standing Committee on Startups' }],
          points: [
            'Takes part in startup-focused activities and ecosystem discussions within the Bangladesh Association of Software and Information Services.',
            'Brings practical industry perspective on startup growth, technology adoption and software-sector development.'
          ]
        },
        {
          period: 'Present',
          org: 'Quantum Ventures Limited',
          roles: [{ title: 'Managing Director' }]
        },
        {
          period: 'Jun 2020 – Present',
          org: 'Smart Soft Limited',
          roles: [
            { title: 'Managing Director', sub: 'Feb 2024 – Present' },
            { title: 'Founder & CEO', sub: 'Jun 2020 – Dec 2023' }
          ],
          points: [
            'Leads company strategy, operations, client relationships and delivery across software and digital solutions.',
            'Drives business development, solution design, partnerships and enterprise and government engagement.',
            'Oversees education technology, business automation, digital attendance, payment gateway integration and custom software.',
            'Coordinates teams across product, engineering, implementation and customer support.'
          ]
        },
        {
          period: '2013 – 2015',
          org: 'Save the Children in Bangladesh',
          roles: [{ title: 'IT Support, Radio Kolorob' }]
        }
      ],
      expertise: [
        'Technology & software leadership',
        'Digital transformation',
        'Business development & strategic partnerships',
        'Payment gateway integration',
        'Enterprise & government solutions',
        'Startup & SME ecosystem',
        'Web & mobile development',
        'Product & solution strategy',
        'Data analysis & reporting',
        'Client, stakeholder & team management'
      ],
      areasOfWork: [
        'Education management and automation platforms',
        'Business automation and custom software',
        'Digital attendance and identity-enabled solutions',
        'Web, mobile and enterprise solutions',
        'Online fee collection and payment gateways',
        'Partnerships, implementation and after-sales support'
      ],
      directorships: [
        { role: 'Managing Director', org: 'Quantum Ventures Limited', period: 'Present' },
        { role: 'Managing Director', org: 'Smart Soft Limited', period: '2024 – Present' },
        { role: 'Director', org: 'INTERX LTD.', period: 'Mar 2024 – Present' },
        { role: 'Director', org: 'INTERX DEVELOPERS', period: 'Nov 2024 – Present' }
      ],
      volunteering: [
        { role: 'Youth Volunteer', org: 'Save the Children in Bangladesh', period: 'Mar – Dec 2018' },
        { role: 'Mentor', org: 'National Children’s Task Force (NCTF)', period: '2014 – 2020' },
        { role: 'District Volunteer', org: 'NCTF, Meherpur', period: '2015 – 2020' },
        { role: 'Speaker', org: 'Child Parliament', period: '2014 – 2015' }
      ],
      highlights: HASAN_HIGHLIGHTS,
      tour: HASAN_TOUR,
      album: HASAN_ALBUM
    },
    {
      id: 'kaosar',
      name: 'Kaosar Ahmed',
      designation: 'Director & CBO',
      companies: ['Smart Soft Limited'],
      photo: './assets/img/member-kaosar.jpg',
      bio: 'Kaosar Ahmed serves as Director & Chief Business Officer (CBO) at Smart Soft Limited. An AI Engineer, Cybersecurity Expert, Startup Mentor, and Tech Business Consultant with 15+ years of executive experience, he has delivered 50+ enterprise, defense, telecom, and AI/IoT projects valued at over 80+ Crore BDT.',
      email: 'kaosar.ahmed.scm@gmail.com',
      phone: '+8801738703571',
      whatsapp: 'https://wa.me/8801738703571',
      expertise: ['AI Engineering', 'Cybersecurity & Purple Team', 'Tech Business Strategy', 'Startup & VC Advisory', 'IoT, Robotics & VR', 'Enterprise Transformation'],
      directorships: [
        { role: 'Director & CBO', org: 'Smart Soft Limited', period: 'Present' },
        { role: 'Chief Executive Officer (CEO)', org: 'WHITELION Technologies Limited', period: 'Jan 2021 – Dec 2024' },
        { role: 'Chief Executive Officer (CEO)', org: 'March Robotics & IT Solution Limited', period: 'Jan 2012 – Dec 2020' },
        { role: 'AI & Cybersecurity Consultant', org: 'IEB, RPGCL, BACCO, Rokomari & Army R&D', period: '2012 – Present' }
      ],
      highlights: [
        { src: './assets/img/kaosar/highlight-1.jpg', alt: 'Kaosar Ahmed enterprise and defense R&D project showcase', title: 'Enterprise & Defense R&D', meta: '50+ Projects · 80+ Crore BDT Valuation' },
        { src: './assets/img/kaosar/highlight-2.jpg', alt: 'Kaosar Ahmed cybersecurity and Purple Team operations', title: 'Cybersecurity & Purple Team', meta: 'First Purple Team in Bangladesh (2010)' },
        { src: './assets/img/kaosar/highlight-3.jpg', alt: 'Kaosar Ahmed AI, IoT and robotics training session', title: 'AI, IoT & Robotics Training', meta: 'IEB, RPGCL, BACCO & Rokomari' },
        { src: './assets/img/kaosar/highlight-4.jpg', alt: 'Kaosar Ahmed smart system and military simulator deployment', title: 'Simulators & Smart Systems', meta: 'Bangladesh Army & Navy R&D' },
        { src: './assets/img/kaosar/highlight-5.jpg', alt: 'Kaosar Ahmed startup mentorship and VC advisory', title: 'Startup & VC Advisory', meta: '2,000+ Projects across 60 Countries' },
        { src: './assets/img/kaosar/highlight-6.jpg', alt: 'Kaosar Ahmed executive leadership and technology consulting', title: 'Executive Tech Consulting', meta: 'WHITELION & March Robotics CEO' }
      ]
    },
    {
      id: 'asib',
      name: 'Asib Mollick Nayan',
      designation: 'Chief Executive Officer (CEO)',
      companies: ['Smart Soft Limited'],
      photo: './assets/img/member-asib.jpg',
      bio: 'Asib Mollick Nayan serves as the Chief Executive Officer (CEO) and Director of Smart Soft Limited, driving executive leadership, strategic client operations, and institutional partnerships across Bangladesh.',
      email: 'asibmollick4@gmail.com',
      phone: '+8801822064579',
      whatsapp: 'https://wa.me/8801822064579',
      expertise: ['Executive Leadership', 'Client Strategy', 'Institutional Growth']
    },
    {
      id: 'soykot',
      name: 'Md. Shariful Islam (Soykot)',
      designation: 'Chief Technology Officer (CTO)',
      companies: ['Smart Soft Limited'],
      photo: './assets/img/member-soykot.jpg',
      bio: 'Md. Shariful Islam (Soykot) leads engineering architecture, full-stack software development, cloud security, and system scalability as Chief Technology Officer (CTO) and Director of Smart Soft Limited.',
      email: 'sharifulislam.root@gmail.com',
      phone: '+8801911208985',
      whatsapp: 'https://wa.me/8801911208985',
      expertise: ['System Architecture', 'Full-Stack Engineering', 'Cloud Infrastructure']
    },
    {
      id: 'muzahid',
      name: 'S. M. Muzahid Al Munna',
      designation: 'Director',
      companies: ['Smart Soft Limited'],
      photo: './assets/img/member-muzahid.jpg',
      bio: 'S. M. Muzahid Al Munna is a Director at Smart Soft Limited, overseeing operational management, client relationships, and business execution across regional and institutional software deployments.',
      email: 'muzahid@smartsoft.bd',
      phone: '+8801812405040',
      linkedin: '/' // placeholder on devsite -> auto-hidden
    },
    {
      id: 'asadullah',
      name: 'Muhammad Asadullah',
      designation: 'Director',
      companies: ['Smart Soft Limited'],
      photo: './assets/img/member-asadullah.jpg',
      bio: 'Muhammad Asadullah serves as a Director of Smart Soft Limited, contributing to corporate governance, regional expansion across Chuadanga & southwestern Bangladesh, and organizational operations.',
      email: 'asad.iuk86@gmail.com',
      phone: '+8801711440501',
      whatsapp: 'https://wa.me/8801711440501',
      expertise: ['Corporate Governance', 'Regional Expansion', 'Operations']
    }
  ];

  const hasText = (v) => typeof v === 'string' && v.trim().length > 0;
  const isValidUrl = (v) => typeof v === 'string' && /^https?:\/\//i.test(v.trim());
  const hasArray = (a) => Array.isArray(a) && a.length > 0;

  const MEMBER_ICONS = {
    whatsapp: `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m5.79 14.13c-.24.68-1.41 1.3-1.95 1.38-.52.08-1.18.11-1.91-.12-.44-.14-1.01-.33-1.74-.64-3.07-1.32-5.07-4.42-5.22-4.63-.15-.2-1.25-1.66-1.25-3.17s.79-2.25 1.07-2.55c.28-.3.62-.38.82-.38.21 0 .41.01.59.01.19.01.44-.07.69.53.25.61.87 2.12.95 2.27.08.15.13.33.03.53-.1.2-.15.33-.31.51-.15.18-.32.4-.46.53-.15.15-.31.31-.13.62.18.3.79 1.3 1.7 2.11 1.17 1.04 2.16 1.36 2.47 1.51.3.15.48.13.66-.08.18-.2.76-.88.96-1.19.2-.3.4-.25.68-.15.28.1 1.76.83 2.06.98.3.15.5.23.58.35.08.12.08.73-.16 1.41z"/></svg>`,
    linkedin: `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>`,
    facebook: `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14 13.5h2.5l1-4H14v-2c0-1.03 0-2 2-2h1.5V2.14c-.326-.043-1.557-.14-2.857-.14C11.928 2 10 3.657 10 6.7v2.8H7v4h3V22h4v-8.5z"/></svg>`,
    email: `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`,
    phone: `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`
  };

  function getSocialLinks(m) {
    return [
      isValidUrl(m.whatsapp) ? { key: 'whatsapp', label: 'WhatsApp', href: m.whatsapp } : null,
      isValidUrl(m.linkedin) ? { key: 'linkedin', label: 'LinkedIn', href: m.linkedin } : null,
      isValidUrl(m.facebook) ? { key: 'facebook', label: 'Facebook', href: m.facebook } : null
    ].filter(Boolean);
  }

  function renderMemberSocialIcons(m) {
    const items = getSocialLinks(m);
    if (!items.length) return '';
    return `
      <div class="flex items-center gap-2">
        ${items.map((s) => `
          <a href="${s.href}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" title="${s.label}" aria-label="${m.name} on ${s.label}" class="member-social-btn member-social-btn--${s.key}">
            ${MEMBER_ICONS[s.key]}
          </a>
        `).join('')}
      </div>
    `;
  }

  function renderMemberContactBox(m) {
    const rows = [];
    if (hasText(m.email)) {
      rows.push(`
        <a href="mailto:${m.email}" onclick="event.stopPropagation()" class="member-contact-row">
          <span class="member-contact-icon">${MEMBER_ICONS.email}</span>
          <span class="truncate">${m.email}</span>
        </a>
      `);
    }
    if (hasText(m.phone)) {
      rows.push(`
        <a href="tel:${m.phone.replace(/[\s-]/g, '')}" onclick="event.stopPropagation()" class="member-contact-row">
          <span class="member-contact-icon">${MEMBER_ICONS.phone}</span>
          <span class="truncate">${m.phone}</span>
        </a>
      `);
    }
    return rows.length ? `<div class="mt-4 member-contact-box">${rows.join('')}</div>` : '';
  }

  function renderMembers() {
    const grid = $('#teamGrid');
    if (!grid) return;

    grid.innerHTML = TEAM_MEMBERS.map((m) => {
      const yearsPill = hasText(m.years)
        ? `<span class="inline-flex items-center gap-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/25 px-3 py-1 text-xs font-bold text-white">${m.years} Yrs Exp.</span>`
        : '';

      const companiesLine = hasArray(m.companies)
        ? `<p class="mt-1 flex items-center gap-1.5 text-xs font-medium text-[var(--muted)]">
             <span class="h-1.5 w-1.5 rounded-full bg-[var(--ac)] shrink-0"></span>
             <span class="truncate">${m.companies.join(' · ')}</span>
           </p>`
        : '';

      const summaryOrBio = hasText(m.summary) ? m.summary : (hasText(m.bio) ? m.bio : '');
      const bioBlock = hasText(summaryOrBio)
        ? `<p class="mt-2 text-xs leading-relaxed text-[var(--muted)] line-clamp-2">${summaryOrBio}</p>`
        : '';

      const tagsSource = hasArray(m.expertise) ? m.expertise.slice(0, 2) : [];
      const tagsBlock = tagsSource.length
        ? `<div class="mt-3 flex flex-wrap gap-1.5">
             ${tagsSource.map((t) => `<span class="chip inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium text-[var(--txt)]"><span class="member-diamond inline-flex items-center"></span>${t}</span>`).join('')}
           </div>`
        : '';

      const photoStrip = '';

      const socialIcons = renderMemberSocialIcons(m);
      const contactBox = '';

      return `
        <article class="member-card min-w-0 group flex h-full flex-col cursor-pointer transition-all duration-300 hover:-translate-y-1 hover:border-purple-400/50 hover:shadow-[0_18px_36px_-14px_rgba(124,58,237,0.28)]" data-member-id="${m.id}" tabindex="0" role="button" aria-label="${m.name}, ${m.designation}: view details">
          <!-- Executive Navy/Blue Header Banner -->
          <div class="member-card-banner px-4 pt-3.5 pb-9 flex items-center justify-between gap-2">
            <span class="relative z-10 inline-flex items-center rounded-full bg-white/15 backdrop-blur-sm border border-white/25 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white truncate">
              ${m.designation}
            </span>
            <div class="relative z-10 shrink-0">${yearsPill}</div>
          </div>

          <!-- Overlapping Portrait + Organized Brand Social Icons -->
          <div class="px-4 -mt-9 flex items-end justify-between gap-3 relative z-10">
            ${hasText(m.photo) ? `
              <div class="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-4 border-[var(--card)] bg-[var(--glass)] shadow-md">
                <img src="${m.photo}" alt="${m.name}" loading="lazy" class="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105">
              </div>
            ` : '<div></div>'}
            ${socialIcons ? `<div class="pb-1">${socialIcons}</div>` : ''}
          </div>

          <div class="flex flex-1 flex-col px-6 pt-4 pb-6">
            <div>
              <h3 class="text-xl font-extrabold tracking-tight text-[var(--txt)] group-hover:text-[var(--ac)] transition-colors">${m.name}</h3>
              ${companiesLine}
            </div>

            ${bioBlock}
            ${tagsBlock}
            ${photoStrip}
            ${contactBox}

            <div class="mt-auto pt-5">
              <div class="flex items-center justify-between border-t border-[var(--line)] pt-4 text-xs font-bold text-[var(--ac)]">
                <span>View full executive profile</span>
                <svg class="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14m-6-6 6 6-6 6"/></svg>
              </div>
            </div>
          </div>
        </article>
      `;
    }).join('');

    $$('[data-member-id]', grid).forEach((card) => {
      const openFn = () => openMemberModal(card.dataset.memberId);
      card.addEventListener('click', openFn);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openFn();
        }
      });
    });

    renderPageHighlights();
  }

  // -------------------------------------------------------
  // 7. ON-PAGE LEADERSHIP HIGHLIGHTS & TOUR GALLERY (Hasan Mahmud's 28 Photos)
  // -------------------------------------------------------
  let activeGalleryFilter = 'all';

  function renderPageHighlights() {
    const bento = $('#highlightsBento');
    const tourContainer = $('#tourSpotlight');
    const albumGrid = $('#tourAlbumGrid');
    if (!bento || !tourContainer || !albumGrid) return;

    bento.innerHTML = HASAN_HIGHLIGHTS.map((h, i) => `
      <button type="button" data-lb-open data-lb-group="highlights" data-lb-idx="${i}" class="glass group relative overflow-hidden rounded-2xl text-left ${i === 0 ? 'sm:col-span-2 lg:col-span-2 lg:row-span-2 min-h-[260px]' : 'aspect-[4/3]'}">
        <img src="${h.src}" alt="${h.alt}" loading="lazy" class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105">
        <div class="absolute inset-0 bg-gradient-to-t from-[#081636]/90 via-[#081636]/30 to-transparent"></div>
        <div class="absolute inset-x-0 bottom-0 p-4 sm:p-5 text-white">
          <div class="${i === 0 ? 'text-base sm:text-lg' : 'text-sm'} font-bold leading-snug">${h.title}</div>
          <div class="mt-0.5 text-xs text-white/80">${h.meta}</div>
        </div>
      </button>
    `).join('');

    tourContainer.innerHTML = `
      <div class="grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
        <button type="button" data-lb-open data-lb-group="tour" data-lb-idx="0" class="group relative overflow-hidden rounded-2xl border border-[var(--line)] aspect-[16/10] w-full text-left shadow-sm">
          <img src="${HASAN_TOUR.src}" alt="${HASAN_TOUR.alt}" loading="lazy" class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105">
          <span class="absolute bottom-3 right-3 rounded-full bg-[#081636]/80 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">Click to zoom</span>
        </button>
        <div>
          <span class="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ac)]">${HASAN_TOUR.badge}</span>
          <h3 class="mt-2 text-2xl sm:text-3xl font-bold text-[var(--txt)]">${HASAN_TOUR.title}</h3>
          <p class="mt-3 text-sm leading-relaxed text-[var(--muted)]">${HASAN_TOUR.lead}</p>
          <ul class="mt-5 divide-y divide-[var(--line)] border-t border-[var(--line)]">
            ${HASAN_TOUR.facts.map((f) => `
              <li class="flex items-center justify-between gap-4 py-3 text-sm">
                <span class="text-[var(--muted)]">${f.label}</span>
                <span class="font-bold text-[var(--txt)] text-right">${f.value}</span>
              </li>
            `).join('')}
          </ul>
        </div>
      </div>
    `;

    renderAlbumGrid(albumGrid, 'page');
    bindLightboxTriggers(document);
  }

  let showAllPagePhotos = false;
  function renderAlbumGrid(container, scopePrefix) {
    if (!container) return;
    const filtered = activeGalleryFilter === 'all'
      ? HASAN_ALBUM
      : HASAN_ALBUM.filter((item) => item.cat === activeGalleryFilter);

    const visible = (scopePrefix === 'page' && !showAllPagePhotos && filtered.length > 6)
      ? filtered.slice(0, 6)
      : filtered;

    container.innerHTML = visible.map((item, idx) => `
      <button type="button" data-lb-open data-lb-group="album-${scopePrefix}" data-lb-idx="${idx}" class="glass group relative overflow-hidden rounded-xl text-left aspect-[4/3]">
        <img src="${item.src}" alt="${item.alt}" loading="lazy" decoding="async" class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105">
        <div class="absolute inset-0 bg-gradient-to-t from-[#081636]/85 via-transparent to-transparent opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"></div>
        <div class="absolute inset-x-0 bottom-0 p-3 text-white sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
          <div class="text-xs font-semibold leading-snug">${item.title}</div>
        </div>
      </button>
    `).join('');

    if (scopePrefix === 'page') {
      let toggleWrap = document.getElementById('albumToggleWrap');
      if (!toggleWrap) {
        toggleWrap = document.createElement('div');
        toggleWrap.id = 'albumToggleWrap';
        toggleWrap.className = 'mt-6 text-center';
        container.after(toggleWrap);
      }
      if (filtered.length > 6) {
        toggleWrap.innerHTML = `<button type="button" id="albumToggleBtn" class="chip rounded-full px-5 py-2 text-xs font-bold text-[var(--txt)] hover:border-[var(--ac)] hover:text-[var(--ac)] transition">${showAllPagePhotos ? 'Show fewer photos ↑' : `View all ${filtered.length} photos ↓`}</button>`;
        document.getElementById('albumToggleBtn').onclick = () => {
          showAllPagePhotos = !showAllPagePhotos;
          renderAlbumGrid(container, scopePrefix);
          bindLightboxTriggers(container);
        };
      } else {
        toggleWrap.innerHTML = '';
      }
    }
  }

  $$('[data-album-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeGalleryFilter = btn.dataset.albumFilter;
      $$('[data-album-filter]').forEach((b) => {
        const active = b.dataset.albumFilter === activeGalleryFilter;
        b.setAttribute('aria-pressed', String(active));
        b.className = active
          ? 'rounded-full bg-[var(--ac2)] px-4 py-1.5 text-xs font-semibold text-white transition'
          : 'rounded-full border border-[var(--line)] bg-[var(--card)] px-4 py-1.5 text-xs font-medium text-[var(--muted)] hover:border-[var(--ac)] hover:text-[var(--txt)] transition';
      });
      const albumGrid = $('#tourAlbumGrid');
      renderAlbumGrid(albumGrid, 'page');
      bindLightboxTriggers(albumGrid);
    });
  });

  // -------------------------------------------------------
  // 8. LIGHTBOX VIEWER
  // -------------------------------------------------------
  const lb = $('#lightbox');
  const lbImg = $('#lbImg');
  const lbTitle = $('#lbTitle');
  const lbMeta = $('#lbMeta');
  const lbClose = $('#lbClose');
  const lbPrev = $('#lbPrev');
  const lbNext = $('#lbNext');

  let lbList = [];
  let lbIndex = 0;

  function showLightboxItem() {
    const item = lbList[lbIndex];
    if (!item || !lbImg) return;
    lbImg.src = item.src;
    lbImg.alt = item.alt || item.title || '';
    if (lbTitle) lbTitle.textContent = item.title || item.alt || '';
    if (lbMeta) {
      const m = item.meta ? `${item.meta} · ` : '';
      lbMeta.textContent = `${m}${lbIndex + 1} / ${lbList.length}`;
    }
  }

  function openLightbox(group, index) {
    if (group === 'highlights') {
      lbList = HASAN_HIGHLIGHTS;
    } else if (group === 'tour') {
      lbList = [{ src: HASAN_TOUR.src, alt: HASAN_TOUR.alt, title: HASAN_TOUR.title, meta: HASAN_TOUR.badge }];
    } else if (group.startsWith('album-')) {
      lbList = activeGalleryFilter === 'all'
        ? HASAN_ALBUM
        : HASAN_ALBUM.filter((x) => x.cat === activeGalleryFilter);
    } else {
      lbList = [];
    }
    if (!lbList.length || !lb) return;
    lbIndex = Math.max(0, Math.min(index, lbList.length - 1));
    showLightboxItem();
    lb.showModal();
  }

  function closeLightbox() {
    if (!lb) return;
    if (lb.open) lb.close();
  }

  function stepLightbox(delta) {
    if (!lbList.length) return;
    lbIndex = (lbIndex + delta + lbList.length) % lbList.length;
    showLightboxItem();
  }

  function bindLightboxTriggers(root) {
    $$('[data-lb-open]', root).forEach((btn) => {
      if (btn.dataset.lbBound) return;
      btn.dataset.lbBound = '1';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openLightbox(btn.dataset.lbGroup, Number(btn.dataset.lbIdx || 0));
      });
    });
  }

  if (lbClose) lbClose.addEventListener('click', closeLightbox);
  if (lbPrev) lbPrev.addEventListener('click', () => stepLightbox(-1));
  if (lbNext) lbNext.addEventListener('click', () => stepLightbox(1));
  if (lb) {
    lb.addEventListener('click', (e) => {
      if (e.target === lb) closeLightbox();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (!lb || !lb.open) return;
    if (e.key === 'ArrowLeft') stepLightbox(-1);
    else if (e.key === 'ArrowRight') stepLightbox(1);
  });

  // -------------------------------------------------------
  // 9. MEMBER EXECUTIVE PROFILE DIALOG MODAL (Official Design + Conditional Hiding)
  // -------------------------------------------------------
  const memberDialog = $('#memberDialog');
  const memberDialogBody = $('#memberDialogBody');

  function openMemberModal(memberId) {
    const m = TEAM_MEMBERS.find((x) => x.id === memberId);
    if (!m || !memberDialog || !memberDialogBody) return;

    const tickerSection = hasArray(m.tickerTags)
      ? `<div class="border-b border-[var(--line)] bg-[var(--glass)] px-4 py-3 sm:px-6 flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-1.5 text-xs font-semibold text-[var(--ac)]">
           ${m.tickerTags.map((t) => `<span class="inline-flex items-center gap-2"><span class="member-diamond inline-flex items-center"></span>${t}</span>`).join('')}
         </div>`
      : '';

    const heroActions = [
      isValidUrl(m.whatsapp) ? `<a href="${m.whatsapp}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0b1f4b] shadow-sm hover:bg-white/90 transition"><span class="text-[#16a34a]">${MEMBER_ICONS.whatsapp}</span>WhatsApp</a>` : '',
      isValidUrl(m.linkedin) ? `<a href="${m.linkedin}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition">${MEMBER_ICONS.linkedin}LinkedIn</a>` : '',
      isValidUrl(m.facebook) ? `<a href="${m.facebook}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition">${MEMBER_ICONS.facebook}Facebook</a>` : '',
      hasText(m.email) ? `<a href="mailto:${m.email}" class="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition">${MEMBER_ICONS.email}${m.email}</a>` : '',
      hasText(m.phone) ? `<a href="tel:${m.phone.replace(/[\s-]/g, '')}" class="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition">${MEMBER_ICONS.phone}${m.phone}</a>` : ''
    ].filter(Boolean).join('');

    const aboutSection = (hasText(m.bio) || hasArray(m.stats))
      ? `<section class="p-4 sm:p-8 bg-[var(--card)] border-b border-[var(--line)]">
           ${hasText(m.bio) ? `<p class="text-sm sm:text-lg font-medium leading-relaxed text-[var(--txt)] max-w-3xl">${m.bio}</p>` : ''}
           ${hasArray(m.stats) ? `
             <ul class="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 border-t border-[var(--line)] pt-6">
               ${m.stats.map((s) => `
                 <li class="rounded-xl border border-[var(--line)] bg-[var(--glass)] p-4">
                   <b class="block text-2xl sm:text-3xl font-extrabold text-[var(--ac)]">${s.value}</b>
                   <span class="mt-1 block text-xs font-medium text-[var(--muted)]">${s.label}</span>
                 </li>
               `).join('')}
             </ul>
           ` : ''}
         </section>`
      : '';

    const experienceSection = hasArray(m.experience)
      ? `<section class="p-4 sm:p-8 bg-[var(--bg)] border-b border-[var(--line)]">
           <span class="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ac)]">Career &amp; Leadership</span>
           <h3 class="mt-1 text-2xl font-bold text-[var(--txt)]">Experience</h3>
           <ol class="mt-5 divide-y divide-[var(--line)] border-t border-[var(--line)]">
             ${m.experience.map((xp) => `
               <li class="py-5 grid gap-4 md:grid-cols-[150px_1fr_1.1fr]">
                 ${hasText(xp.period) ? `<div class="text-xs font-bold text-[var(--ac)] pt-1">${xp.period}</div>` : '<div></div>'}
                 <div>
                   <h4 class="text-lg font-bold text-[var(--txt)]">${xp.org}</h4>
                   ${hasArray(xp.roles) ? `
                     <div class="mt-1.5 space-y-1">
                       ${xp.roles.map((r) => `<p class="text-sm font-semibold text-[var(--txt)]">${r.title}${hasText(r.sub) ? ` <span class="block text-xs font-normal text-[var(--muted)]">${r.sub}</span>` : ''}</p>`).join('')}
                     </div>
                   ` : ''}
                 </div>
                 ${hasArray(xp.points) ? `
                   <ul class="space-y-2 text-sm text-[var(--muted)]">
                     ${xp.points.map((pt) => `<li class="flex items-start gap-2.5"><span class="member-diamond mt-2"></span><span>${pt}</span></li>`).join('')}
                   </ul>
                 ` : '<div></div>'}
               </li>
             `).join('')}
           </ol>
         </section>`
      : '';

    const highlightsModalSection = hasArray(m.highlights)
      ? `<section class="p-4 sm:p-8 bg-[var(--card)] border-b border-[var(--line)]">
           <span class="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ac)]">Events &amp; Milestones</span>
           <h3 class="mt-1 text-2xl font-bold text-[var(--txt)]">Highlights</h3>
           <div class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
             ${m.highlights.map((h, i) => `
               <button type="button" data-lb-open data-lb-group="highlights" data-lb-idx="${i}" class="glass group relative overflow-hidden rounded-xl text-left aspect-[4/3]">
                 <img src="${h.src}" alt="${h.alt}" loading="lazy" class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105">
                 <div class="absolute inset-0 bg-gradient-to-t from-[#081636]/90 via-[#081636]/25 to-transparent"></div>
                 <div class="absolute inset-x-0 bottom-0 p-3 text-white">
                   <div class="text-xs font-bold">${h.title}</div>
                   <div class="text-[11px] text-white/80">${h.meta}</div>
                 </div>
               </button>
             `).join('')}
           </div>
         </section>`
      : '';

    const tourAndAlbumModalSection = (m.tour || hasArray(m.album))
      ? `<section class="p-4 sm:p-8 bg-[var(--bg)] border-b border-[var(--line)]">
           ${m.tour ? `
             <div class="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
               <button type="button" data-lb-open data-lb-group="tour" data-lb-idx="0" class="group relative overflow-hidden rounded-xl border border-[var(--line)] aspect-[16/10] w-full text-left">
                 <img src="${m.tour.src}" alt="${m.tour.alt}" loading="lazy" class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105">
               </button>
               <div>
                 <span class="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ac)]">${m.tour.badge}</span>
                 <h3 class="mt-1 text-2xl font-bold text-[var(--txt)]">${m.tour.title}</h3>
                 <p class="mt-2 text-sm text-[var(--muted)]">${m.tour.lead}</p>
                 <ul class="mt-4 divide-y divide-[var(--line)] border-t border-[var(--line)]">
                   ${m.tour.facts.map((f) => `<li class="flex justify-between gap-4 py-2.5 text-xs"><span class="text-[var(--muted)]">${f.label}</span><span class="font-bold text-[var(--txt)]">${f.value}</span></li>`).join('')}
                 </ul>
               </div>
             </div>
           ` : ''}
           ${hasArray(m.album) ? `
             <div class="mt-8">
               <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
                 <h4 class="text-lg font-bold text-[var(--txt)]">Tour Memories (${m.album.length} Photos)</h4>
                 <span class="text-xs text-[var(--muted)]">Click any photo to view full size</span>
               </div>
               <div class="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                 ${m.album.map((item, idx) => `
                   <button type="button" data-lb-open data-lb-group="album-modal" data-lb-idx="${idx}" class="glass group relative overflow-hidden rounded-lg text-left aspect-[4/3]">
                     <img src="${item.src}" alt="${item.alt}" loading="lazy" class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105">
                     <div class="absolute inset-0 bg-gradient-to-t from-[#081636]/80 via-transparent to-transparent"></div>
                     <div class="absolute inset-x-0 bottom-0 p-2 text-[10px] font-semibold text-white truncate">${item.title}</div>
                   </button>
                 `).join('')}
               </div>
             </div>
           ` : ''}
         </section>`
      : '';

    const expertiseSection = (hasArray(m.expertise) || hasArray(m.areasOfWork))
      ? `<section class="p-4 sm:p-8 bg-[var(--card)] border-b border-[var(--line)]">
           ${hasArray(m.expertise) ? `
             <span class="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--ac)]">Capabilities</span>
             <h3 class="mt-1 text-2xl font-bold text-[var(--txt)]">Expertise</h3>
             <ul class="mt-4 flex flex-wrap gap-2">
               ${m.expertise.map((ex) => `<li class="chip rounded-full px-3.5 py-1.5 text-xs font-semibold text-[var(--txt)]">${ex}</li>`).join('')}
             </ul>
           ` : ''}
           ${hasArray(m.areasOfWork) ? `
             <h4 class="mt-7 text-lg font-bold text-[var(--txt)]">Areas of professional work</h4>
             <ul class="mt-3 grid gap-2.5 sm:grid-cols-2 border-t border-[var(--line)] pt-4 text-sm text-[var(--muted)]">
               ${m.areasOfWork.map((w) => `<li class="flex items-start gap-2.5"><span class="member-diamond mt-2"></span><span>${w}</span></li>`).join('')}
             </ul>
           ` : ''}
         </section>`
      : '';

    const rolesSection = (hasArray(m.directorships) || hasArray(m.volunteering))
      ? `<section class="p-4 sm:p-8 bg-[var(--bg)] border-b border-[var(--line)]">
           <div class="grid gap-8 md:grid-cols-2">
             ${hasArray(m.directorships) ? `
               <div>
                 <h3 class="text-xl font-bold text-[var(--txt)] mb-3">Directorships</h3>
                 <ul class="border-t border-[var(--line)] divide-y divide-[var(--line)]">
                   ${m.directorships.map((d) => `
                     <li class="py-3 flex items-start justify-between gap-4">
                       <div><b class="block text-sm font-bold text-[var(--txt)]">${d.role}</b><span class="text-xs text-[var(--muted)]">${d.org}</span></div>
                       ${hasText(d.period) ? `<time class="chip shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ac)]">${d.period}</time>` : ''}
                     </li>
                   `).join('')}
                 </ul>
               </div>
             ` : ''}
             ${hasArray(m.volunteering) ? `
               <div>
                 <h3 class="text-xl font-bold text-[var(--txt)] mb-3">Leadership &amp; volunteering</h3>
                 <ul class="border-t border-[var(--line)] divide-y divide-[var(--line)]">
                   ${m.volunteering.map((v) => `
                     <li class="py-3 flex items-start justify-between gap-4">
                       <div><b class="block text-sm font-bold text-[var(--txt)]">${v.role}</b><span class="text-xs text-[var(--muted)]">${v.org}</span></div>
                       ${hasText(v.period) ? `<time class="chip shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--ac)]">${v.period}</time>` : ''}
                     </li>
                   `).join('')}
                 </ul>
               </div>
             ` : ''}
           </div>
         </section>`
      : '';

    const contactRows = [
      hasText(m.email) ? { icon: MEMBER_ICONS.email, label: 'Official Email', val: m.email, href: `mailto:${m.email}`, cta: 'Send email', copy: m.email } : null,
      hasText(m.secondaryEmail) ? { icon: MEMBER_ICONS.email, label: 'Direct Email', val: m.secondaryEmail, href: `mailto:${m.secondaryEmail}`, cta: 'Send email', copy: m.secondaryEmail } : null,
      hasText(m.phone) ? { icon: MEMBER_ICONS.phone, label: 'Phone', val: m.phone, href: `tel:${m.phone.replace(/[\s-]/g, '')}`, cta: 'Call now', copy: m.phone } : null,
      isValidUrl(m.whatsapp) ? { icon: MEMBER_ICONS.whatsapp, label: 'WhatsApp', val: m.phone || 'Chat on WhatsApp', href: m.whatsapp, cta: 'Open chat', copy: m.phone || m.whatsapp, external: true } : null,
      isValidUrl(m.linkedin) ? { icon: MEMBER_ICONS.linkedin, label: 'LinkedIn', val: m.linkedin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), href: m.linkedin, cta: 'View profile', copy: m.linkedin, external: true } : null,
      isValidUrl(m.facebook) ? { icon: MEMBER_ICONS.facebook, label: 'Facebook', val: m.facebook.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), href: m.facebook, cta: 'Visit profile', copy: m.facebook, external: true } : null
    ].filter(Boolean);

    const contactSection = contactRows.length
      ? `<section class="p-4 sm:p-8 bg-[var(--card)]">
           <h3 class="text-xl font-bold text-[var(--txt)]">Direct contact</h3>
           <div class="mt-4 divide-y divide-[var(--line)] border-t border-[var(--line)]">
             ${contactRows.map((row) => `
               <div class="py-3 flex flex-wrap items-center justify-between gap-3">
                 <div class="flex items-center gap-3 min-w-0">
                   <span class="member-contact-icon h-9 w-9 rounded-xl">${row.icon}</span>
                   <div class="min-w-0">
                     <small class="block text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">${row.label}</small>
                     <span class="text-sm sm:text-base font-bold text-[var(--txt)] break-all">${row.val}</span>
                   </div>
                 </div>
                 <div class="flex gap-2">
                   <a href="${row.href}" ${row.external ? 'target="_blank" rel="noopener noreferrer"' : ''} class="rounded-full border border-[var(--line)] bg-[var(--glass)] px-3.5 py-1.5 text-xs font-semibold text-[var(--txt)] hover:border-[var(--ac)] hover:text-[var(--ac)] transition">${row.cta}</a>
                   <button type="button" data-copy-val="${row.copy}" class="rounded-full bg-[var(--ac2)] px-3.5 py-1.5 text-xs font-semibold text-white hover:opacity-90 transition">Copy</button>
                 </div>
               </div>
             `).join('')}
           </div>
         </section>`
      : '';

    memberDialogBody.innerHTML = `
      <div class="exec-modal-hero p-5 sm:p-8">
        <button type="button" id="closeMemberDialog" aria-label="Close profile" class="absolute right-3 top-3 sm:right-4 sm:top-4 z-10 grid h-9 w-9 place-items-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white hover:text-[#0b1f4b] transition">
          <svg class="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12"/></svg>
        </button>

        <div class="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6 pt-2">
          <div class="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 pr-8 sm:pr-0">
            ${hasText(m.photo) ? `
              <div class="h-28 w-28 sm:h-32 sm:w-32 shrink-0 overflow-hidden rounded-2xl border-2 border-white/35 bg-white/10 shadow-xl">
                <img src="${m.photo}" alt="${m.name}" class="h-full w-full object-cover object-top">
              </div>
            ` : ''}
            <div>
              <span class="inline-flex items-center rounded-full bg-white/15 border border-white/25 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                ${m.designation}
              </span>
              <h2 class="mt-2 text-2xl sm:text-4xl font-extrabold text-white">${m.name}</h2>
              ${hasArray(m.companies) ? `<p class="mt-1 text-sm font-medium text-white/85">${m.companies.join(' · ')}</p>` : ''}
              ${hasText(m.summary) ? `<p class="mt-2 max-w-lg text-sm text-white/80">${m.summary}</p>` : ''}
              ${heroActions ? `<div class="mt-4 flex flex-wrap gap-2">${heroActions}</div>` : ''}
            </div>
          </div>

          ${hasText(m.years) ? `
            <div class="md:text-right shrink-0 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-sm">
              <div class="text-3xl sm:text-4xl font-extrabold leading-none text-white">${m.years}</div>
              ${hasText(m.yearsCaption) ? `<small class="mt-1 block max-w-[18ch] text-[11px] text-white/80 md:ml-auto">${m.yearsCaption}</small>` : ''}
            </div>
          ` : ''}
        </div>
      </div>

      ${tickerSection}
      ${aboutSection}
      ${experienceSection}
      ${highlightsModalSection}
      ${tourAndAlbumModalSection}
      ${expertiseSection}
      ${rolesSection}
      ${contactSection}
    `;

    const closeBtn = $('#closeMemberDialog', memberDialogBody);
    if (closeBtn) closeBtn.addEventListener('click', () => memberDialog.close());

    $$('[data-copy-val]', memberDialogBody).forEach((btn) => {
      btn.addEventListener('click', async () => {
        const orig = btn.textContent;
        try {
          await navigator.clipboard.writeText(btn.dataset.copyVal);
          btn.textContent = 'Copied';
          setTimeout(() => { btn.textContent = orig; }, 1600);
        } catch (_) {}
      });
    });

    // Note: when opening modal album lightbox, temporarily ensure activeGalleryFilter doesn't block all 21 photos
    $$('[data-lb-group="album-modal"]', memberDialogBody).forEach((btn) => {
      btn.dataset.lbBound = '1';
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        lbList = HASAN_ALBUM;
        lbIndex = Number(btn.dataset.lbIdx || 0);
        showLightboxItem();
        lb.showModal();
      });
    });

    bindLightboxTriggers(memberDialogBody);
    memberDialog.showModal();
  }

  if (memberDialog) {
    memberDialog.addEventListener('click', (e) => {
      if (e.target === memberDialog) memberDialog.close();
    });
  }

  renderMembers();

  // -------------------------------------------------------
  // 10. FAQ & CONTACT FORM
  // -------------------------------------------------------
  $$('[data-faq-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = btn.closest('[data-faq-item]');
      const body = $('[data-faq-body]', item);
      const icon = $('[data-faq-icon]', btn);
      const isOpen = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!isOpen));
      if (body) body.classList.toggle('hidden', isOpen);
      if (icon) icon.classList.toggle('rotate-180', !isOpen);
    });
  });

  const contactForm = $('#contactForm');
  const formStatus = $('#contactFormStatus');
  if (contactForm) {
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = ($('#cf-name')?.value || '').trim();
      const email = ($('#cf-email')?.value || '').trim();
      const body = ($('#cf-body')?.value || '').trim();
      if (!name || !email || !body) {
        if (formStatus) {
          formStatus.textContent = currentLang === 'bn'
            ? 'অনুগ্রহ করে নাম, ইমেইল এবং বার্তা লিখুন।'
            : 'Please fill in your name, email and message.';
          formStatus.className = 'text-sm font-medium text-[var(--red)]';
        }
        return;
      }
      if (formStatus) {
        formStatus.textContent = currentLang === 'bn'
          ? 'ধন্যবাদ! আপনার বার্তা গ্রহণ করা হয়েছে। আমরা ১ কার্যদিবসের মধ্যে যোগাযোগ করব।'
          : 'Thanks, your message has been received. We usually reply within one business day.';
        formStatus.className = 'text-sm font-medium text-[var(--grn)]';
      }
      contactForm.reset();
    });
  }
})();

// Async image decoding booster
(() => {
  const schedule = window.requestIdleCallback || ((cb) => setTimeout(cb, 1));
  schedule(() => {
    document.querySelectorAll('img:not([decoding])').forEach((img) => {
      img.decoding = 'async';
    });
  });
})();

// Progressive Scroll-Reveal (Left/Right) + Lazy Offscreen Image Loading
(() => {
  const sections = document.querySelectorAll('main > section:not(#home)');
  if (!sections.length) return;

  // Defer off-screen image downloads until user scrolls near them
  sections.forEach((sec, idx) => {
    sec.querySelectorAll('img:not([loading])').forEach((img) => {
      img.loading = 'lazy';
      img.decoding = 'async';
    });
    if (!sec.classList.contains('reveal-left') && !sec.classList.contains('reveal-right')) {
      sec.classList.add(idx % 2 === 0 ? 'reveal-left' : 'reveal-right');
    }
  });

  if (!('IntersectionObserver' in window)) {
    sections.forEach((sec) => sec.classList.add('is-visible'));
    return;
  }

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  sections.forEach((sec) => io.observe(sec));
})();

// Programming-Hero Inspired 3D Perspective Card Carousel (idle-safe & GPU-only)
(() => {
  const stage = document.getElementById('ph3dStage');
  if (!stage) return;
  const cards = Array.from(stage.querySelectorAll('.ph3d-card'));
  const dotsWrap = document.getElementById('ph3dDots');
  const prevBtn = document.getElementById('ph3dPrev');
  const nextBtn = document.getElementById('ph3dNext');
  if (!cards.length) return;

  let active = 0;
  let timer = null;
  const n = cards.length;
  let pauseAutoplayUntil = 0;

  function render() {
    cards.forEach((c, i) => {
      const diff = (i - active + n) % n;
      c.dataset.pos = diff === 0 ? 'center' : diff === 1 ? 'right' : diff === n - 1 ? 'left' : 'hidden';
    });
    if (dotsWrap) {
      if (dotsWrap.children.length !== n) {
        dotsWrap.innerHTML = cards.map((_, i) =>
          `<button type="button" data-ph-dot="${i}" aria-label="Card ${i + 1}" class="h-2 rounded-full transition-all"></button>`
        ).join('');
      }
      Array.from(dotsWrap.children).forEach((dot, i) => {
        dot.className = `h-2 rounded-full transition-all ${i === active ? 'w-6 bg-[var(--ac)]' : 'w-2 bg-[var(--line)]'}`;
      });
    }
  }

  let hoverLock = false;
  stage.addEventListener('mousemove', (e) => {
    if (hoverLock) return;
    const rect = stage.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / rect.width;
    if (xRatio < 0.32) {
      hoverLock = true;
      active = (active - 1 + n) % n;
      render();
      setTimeout(() => { hoverLock = false; }, 320);
    } else if (xRatio > 0.68) {
      hoverLock = true;
      active = (active + 1) % n;
      render();
      setTimeout(() => { hoverLock = false; }, 320);
    }
  }, { passive: true });
  cards.forEach((c, i) => {
    c.addEventListener('click', () => { active = i; render(); });
  });
  if (dotsWrap) dotsWrap.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ph-dot]');
    if (b) { active = Number(b.dataset.phDot); render(); }
  });
  if (prevBtn) prevBtn.addEventListener('click', () => { active = (active - 1 + n) % n; render(); });
  if (nextBtn) nextBtn.addEventListener('click', () => { active = (active + 1) % n; render(); });

  const start = () => {
    if (!timer) {
      timer = setInterval(() => {
        if (performance.now() < pauseAutoplayUntil) return;
        active = (active + 1) % n;
        render();
      }, 4200);
    }
  };
  const stop = () => { clearInterval(timer); timer = null; };
  stage.addEventListener('mouseenter', stop);
  stage.addEventListener('mouseleave', start);

  // Rotate 3D cards smoothly as user scrolls over #challenges3d
  const section = document.getElementById('challenges3d');
  let scrollTicking = false;
  if (section) {
    window.addEventListener('scroll', () => {
      pauseAutoplayUntil = performance.now() + 1200;
      if (scrollTicking) return;
      scrollTicking = true;
      requestAnimationFrame(() => {
        scrollTicking = false;
        const r = section.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        if (r.bottom > 0 && r.top < vh) {
          const progress = Math.min(0.999, Math.max(0, (vh - r.top) / (vh + r.height)));
          const nextIdx = Math.floor(progress * n);
          if (nextIdx !== active) {
            active = nextIdx;
            render();
          }
        }
      });
    }, { passive: true });
  }

  // Also allow gentle mouse-wheel spin directly over the 3D stage
  let wheelLock = false;
  stage.addEventListener('wheel', (e) => {
    if (wheelLock || Math.abs(e.deltaY) < 8) return;
    wheelLock = true;
    active = e.deltaY > 0 ? (active + 1) % n : (active - 1 + n) % n;
    render();
    setTimeout(() => { wheelLock = false; }, 260);
  }, { passive: true });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      entries[0].isIntersecting ? start() : stop();
    }, { threshold: 0.1 }).observe(stage);
  } else {
    start();
  }
  render();
})();

// Image 3 Orbit Dial + Step Cards Interaction
(() => {
  const wheel = document.getElementById('phDialWheel');
  const numEl = document.getElementById('phDialStepNum');
  const titleEl = document.getElementById('phDialStepTitle');
  const cards = Array.from(document.querySelectorAll('[data-dial-step]'));
  if (!wheel || !cards.length) return;

  const labels = [
    ['STEP 01', 'Discovery'],
    ['STEP 02', 'Architecture'],
    ['STEP 03', 'Build & QA']
  ];

  function setStep(idx) {
    const deg = idx * 45;
    wheel.style.transform = `rotate(${deg}deg)`;
    const inner = wheel.querySelector('.ph-dial-inner');
    if (inner) inner.style.transform = `rotate(${-deg}deg)`;
    if (numEl) numEl.textContent = labels[idx][0];
    if (titleEl) titleEl.textContent = labels[idx][1];
    cards.forEach((c, i) => c.classList.toggle('is-active', i === idx));
  }

  cards.forEach((c, i) => c.addEventListener('click', () => setStep(i)));

  // Sticky scrollytelling: reveal/activate Step 01 -> 02 -> 03 as user scrolls through #sdlcStickyTrack
  const track = document.getElementById('sdlcStickyTrack');
  if (track) {
    let dialTick = false;
    window.addEventListener('scroll', () => {
      if (dialTick) return;
      dialTick = true;
      requestAnimationFrame(() => {
        dialTick = false;
        const r = track.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
        const scrollable = track.offsetHeight - viewportHeight;
        const start = isDesktop ? 120 : viewportHeight * 0.8;
        const end = isDesktop ? start - scrollable : -r.height * 0.2;

        if (r.bottom > 0 && r.top < viewportHeight && end < start) {
          const progress = Math.min(0.999, Math.max(0, (start - r.top) / (start - end)));
          setStep(Math.min(cards.length - 1, Math.floor(progress * cards.length)));
        }
      });
    }, { passive: true });
  }
})();

// Go to Bottom floating button
(() => {
  const btn = document.getElementById('goToBottom');
  if (!btn) return;
  btn.addEventListener('click', () => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
  });
})();

// Alternating Left/Right Slide-In Animation for Cards & Grid Columns on Scroll
(() => {
  const items = document.querySelectorAll('main > section:not(#home):not(#clients) .grid > *');
  if (!items.length || !('IntersectionObserver' in window)) return;
  items.forEach((el, i) => {
    if (!el.classList.contains('reveal-left') && !el.classList.contains('reveal-right')) {
      el.classList.add(i % 2 === 0 ? 'reveal-left' : 'reveal-right');
    }
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  items.forEach((el) => io.observe(el));
})();
