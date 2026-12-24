// MediaBackdrop（components.md，reader-media.md"封面背景"）：翻开海报时铺在整页内容下面的模糊封面。
// 换图时新旧两张交叉淡化，旧图淡出后移除；图片加载完才淡入，失败不显示。样式与明暗压缩见 global.css"封面背景"
import { useEffect, useState } from "react";

export interface MediaBackdropProps {
  src: string | null; // 翻开条目的封面；没有翻开或没有封面时为 null
}

const FADE = 600; // 与 global.css 的过渡时长一致

export function MediaBackdrop({ src }: MediaBackdropProps) {
  const [layers, setLayers] = useState<string[]>([]);
  const [loaded, setLoaded] = useState<ReadonlySet<string>>(new Set());
  if (src && !layers.includes(src)) setLayers([...layers, src]);
  const visible = src !== null && loaded.has(src);

  // 淡出结束后只留当前这张
  useEffect(() => {
    const timer = setTimeout(() => {
      setLayers(src ? [src] : []);
      setLoaded((prev) => new Set([...prev].filter((item) => item === src)));
    }, FADE);
    return () => clearTimeout(timer);
  }, [src]);

  // 有背景时全页的浅灰文字加深一级（global.css）
  useEffect(() => {
    if (!visible) return undefined;
    const root = document.documentElement;
    root.dataset.backdrop = "";
    return () => {
      delete root.dataset.backdrop;
    };
  }, [visible]);

  return (
    <div data-media-backdrop aria-hidden="true">
      {layers.map((layer) => (
        <img
          key={layer}
          src={layer}
          alt=""
          decoding="async"
          draggable={false}
          data-shown={layer === src && loaded.has(layer) ? "" : undefined}
          onLoad={() => setLoaded((prev) => new Set(prev).add(layer))}
        />
      ))}
    </div>
  );
}
