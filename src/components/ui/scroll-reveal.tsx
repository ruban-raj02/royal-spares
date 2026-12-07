"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const TARGET_SELECTOR = [
  "main header",
  "main section",
  "main section > .shell > div:not([aria-hidden])",
  "main > .grid > div:not([class*=\"sticky\"]) > *",
  "main article",
  "main article > section",
  "main .card",
  "main .rounded-card",
  "main .rounded-panel",
  "main ul.grid > li",
  'main ul[class*="snap-x"] > li',
  'main ul[class*="md:grid"] > li',
  "footer nav",
  "footer > .shell > div:last-child",
].join(", ");

const SKIP_ANCESTOR_SELECTOR = "[data-no-reveal], .hero-rise, .hero-settle, .hero-line";

function isInsideHeroSection(el: Element): boolean {
  const sec = el.tagName === "SECTION" ? el : el.closest("section");
  return !!sec?.querySelector(".hero-rise, .hero-settle, .hero-line");
}

function isHydratedElement(el: Element): boolean {
  return Object.keys(el).some(
    (k) => k.startsWith("__reactFiber$") || k.startsWith("__reactProps$")
  );
}

function collectTargets(): { targets: HTMLElement[]; hasUnhydrated: boolean } {
  const roots = Array.from(document.querySelectorAll("main, footer"));
  const candidateSet = new Set<HTMLElement>();
  let hasUnhydrated = false;

  for (const root of roots) {
    const matches = root.querySelectorAll<HTMLElement>(TARGET_SELECTOR);
    for (const el of matches) {
      if (el.dataset.reveal === "visible" || el.dataset.reveal === "done") continue;
      if (el.matches(SKIP_ANCESTOR_SELECTOR) || el.closest(SKIP_ANCESTOR_SELECTOR)) continue;
      if (isInsideHeroSection(el)) continue;
      if (!isHydratedElement(el)) {
        hasUnhydrated = true;
        continue;
      }

      // Skip hidden responsive duplicates so off-screen breakpoints never stay stuck
      if (el.getClientRects().length === 0) continue;

      const style = window.getComputedStyle(el);
      if (style.position === "fixed" || el.querySelector('[class*="fixed"]')) continue;

      // If this container wraps multiple granular reveal units (cards/sections/grid items),
      // reveal those units individually instead of the giant parent wrapper.
      if (
        el.tagName === "SECTION" &&
        !el.parentElement?.matches("article") &&
        el.querySelector(".card, .rounded-card, .rounded-panel, article, ul.grid, ul[class*='snap-x'], ul[class*='md:grid']")
      ) {
        continue;
      }
      if (
        (el.classList.contains("rounded-card") || el.classList.contains("rounded-panel") || el.tagName === "ARTICLE") &&
        el.querySelector(":scope > section, .card")
      ) {
        continue;
      }

      // Skip inner .card inside an already-tracked li? Prefer the inner .card, skip the wrapper li.
      if (el.tagName === "LI" && el.querySelector(":scope > .card, :scope > article")) {
        continue;
      }

      candidateSet.add(el);
    }
  }

  // De-duplicate nested targets (keep the outermost target except when an explicit exception applied above)
  const list = Array.from(candidateSet);
  const targets = list.filter((el) => {
    let parent = el.parentElement;
    while (parent) {
      if (candidateSet.has(parent)) return false;
      parent = parent.parentElement;
    }
    return true;
  });
  return { targets, hasUnhydrated };
}

function triggerReveal(el: HTMLElement, delayMs: number) {
  if (el.dataset.reveal === "visible" || el.dataset.reveal === "done") return;
  el.style.setProperty("--reveal-d", `${delayMs}ms`);
  el.dataset.reveal = "visible";

  const cleanup = () => {
    if (el.dataset.reveal === "visible") {
      el.dataset.reveal = "done";
      el.style.removeProperty("--reveal-d");
    }
  };

  el.addEventListener(
    "animationend",
    (e) => {
      if (e.animationName === "site-reveal") cleanup();
    },
    { once: true }
  );
  window.setTimeout(cleanup, 1100 + delayMs);
}

export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observed = new Set<HTMLElement>();

    const io = new IntersectionObserver(
      (entries) => {
        let batchIdx = 0;
        const ready = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

        for (const entry of ready) {
          const el = entry.target as HTMLElement;
          io.unobserve(el);
          observed.delete(el);
          triggerReveal(el, Math.min(batchIdx * 50, 200));
          batchIdx += 1;
        }
      },
      {
        threshold: 0.02,
        rootMargin: "0px 200px -12px 0px",
      }
    );

    let retryTimer = 0;
    let retries = 0;

    const scan = (staggerInitialViewport: boolean) => {
      const { targets, hasUnhydrated } = collectTargets();
      const vh = window.innerHeight || 900;
      let visibleIdx = 0;

      for (const el of targets) {
        if (observed.has(el)) continue;
        const rect = el.getBoundingClientRect();
        const inView = rect.bottom > 0 && rect.top <= vh * 0.98;

        if (inView) {
          triggerReveal(el, staggerInitialViewport ? Math.min(visibleIdx * 55, 240) : 0);
          visibleIdx += 1;
        } else {
          el.dataset.reveal = "hidden";
          observed.add(el);
          io.observe(el);
        }
      }

      if (hasUnhydrated && retries < 10) {
        retries += 1;
        window.clearTimeout(retryTimer);
        retryTimer = window.setTimeout(() => scan(false), 120);
      }
    };

    scan(true);

    let rafId = 0;
    const scheduleScan = (stagger = false) => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        scan(stagger);
      });
    };

    // Watch for route/Suspense main swaps, filtered cards, tabs, async data, and pagination
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes.length === 0) continue;
        const targetEl = m.target instanceof Element ? m.target : null;
        if (targetEl?.closest("main, footer")) {
          scheduleScan(false);
          return;
        }
        for (const node of m.addedNodes) {
          if (
            node instanceof HTMLElement &&
            (node.matches("main, footer") || node.querySelector("main, footer"))
          ) {
            scheduleScan(true);
            return;
          }
        }
      }
    });

    mo.observe(document.body, { childList: true, subtree: true });
    const onResize = () => scheduleScan(false);
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(retryTimer);
      window.removeEventListener("resize", onResize);
      io.disconnect();
      mo.disconnect();
      observed.clear();
    };
  }, [pathname]);

  return null;
}
