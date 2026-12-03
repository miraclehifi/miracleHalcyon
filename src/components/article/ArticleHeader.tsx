// ArticleHeader（components.md，reader-post-detail.md"标题区"、admin-post-editor.md"预览区"）：标题、发布日期 · 字数与阅读时长 · 更新于、标签。
// 读者页静态渲染（不水合）与写文章页预览共用，保证两处标题区一致；预览不传 updated，标签不带 href（不可点）
import { formatLongDate, type ReadingStats } from "../../lib/reader/reading-stats";
import { TagChip } from "../ui/TagChip";

export interface ArticleHeaderProps {
  title: string;
  publishedAt: string; // yyyy-MM-dd
  updated?: string | null; // yyyy-MM-dd，发布后更新过时
  stats: Pick<ReadingStats, "displayWords" | "minutes">;
  tags: { label: string; href?: string }[];
}

export function ArticleHeader({ title, publishedAt, updated, stats, tags }: ArticleHeaderProps) {
  return (
    <header className="flex flex-col gap-4 border-b border-line pb-7">
      <h1 className="font-prose-heading text-display text-ink">{title}</h1>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="flex flex-wrap items-center gap-x-2.5 font-prose text-meta text-ink-faint italic">
          {/* 写文章页水合前日期为空（今天按浏览器时区算，避免水合不一致），此时先不显示 */}
          {publishedAt && (
            <>
              <time dateTime={publishedAt}>{formatLongDate(publishedAt)}</time>
              <span aria-hidden="true">·</span>
            </>
          )}
          <span className="tabular-nums">
            约 {stats.displayWords.toLocaleString("en-US")} 字 · 阅读 {stats.minutes} 分钟
          </span>
          {updated && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                更新于 <time dateTime={updated}>{formatLongDate(updated).split(" ")[0]}</time>
              </span>
            </>
          )}
        </p>
        {tags.length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="标签">
            {tags.map((tag) => (
              <li key={tag.label}>
                <TagChip label={tag.label} href={tag.href} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
}
