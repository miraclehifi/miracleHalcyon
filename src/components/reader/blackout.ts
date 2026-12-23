// 停电彩蛋（reader-post-list.md"停电彩蛋"）：手电筒跟随鼠标或键盘焦点，点垂灯或按 Esc 恢复；画面与时间轴在 blackout.css
export interface Blackout {
  start(x: number, y: number): void; // 手电筒先照在最后一次点击处
  restore(): void;
}

export function bindBlackout(scene: HTMLElement, reduced: boolean, onRestore: () => void): Blackout {
  const lamp = scene.querySelector("button")!;
  let listening: AbortController | null = null; // 停电期间的监听；null 表示没停电
  let hiding = 0;

  const point = (x: number, y: number) => {
    scene.style.setProperty("--torch-x", `${Math.round(x)}px`);
    scene.style.setProperty("--torch-y", `${Math.round(y)}px`);
  };

  const restore = () => {
    if (!listening) return;
    listening.abort();
    listening = null;
    scene.dataset.state = "lit";
    hiding = window.setTimeout(() => (scene.hidden = true), reduced ? 300 : 700);
    onRestore();
  };

  return {
    start(x, y) {
      if (listening) return;
      clearTimeout(hiding);
      listening = new AbortController();
      const { signal } = listening;
      point(x, y);
      scene.dataset.state = "dark";
      scene.hidden = false;
      window.addEventListener("pointermove", ({ clientX, clientY }) => point(clientX, clientY), { signal, passive: true });
      document.addEventListener(
        "focusin",
        ({ target }) => {
          const { left, top, width, height } = (target as Element).getBoundingClientRect();
          point(left + width / 2, top + height / 2);
        },
        { signal },
      );
      document.addEventListener("keydown", ({ key }) => key === "Escape" && restore(), { signal });
      lamp.addEventListener("click", restore, { signal });
    },
    restore,
  };
}
