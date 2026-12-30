"use client";

import { useEffect, useRef } from "react";

/** The share of each new dollar left at consumer prices. Matches the first penny chart in story.html. */
const ANSWER = 13;

/** The guess slider, the scroll-in animations and the chart tooltips for story.html. */
export function StoryMotion() {
  const tip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = document.getElementById("new-spending-story");
    const box = tip.current;
    if (!root || !box) return;
    const listeners = new AbortController();
    const { signal } = listeners;
    const reduced = matchMedia("(prefers-reduced-motion:reduce)").matches;
    const get = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;

    const slider = get("sl");
    const input = get<HTMLInputElement>("gs");
    const output = get("go");
    const button = get("gb");
    const marker = get("gm");
    const answer = get("ans");
    let guess = 50;
    let frame = 0;
    let moved = false;

    const show = (value: number) => {
      input.value = String(value);
      slider.style.setProperty("--v", String(value));
      output.textContent = `${Math.round(value)}¢`;
    };
    const reset = (value: number) => {
      cancelAnimationFrame(frame);
      guess = value;
      slider.classList.remove("done");
      slider.style.setProperty("--g", String(value));
      answer.textContent = "";
      button.textContent = "Show the answer";
      show(value);
    };
    const say = () => {
      show(ANSWER);
      const gap = Math.abs(guess - ANSWER);
      const compare = !moved ? "" : gap < 3 ? "You were close. " : `That's ${gap}¢ ${guess > ANSWER ? "less" : "more"} than you guessed. `;
      answer.textContent = `${compare}Going by the prices families pay, about ${ANSWER}¢ was left. A county pays different prices, and we'll get to those.`;
    };

    // The Back button, or a reader quicker than this script, can leave the slider already moved.
    if (input.value !== input.defaultValue) {
      moved = true;
      reset(Number(input.value));
    }
    input.addEventListener("input", () => {
      moved = true;
      reset(Number(input.value));
    }, { signal });
    button.addEventListener("click", () => {
      if (slider.classList.contains("done")) return reset(guess);
      slider.classList.add("done");
      marker.style.display = moved ? "" : "none";
      marker.className = guess > 50 ? "r" : "";
      marker.firstElementChild!.textContent = `Your guess: ${guess}¢`;
      button.textContent = moved ? "Guess again" : "Start over";
      if (reduced) return say();
      const start = performance.now();
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / 1400);
        if (progress === 1) return say();
        show(guess + (ANSWER - guess) * (1 - (1 - progress) ** 3));
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, { signal });

    const number = (scope: Element, selector: string) =>
      scope.querySelectorAll<HTMLElement | SVGElement>(selector).forEach((el, i) => el.style.setProperty("--i", String(i)));
    number(get("nb"), "g g");
    root.querySelectorAll(".pen,.crowd,.hr,.up svg").forEach((el) => number(el, "i,circle,path"));

    let observer: IntersectionObserver | undefined;
    // Low on the screen rather than mostly on it: a tall chart on a short or zoomed screen never fits.
    if (!reduced) {
      observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove("wait");
        observer?.unobserve(entry.target);
      }), { rootMargin: "0px 0px -35% 0px" });
      root.querySelectorAll(".an,#nb").forEach((el) => {
        el.classList.add("wait");
        observer?.observe(el);
      });
    }

    // On paper, show every chart and open every source list and table, then put the sections back.
    let opened: HTMLDetailsElement[] = [];
    addEventListener("beforeprint", () => {
      root.querySelectorAll(".wait").forEach((el) => el.classList.remove("wait"));
      opened = [...root.querySelectorAll<HTMLDetailsElement>("details:not([open])")];
      opened.forEach((el) => { el.open = true; });
    }, { signal });
    addEventListener("afterprint", () => opened.forEach((el) => { el.open = false; }), { signal });

    const hide = () => { box.style.opacity = "0"; };
    addEventListener("keydown", (event) => { if (event.key === "Escape") hide(); }, { signal });
    const place = (el: HTMLElement, x: number, y: number) => {
      box.textContent = el.dataset.tip ?? "";
      box.style.opacity = "1";
      box.style.left = `${Math.max(8, Math.min(x + 12, innerWidth - box.offsetWidth - 8))}px`;
      box.style.top = `${Math.max(8, y - box.offsetHeight - 12)}px`;
    };
    const placeAt = (el: HTMLElement) => {
      const rect = el.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > innerHeight) return hide();
      place(el, rect.left, rect.top);
    };
    // Tabbing to a point scrolls the page to it, so its label follows. Any other label goes away.
    addEventListener("scroll", () => {
      const focused = root.querySelector<HTMLElement>("[data-tip]:focus-visible");
      if (focused) placeAt(focused);
      else hide();
    }, { signal, passive: true });
    root.querySelectorAll<HTMLElement>("[data-tip]").forEach((el) => {
      el.addEventListener("pointermove", (event) => place(el, event.clientX, event.clientY), { signal });
      el.addEventListener("focus", () => {
        const rect = el.getBoundingClientRect();
        place(el, rect.left, rect.top);
      }, { signal });
      el.addEventListener("pointerleave", hide, { signal });
      el.addEventListener("blur", hide, { signal });
    });

    return () => {
      listeners.abort();
      cancelAnimationFrame(frame);
      observer?.disconnect();
      root.querySelectorAll(".wait").forEach((el) => el.classList.remove("wait"));
    };
  }, []);

  return <div id="tip" ref={tip} role="status" />;
}
