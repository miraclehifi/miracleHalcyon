// MediaTimeRail/Collapsed · /Expanded（components.md，reader-media.md"时间导航"）：左侧时间导航，每个时间段一个圆点，当前段带圈；
// 悬停或键盘聚焦时整列展开成段名（纯 CSS），每项占位高度不变，所以展开时鼠标下的项不会变。手机（< 768px）隐藏
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../../lib/dom/theme";
import type { RailItem } from "../../lib/reader/time-rail";

export interface MediaTimeRailProps {
  items: RailItem[];
  scope: React.RefObject<HTMLElement | null>; // 各段 [data-time-section] 所在的元素
}

const STUCK = 1; // 标题顶边距视口顶部不超过 1px 视为已吸顶
const sections = (scope: HTMLElement | null) => [...(scope?.querySelectorAll<HTMLElement>("[data-time-section]") ?? [])];

// 当前段：标题已吸顶的最后一段，都没有时为第一段；滚到页面底部时为最后一段（后面几段可能滚不到顶）
function currentKey(scope: HTMLElement | null): string | null {
  const list = sections(scope);
  if (list.length === 0) return null;
  const page = document.documentElement;
  const bottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= page.scrollHeight - 1;
  const passed = bottom ? list : list.filter((el) => el.getBoundingClientRect().top <= STUCK);
  return (passed.at(-1) ?? list[0]).dataset.timeSection ?? null;
}

export function MediaTimeRail({ items, scope }: MediaTimeRailProps) {
  const still = useReducedMotion();
  const [current, setCurrent] = useState<string | null>(null);
  const pinned = useRef<string | null>(null); // 点过的段：读者再次滚动前一直算当前段

  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      setCurrent(pinned.current ?? currentKey(scope.current));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    const release = () => {
      pinned.current = null;
    };
    pinned.current = null;
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    const inputs = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
    for (const type of inputs) window.addEventListener(type, release, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      for (const type of inputs) window.removeEventListener(type, release, { capture: true });
    };
  }, [scope, items]);

  const jump = (key: string, byKeyboard: boolean) => {
    const section = sections(scope.current).find((el) => el.dataset.timeSection === key);
    if (!section) return;
    pinned.current = key;
    setCurrent(key);
    section.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    if (byKeyboard) section.querySelector<HTMLElement>("h2")?.focus({ preventScroll: true });
  };

  const active = items.find((item) => current !== null && item.keys.includes(current)) ?? items[0];
  return (
    <nav aria-label="按时间跳转" data-time-rail className="group/rail fixed top-1/2 left-3 z-20 -translate-y-1/2 max-md:hidden">
      <ul className="flex flex-col items-start">
        {items.map((item, i) => (
          <li key={item.key} className="flex h-7">
            <button
              type="button"
              aria-label={item.label}
              aria-current={item === active ? "true" : undefined}
              onClick={(event) => jump(item.key, event.detail === 0)}
              className="group/item flex h-7 min-w-7 cursor-pointer items-center px-2 focus-visible:outline-none group-has-[:focus-visible]/rail:px-1 group-hover/rail:px-1"
            >
              <span
                data-rail-pill
                style={{ "--rail-hue": Math.round((255 + (i * 360) / items.length) % 360) } as React.CSSProperties}
                className="flex h-3 min-w-3 items-center rounded-full text-meta whitespace-nowrap text-accent-ink outline-offset-2 outline-ink transition-[height,padding] duration-200 group-has-[:focus-visible]/rail:h-6 group-has-[:focus-visible]/rail:px-2.5 group-has-[:focus-visible]/rail:shadow-[0_1px_4px_rgb(0_0_0/20%)] group-hover/rail:h-6 group-hover/rail:px-2.5 group-hover/rail:shadow-[0_1px_4px_rgb(0_0_0/20%)] group-focus-visible/item:outline-2 group-focus-visible/item:outline-focus group-aria-[current=true]/item:outline-2 motion-reduce:transition-none"
              >
                <span className="grid grid-cols-[0fr] transition-[grid-template-columns] duration-200 group-has-[:focus-visible]/rail:grid-cols-[1fr] group-hover/rail:grid-cols-[1fr] motion-reduce:transition-none">
                  <span className="min-w-0 overflow-hidden opacity-0 transition-opacity duration-200 group-has-[:focus-visible]/rail:opacity-100 group-hover/rail:opacity-100 motion-reduce:transition-none">{item.label}</span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
