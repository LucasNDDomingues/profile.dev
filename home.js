const root = document.documentElement;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

root.classList.add("js");

if (document.hidden) {
  root.classList.add("is-ready", "motion-skipped");
} else {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => root.classList.add("is-ready"));
  });
}

const themeToggle = document.querySelector(".theme-toggle");
const themeColor = document.querySelector('meta[name="theme-color"]');
let redrawBackground = () => {};

themeToggle.addEventListener("click", () => {
  const isDark = root.classList.toggle("dark-theme");
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.setAttribute("aria-label", isDark ? "Ativar tema claro" : "Ativar tema escuro");
  themeColor.setAttribute("content", isDark ? "#0c0c0c" : "#f4f4f4");
  redrawBackground();
});

const backgroundCanvas = document.querySelector(".interactive-background");

if (backgroundCanvas) {
  const backgroundContext = backgroundCanvas.getContext("2d", { alpha: true });

  if (!backgroundContext) {
    console.error("Canvas 2D indisponível: o fundo interativo foi desativado.");
  } else {
    const pointer = { x: 0, y: 0, active: false };
    const ripples = [];
    let particles = [];
    let canvasWidth = 0;
    let canvasHeight = 0;
    let pixelRatio = 1;
    let canvasFrame = 0;
    let lastCanvasFrame = 0;
    let scrollOffset = window.scrollY;
    let motionReduced = reduceMotion.matches;

    function resizeBackground() {
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvasWidth = window.innerWidth;
      canvasHeight = window.innerHeight;
      backgroundCanvas.width = Math.round(canvasWidth * pixelRatio);
      backgroundCanvas.height = Math.round(canvasHeight * pixelRatio);
      backgroundContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

      const particleCount = Math.min(64, Math.max(18, Math.round((canvasWidth * canvasHeight) / 26000)));
      particles = Array.from({ length: particleCount }, () => ({
        x: Math.random() * canvasWidth,
        y: Math.random() * canvasHeight,
        vx: (Math.random() - 0.5) * 0.16,
        vy: (Math.random() - 0.5) * 0.14,
        radius: Math.random() * 1.5 + 1
      }));

      drawBackground(performance.now(), false);
      startBackground();
    }

    function drawBackground(time, animateParticles) {
      backgroundContext.clearRect(0, 0, canvasWidth, canvasHeight);
      if (!canvasWidth || !canvasHeight) return;

      const isDark = root.classList.contains("dark-theme");
      const blue = isDark ? "142, 167, 255" : "0, 22, 203";
      const orange = "255, 85, 0";
      const scrollShift = (scrollOffset * 0.014) % canvasHeight;
      const points = [];

      particles.forEach((particle) => {
        if (animateParticles) {
          particle.x += particle.vx;
          particle.y += particle.vy;

          if (pointer.active) {
            const displayedY = (particle.y - scrollShift + canvasHeight) % canvasHeight;
            const dx = particle.x - pointer.x;
            const dy = displayedY - pointer.y;
            const distance = Math.hypot(dx, dy);

            if (distance > 0 && distance < 180) {
              const force = (1 - distance / 180) * 0.012;
              particle.vx += (dx / distance) * force;
              particle.vy += (dy / distance) * force;
            }
          }

          particle.vx = Math.max(-0.3, Math.min(0.3, particle.vx * 0.996));
          particle.vy = Math.max(-0.3, Math.min(0.3, particle.vy * 0.996));
          particle.x = (particle.x + canvasWidth) % canvasWidth;
          particle.y = (particle.y + canvasHeight) % canvasHeight;
        }

        points.push({
          x: particle.x,
          y: (particle.y - scrollShift + canvasHeight) % canvasHeight,
          radius: particle.radius
        });
      });

      for (let first = 0; first < points.length; first++) {
        for (let second = first + 1; second < points.length; second++) {
          const a = points[first];
          const b = points[second];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distance = Math.hypot(dx, dy);

          if (distance >= 138) continue;

          let alpha = (1 - distance / 138) * 0.12;
          if (pointer.active) {
            const middleX = (a.x + b.x) / 2;
            const middleY = (a.y + b.y) / 2;
            const cursorDistance = Math.hypot(middleX - pointer.x, middleY - pointer.y);
            alpha += Math.max(0, 1 - cursorDistance / 210) * 0.22;
          }

          backgroundContext.beginPath();
          backgroundContext.moveTo(a.x, a.y);
          backgroundContext.lineTo(b.x, b.y);
          backgroundContext.strokeStyle = `rgba(${blue}, ${Math.min(alpha, 0.34)})`;
          backgroundContext.lineWidth = 0.8;
          backgroundContext.stroke();
        }
      }

      points.forEach((point, index) => {
        const isAccent = index % 13 === 0;
        let alpha = 0.28;

        if (pointer.active) {
          const distance = Math.hypot(point.x - pointer.x, point.y - pointer.y);
          alpha += Math.max(0, 1 - distance / 200) * 0.48;
        }

        backgroundContext.beginPath();
        backgroundContext.arc(point.x, point.y, point.radius, 0, Math.PI * 2);
        backgroundContext.fillStyle = `rgba(${isAccent ? orange : blue}, ${alpha})`;
        backgroundContext.fill();
      });

      if (pointer.active && !motionReduced) {
        const haloRadius = 42 + Math.sin(time * 0.003) * 4;
        backgroundContext.beginPath();
        backgroundContext.arc(pointer.x, pointer.y, haloRadius, 0, Math.PI * 2);
        backgroundContext.strokeStyle = `rgba(${blue}, 0.18)`;
        backgroundContext.lineWidth = 1;
        backgroundContext.stroke();
      }

      for (let index = ripples.length - 1; index >= 0; index--) {
        const ripple = ripples[index];
        const progress = (time - ripple.startedAt) / 900;

        if (progress >= 1) {
          ripples.splice(index, 1);
          continue;
        }

        backgroundContext.beginPath();
        backgroundContext.arc(ripple.x, ripple.y, 14 + progress * 150, 0, Math.PI * 2);
        backgroundContext.strokeStyle = `rgba(${orange}, ${(1 - progress) * 0.5})`;
        backgroundContext.lineWidth = 1.5;
        backgroundContext.stroke();
      }
    }

    function animateBackground(time) {
      canvasFrame = 0;
      if (document.hidden || motionReduced) return;

      if (time - lastCanvasFrame >= 32) {
        lastCanvasFrame = time;
        drawBackground(time, true);
      }

      canvasFrame = requestAnimationFrame(animateBackground);
    }

    function startBackground() {
      if (motionReduced || document.hidden || canvasFrame) return;
      canvasFrame = requestAnimationFrame(animateBackground);
    }

    redrawBackground = () => {
      drawBackground(performance.now(), false);
      startBackground();
    };

    window.addEventListener("resize", resizeBackground);
    window.addEventListener("scroll", () => {
      scrollOffset = window.scrollY;
      if (!motionReduced) startBackground();
      else drawBackground(performance.now(), false);
    }, { passive: true });

    window.addEventListener("pointermove", (event) => {
      if (motionReduced) return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
      startBackground();
    }, { passive: true });

    window.addEventListener("pointerleave", () => {
      pointer.active = false;
    });

    window.addEventListener("pointerdown", (event) => {
      if (motionReduced) return;
      ripples.push({ x: event.clientX, y: event.clientY, startedAt: performance.now() });
      if (ripples.length > 4) ripples.shift();
      startBackground();
    }, { passive: true });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        cancelAnimationFrame(canvasFrame);
        canvasFrame = 0;
      } else {
        drawBackground(performance.now(), false);
        startBackground();
      }
    });

    reduceMotion.addEventListener("change", (event) => {
      motionReduced = event.matches;
      if (motionReduced) {
        cancelAnimationFrame(canvasFrame);
        canvasFrame = 0;
        pointer.active = false;
        ripples.length = 0;
        drawBackground(performance.now(), false);
      } else {
        startBackground();
      }
    });

    resizeBackground();
  }
}

