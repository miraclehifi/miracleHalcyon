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
});
