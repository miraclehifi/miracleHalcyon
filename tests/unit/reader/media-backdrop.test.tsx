import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MediaBackdrop } from "../../../src/components/reader/MediaBackdrop";

const images = () => [...document.querySelectorAll<HTMLImageElement>("[data-media-backdrop] img")];
const shown = () => images().filter((img) => img.dataset.shown !== undefined).map((img) => img.getAttribute("src"));
const settle = () => act(() => void vi.advanceTimersByTime(1000));

// [SC-SHELF-25] 封面背景（reader-media.md"封面背景"）
describe("MediaBackdrop", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("图片加载完才显示；换一张时旧图淡出后移除；清空后全部移除", () => {
    const view = render(<MediaBackdrop src="/covers/a.jpg" />);
    expect(shown()).toEqual([]);
    fireEvent.load(images()[0]);
    expect(shown()).toEqual(["/covers/a.jpg"]);
    expect(document.documentElement.dataset.backdrop).toBe("");

    view.rerender(<MediaBackdrop src="/covers/b.jpg" />);
    expect(images()).toHaveLength(2);
    fireEvent.load(images()[1]);
    expect(shown()).toEqual(["/covers/b.jpg"]);
    settle();
    expect(images().map((img) => img.getAttribute("src"))).toEqual(["/covers/b.jpg"]);

    view.rerender(<MediaBackdrop src={null} />);
    expect(shown()).toEqual([]);
    expect(document.documentElement.dataset.backdrop).toBeUndefined();
    settle();
    expect(images()).toHaveLength(0);
  });

  it("淡出途中又翻回同一张：继续显示，不重复添加", () => {
    const view = render(<MediaBackdrop src="/covers/a.jpg" />);
    fireEvent.load(images()[0]);
    view.rerender(<MediaBackdrop src={null} />);
    view.rerender(<MediaBackdrop src="/covers/a.jpg" />);
    settle();
    expect(shown()).toEqual(["/covers/a.jpg"]);
  });

  it("没有封面时不渲染图片；加载失败不显示、不标记背景", () => {
    const view = render(<MediaBackdrop src={null} />);
    expect(images()).toHaveLength(0);
    view.rerender(<MediaBackdrop src="/covers/missing.jpg" />);
    fireEvent.error(images()[0]);
    expect(shown()).toEqual([]);
    expect(document.documentElement.dataset.backdrop).toBeUndefined();
  });
});