const progressBar = document.querySelector(".scroll-progress__bar");
let progressFrame = 0;

function updateScrollProgress() {
  const scrollableHeight = root.scrollHeight - window.innerHeight;
  const progress = scrollableHeight > 0 ? window.scrollY / scrollableHeight : 0;
  progressBar.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`;
  progressFrame = 0;
}

window.addEventListener("scroll", () => {
  if (!progressFrame) {
    progressFrame = requestAnimationFrame(updateScrollProgress);
  }
}, { passive: true });

window.addEventListener("resize", updateScrollProgress);
updateScrollProgress();

document.querySelectorAll("[data-print-resume]").forEach((button) => {
  button.addEventListener("click", () => window.print());
});

const revealItems = document.querySelectorAll(".reveal-on-scroll");
let revealFrame = 0;

function revealVisibleItems() {
  if (revealFrame) return;

  revealFrame = requestAnimationFrame(() => {
    const revealBoundary = window.innerHeight * 0.94;

    revealItems.forEach((item) => {
      const bounds = item.getBoundingClientRect();
      if (bounds.top < revealBoundary && bounds.bottom > 0) {
        item.classList.add("is-visible");
      }
    });

    revealFrame = 0;
  });
}

if (reduceMotion.matches) {
  revealItems.forEach((item) => item.classList.add("is-visible"));
} else if ("IntersectionObserver" in window) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });

  revealItems.forEach((item) => revealObserver.observe(item));
  window.addEventListener("scroll", revealVisibleItems, { passive: true });
  window.addEventListener("resize", revealVisibleItems);
  revealVisibleItems();
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

if (finePointer.matches && !reduceMotion.matches) {
  document.querySelectorAll("[data-tilt]").forEach((item) => {
    let tiltFrame = 0;
    let pointerX = 0;
    let pointerY = 0;

    item.addEventListener("pointermove", (event) => {
      const bounds = item.getBoundingClientRect();
      pointerX = (event.clientX - bounds.left) / bounds.width - 0.5;
      pointerY = (event.clientY - bounds.top) / bounds.height - 0.5;

      if (!tiltFrame) {
        tiltFrame = requestAnimationFrame(() => {
          item.style.setProperty("--tilt-x", `${-pointerY * 7}deg`);
          item.style.setProperty("--tilt-y", `${pointerX * 9}deg`);
          tiltFrame = 0;
        });
      }
    });

    item.addEventListener("pointerleave", () => {
      item.style.setProperty("--tilt-x", "0deg");
      item.style.setProperty("--tilt-y", "0deg");
    });
  });

  document.querySelectorAll(".link-card").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const bounds = card.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      const normalizedX = x / bounds.width - 0.5;
      const normalizedY = y / bounds.height - 0.5;

      card.style.setProperty("--pointer-x", `${x}px`);
      card.style.setProperty("--pointer-y", `${y}px`);
      card.style.setProperty("--card-tilt-x", `${-normalizedY * 3}deg`);
      card.style.setProperty("--card-tilt-y", `${normalizedX * 4}deg`);
    });

    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--card-tilt-x", "0deg");
      card.style.setProperty("--card-tilt-y", "0deg");
    });
  });

  document.querySelectorAll(".magnetic").forEach((button) => {
    button.addEventListener("pointermove", (event) => {
      const bounds = button.getBoundingClientRect();
      const x = (event.clientX - bounds.left - bounds.width / 2) * 0.08;
      const y = (event.clientY - bounds.top - bounds.height / 2) * 0.12;
      button.style.setProperty("--magnetic-x", `${x}px`);
      button.style.setProperty("--magnetic-y", `${y}px`);
    });

    button.addEventListener("pointerleave", () => {
      button.style.setProperty("--magnetic-x", "0px");
      button.style.setProperty("--magnetic-y", "0px");
    });
  });
}
