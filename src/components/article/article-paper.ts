// 文章纸张（reader-post-detail.md 三栏中栏、admin-post-editor.md"预览区"）：读者文章详情与写文章页预览共用。
// 最大 840，内边距 45（正文 748，含两侧 1px 边框），--article-bleed 供宽图向两侧扩出；手机去掉边框与内边距
export const ARTICLE_PAPER =
  "flex w-full max-w-[840px] min-w-0 flex-col gap-10 rounded-control border border-line px-[45px] pt-14 pb-12 [--article-bleed:45px] max-md:border-0 max-md:px-0 max-md:pt-0 max-md:[--article-bleed:20px]";

// 正文容器：.article-content（段首缩进、首字下沉、图片版式）+ .prose（字体与颜色）
export const ARTICLE_CONTENT = "article-content prose max-w-none";
