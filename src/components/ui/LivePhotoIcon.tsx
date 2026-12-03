// 实况照片专用图标（components.md LiveBadge、EditorToolbar；作者指定，live-photo-icon）：虚线外圈 + 实线中圈 + 圆点。
// 作者给的 SVG 是黑色描边，这里改为 currentColor 跟随文字色；props 与 lucide 图标一致，登记在 icons.ts 供 IconButton 使用
import { forwardRef } from "react";
import type { LucideProps } from "lucide-react";

export const LivePhotoIcon = forwardRef<SVGSVGElement, Omit<LucideProps, "ref">>(function LivePhotoIcon(
  { size = 24, color = "currentColor", strokeWidth: width = 2, absoluteStrokeWidth, className, ...rest },
  ref,
) {
  const strokeWidth = absoluteStrokeWidth ? (Number(width) * 24) / Number(size) : width; // 与 lucide 相同：按显示尺寸保持像素线宽
  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width={size} height={size} fill="none" data-icon="live-photo" className={className} {...rest}>
      <circle cx="12" cy="12" r="9" stroke={color} strokeWidth={strokeWidth} strokeDasharray=".5 5" strokeLinecap="round" />
      <path stroke={color} strokeWidth={strokeWidth} d="M17 12a5 5 0 1 1-10 0a5 5 0 0 1 10 0Z" />
      <path stroke={color} strokeWidth={strokeWidth} d="M13 12a1 1 0 1 1-2 0a1 1 0 0 1 2 0Z" />
    </svg>
  );
});
