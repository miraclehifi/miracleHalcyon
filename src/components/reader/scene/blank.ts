// 点击两侧空白处（reader-post-detail.md"两侧树枝"）：点文字、链接、按钮、顶栏、页脚不算，拖动选字松手也不算
const CONTENT = "article, header, footer, a, button, input, select, textarea, label, p, h1, h2, img, dialog, [role], [tabindex], [data-side-text]";

export function onBlankClick(handler: (x: number, y: number) => void, enabled: () => boolean): void {
  const blank = (target: EventTarget | null) => target instanceof Element && !target.closest(CONTENT);
  let pressed = { x: 0, y: 0 };
  document.addEventListener("mousedown", (event) => {
    pressed = { x: event.clientX, y: event.clientY };
    if (event.detail > 1 && enabled() && blank(event.target)) event.preventDefault(); // 连点空白处不选中旁边的文字
  });
  document.addEventListener("click", ({ target, clientX, clientY, defaultPrevented }) => {
    if (defaultPrevented || !enabled() || !blank(target) || Math.hypot(clientX - pressed.x, clientY - pressed.y) > 6) return;
    handler(clientX, clientY);
  });
}
