// PostCard（components.md"读者端区块"、reader-post-list.md"文章卡片"）：直角细线框 + 四角十字标记；标题链接用伪元素把可点区域
// 扩到整卡，标签链接叠在其上（不嵌套）。active（由 PostCardList 的选中行传入）时显示 PostCard/Hover：底色叠 6% accent、上移 3px
// ——只在可悬停设备上生效，减弱动效时只变底色。有封面时右侧 128×128（手机 72，与标题同行）
import type { CardModel } from "../../lib/reader/types";

export interface PostCardProps {
  card: CardModel;
  active?: boolean;
}

const FRAME = "relative grid gap-y-3.5 border border-line-strong px-5 py-[22px] transition-[background-color,translate] duration-[250ms] ease-[ease]";
const ACTIVE = "[@media(hover:hover)]:bg-accent/6 [@media(hover:hover)_and_(prefers-reduced-motion:no-preference)]:-translate-y-[3px]";

// 11×11 十字，中心压在边框角上：绝对定位以边框内沿为准，-6px = 半个十字（5px）+ 1px 边框
const CORNER =
  "pointer-events-none absolute size-[11px] text-ink-faint before:absolute before:top-0 before:left-[5px] before:h-full before:w-px before:bg-current after:absolute after:top-[5px] after:left-0 after:h-px after:w-full after:bg-current";
const CORNERS = ["-top-1.5 -left-1.5", "-top-1.5 -right-1.5", "-bottom-1.5 -left-1.5", "-right-1.5 -bottom-1.5"];

// 桌面封面用负外边距不参与行高，否则文字少时标题行会被撑到 128px；卡片最小高 174 = 封面 128 + 内边距 44 + 边框 2
export function PostCard({ card, active = false }: PostCardProps) {
  const hasCover = card.cover !== null;
  return (
    <article
      data-active={active || undefined}
      className={`${FRAME} ${hasCover ? "grid-cols-[minmax(0,1fr)_auto] gap-x-6 max-md:gap-x-4 md:min-h-[174px] md:content-start" : "grid-cols-1"}${active ? ` ${ACTIVE}` : ""}`}
    >
      {CORNERS.map((position) => (
        <span key={position} aria-hidden="true" data-corner className={`${CORNER} ${position}`} />
      ))}
      <div
        className={`col-start-1 row-start-1 flex items-baseline justify-between gap-3 ${hasCover ? "max-md:flex-col max-md:justify-start max-md:gap-1.5 max-md:self-center" : ""}`}
      >
        <h2 className="min-w-0 text-title-sm text-ink max-md:text-[18px]">
          <a href={`/posts/${card.slug}`} className="line-clamp-2 after:absolute after:inset-0">
            {card.title}
          </a>
        </h2>
        <time dateTime={card.publishedAt} className="shrink-0 font-mono text-caption text-ink-faint tabular-nums">
          {card.publishedAt}
        </time>
      </div>
      {hasCover && (
        <img
          src={card.cover!}
          alt=""
          width={128}
          height={128}
          loading="lazy"
          decoding="async"
          className="col-start-2 row-start-1 size-32 self-start bg-surface-sunken object-cover md:-mb-32 max-md:size-[72px]"
        />
      )}
      {card.excerpt && (
        <p data-excerpt className="col-start-1 line-clamp-3 text-ui text-ink-muted max-md:col-span-2">
          {card.excerpt}
        </p>
      )}
      {card.tags.length > 0 && (
        <p className="col-start-1 flex flex-wrap items-start gap-[7px] self-start max-md:col-span-2">
          {card.tags.map((tag) => (
            <a
              key={tag.slug}
              href={`/tags/${tag.slug}`}
              className="relative z-10 max-w-full truncate bg-surface-sunken px-2.5 py-[3px] font-mono text-caption text-ink-muted transition-colors duration-200 hover:text-ink"
            >
              #{tag.name}
            </a>
          ))}
        </p>
      )}
    </article>
  );
}
