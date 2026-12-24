// MediaTimeHeading（components.md、"海报墙参数"）：分段标题，position: sticky; top: 0；label 为 <h2>，meta 为同行 <span>；
// 下缘 56px（铺着封面背景时 32px）挂 vendor GradualBlur：海报滚到标题下方时逐渐模糊并淡入页面底色。只在吸顶时显示（09d-s）——
// 未吸顶时这条带子会盖在本段第一排海报顶上（09d 中海报是清晰的）
import { useEffect, useRef, useState } from "react";
import { useTokenColor } from "../../lib/dom/theme";
import GradualBlur from "../vendor/react-bits/GradualBlur";

export interface MediaTimeHeadingProps {
  label: string;
  meta: string;
  ambient?: boolean; // 页面铺着封面背景：未吸顶时透明，吸顶时半透明底 + 背景模糊（颜色见 global.css [data-heading-surface]）
}

// 吸顶 = 标题贴在视口顶部，且所在分段的顶边已滚出视口
function useStuck(ref: React.RefObject<HTMLElement | null>): boolean {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    const check = () => {
      raf = 0;
      const section = el.parentElement?.getBoundingClientRect();
      setStuck(el.getBoundingClientRect().top <= 0.5 && (section?.top ?? 0) < -0.5);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ref]);
  return stuck;
}

export function MediaTimeHeading({ label, meta, ambient = false }: MediaTimeHeadingProps) {
  const bg = useTokenColor("bg", "#ffffff");
  const ref = useRef<HTMLDivElement>(null);
  const stuck = useStuck(ref);
  const surface = !ambient ? "bg-bg" : stuck ? "backdrop-blur-md" : "bg-transparent";
  return (
    <div ref={ref} data-time-heading data-stuck={stuck ? "" : undefined} data-ambient={ambient ? "" : undefined} className="sticky top-0 z-[2] flex items-baseline gap-2.5 border-b border-line pt-3.5 pb-3">
      {/* 底色单独一层：背景模糊放在外层会让下缘的 GradualBlur 取不到下面的海报。
          铺着封面背景时左右各伸出 50px（页面最大边距，多出的部分由 ReaderLayout 的 clipX 裁掉），否则两侧会露出竖直的硬边 */}
      <div aria-hidden="true" data-heading-surface className={`absolute inset-y-0 -z-10 ${ambient ? "-inset-x-[50px]" : "inset-x-0"} transition-colors duration-300 motion-reduce:transition-none ${surface}`} />
      <h2 tabIndex={-1} className="text-body font-semibold text-ink">{label}</h2>
      <span data-heading-meta className="font-mono text-caption text-ink-faint">{meta}</span>
      {/* 铺着封面背景时放在底色下面：底色在这里逐渐淡出，叠在它上面会在标题下缘露出一道分界 */}
      <div aria-hidden="true" data-heading-blur className={`pointer-events-none absolute top-full right-0 left-0 transition-opacity duration-200 ${ambient ? "-z-20 h-8" : "h-14"} ${stuck ? "opacity-100" : "opacity-0"}`}>
        <GradualBlur position="top" target="parent" height={ambient ? 32 : 56} strength={2} layers={8} curve="linear" exponential tint={ambient ? "transparent" : bg} autoHide={false} hoverIntensity={1} zIndex={1} />
      </div>
    </div>
  );
}
