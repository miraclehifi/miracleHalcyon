// LiveBadge（components.md"文章图片"）：实况照片标记。只有实况专用图标、不带文字（两种状态相同），圆形 24×24，
// overlay 底 + 背景模糊；播放中换成 overlay-ink 底。读屏读视觉隐藏的"实况照片"（不用 role="img"：会混进图片列表，与照片本身同名匹配）
import { LivePhotoIcon } from "../ui/LivePhotoIcon";

export interface LiveBadgeProps {
  playing?: boolean;
}

export function LiveBadge({ playing = false }: LiveBadgeProps) {
  return (
    <span
      data-live-badge=""
      data-playing={playing ? "" : undefined}
      className="inline-flex items-center justify-center rounded-full bg-overlay p-1 text-overlay-ink backdrop-blur-[12px] transition-colors duration-200 data-[playing]:bg-overlay-ink data-[playing]:text-overlay-ink-inverse"
    >
      <LivePhotoIcon aria-hidden="true" className="size-4" />
      <span className="sr-only">实况照片</span>
    </span>
  );
}
