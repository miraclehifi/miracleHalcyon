import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindScrollbars, FADE_MS, VISIBLE_MS } from "../../src/lib/scrollbar";

// 滚动条显隐（design-tokens.md"滚动条"，US-01 BH-11）。jsdom 没有布局，尺寸用 defineProperty 模拟
const root = document.documentElement;
let unbind: () => void;

function size(el: HTMLElement, values: Record<string, number>) {
  for (const [key, value] of Object.entries(values)) Object.defineProperty(el, key, { value, configurable: true });
}

function mouse(type: string, target: Element, clientX = 0, clientY = 0) {
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX, clientY }));
}

function mockMouseDevice(matches: boolean) {
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches })));
}

beforeEach(() => {
  vi.useFakeTimers();
  mockMouseDevice(true);
  size(root, { clientWidth: window.innerWidth - 15, clientHeight: window.innerHeight });
  unbind = bindScrollbars();
  vi.advanceTimersByTime(VISIBLE_MS + FADE_MS); // 打开页面时的初次浮出
});

afterEach(() => {
  unbind();
  document.body.innerHTML = "";
  delete root.dataset.scrollbar;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("滚动条显隐", () => {
  it("滚动时浮出，停下后淡出；连续滚动不提前消失", () => {
    expect(root.dataset.scrollbar).toBeUndefined();
    document.dispatchEvent(new Event("scroll"));
    expect(root.dataset.scrollbar).toBe("on");

    vi.advanceTimersByTime(VISIBLE_MS - 100);
    document.dispatchEvent(new Event("scroll"));
    vi.advanceTimersByTime(VISIBLE_MS - 100);
    expect(root.dataset.scrollbar).toBe("on");

    vi.advanceTimersByTime(100);
    expect(root.dataset.scrollbar).toBe("fade");
    vi.advanceTimersByTime(FADE_MS);
    expect(root.dataset.scrollbar).toBeUndefined();
  });

  it("鼠标在滚动条上时保持变粗，移开或离开窗口后淡出", () => {
    mouse("pointermove", root, 100, 100);
    expect(root.dataset.scrollbar).toBeUndefined();

    mouse("pointermove", root, window.innerWidth - 5, 100);
    expect(root.dataset.scrollbar).toBe("hover");
    vi.advanceTimersByTime(VISIBLE_MS * 5);
    document.dispatchEvent(new Event("scroll"));
    expect(root.dataset.scrollbar).toBe("hover");

    mouse("pointermove", document.body, 100, 100);
    expect(root.dataset.scrollbar).toBe("on");
    vi.advanceTimersByTime(VISIBLE_MS);
    expect(root.dataset.scrollbar).toBe("fade");

    mouse("pointermove", root, window.innerWidth - 5, 100);
    expect(root.dataset.scrollbar).toBe("hover");
    root.dispatchEvent(new MouseEvent("pointerleave"));
    vi.advanceTimersByTime(VISIBLE_MS + FADE_MS);
    expect(root.dataset.scrollbar).toBeUndefined();
  });

  it("内部滚动区域只影响自己；普通元素右边缘不触发", () => {
    document.body.innerHTML = "<div id='box'></div><span id='text'></span>";
    const box = document.querySelector<HTMLElement>("#box")!;
    const text = document.querySelector<HTMLElement>("#text")!;
    size(box, { offsetWidth: 200, clientWidth: 185, offsetHeight: 100, clientHeight: 100 });
    size(text, { offsetWidth: 200, clientWidth: 0, offsetHeight: 20, clientHeight: 0 });

    box.dispatchEvent(new Event("scroll"));
    expect([box.dataset.scrollbar, root.dataset.scrollbar]).toEqual(["on", undefined]);
    mouse("pointermove", box, 190, 50);
    expect(box.dataset.scrollbar).toBe("hover");
    mouse("pointermove", text, 190, 10);
    expect([box.dataset.scrollbar, text.dataset.scrollbar]).toEqual(["on", undefined]);
  });

  it("触屏设备不启用", () => {
    unbind();
    mockMouseDevice(false);
    unbind = bindScrollbars();
    document.dispatchEvent(new Event("scroll"));
    expect(root.dataset.scrollbar).toBeUndefined();
  });
});
