import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LiveBadge } from "../../../src/components/article/LiveBadge";

afterEach(cleanup);

// live-photo-icon：LiveBadge 未播放 / 播放中都用实况专用图标（components.md LiveBadge）
describe("LiveBadge 图标", () => {
  it.each([false, true])("playing=%s：live-photo 图标，装饰性，描边跟随文字色", (playing) => {
    const { container } = render(<LiveBadge playing={playing} />);
    const icon = container.querySelector("svg[data-icon='live-photo']");
    const strokes = [...(icon?.querySelectorAll("[stroke]") ?? [])].map((el) => el.getAttribute("stroke"));
    expect({
      found: icon !== null,
      hidden: icon?.getAttribute("aria-hidden"),
      strokes,
      shapes: icon?.querySelectorAll("circle, path").length,
      lucide: container.querySelector("svg.lucide-circle-dot, svg.lucide-circle-dot-dashed"),
    }).toEqual({ found: true, hidden: "true", strokes: ["currentColor", "currentColor", "currentColor"], shapes: 3, lucide: null });
  });

  // icon-only-live-badge：只有图标、没有可见文字；读屏读视觉隐藏的"实况照片"，不是 role=img（不混进图片列表）
  it.each([false, true])("playing=%s：无可见文字，读屏文字为实况照片", (playing) => {
    const { container } = render(<LiveBadge playing={playing} />);
    const badge = container.querySelector<HTMLElement>("[data-live-badge]")!;
    const visibleText = [...badge.querySelectorAll("*")].filter((el) => !el.closest(".sr-only") && !el.closest("svg")).map((el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("")).join("");
    expect({ visibleText, srText: badge.querySelector(".sr-only")?.textContent, role: badge.getAttribute("role"), icon: badge.querySelector("svg[data-icon='live-photo']") !== null }).toEqual({
      visibleText: "",
      srText: "实况照片",
      role: null,
      icon: true,
    });
  });
});
