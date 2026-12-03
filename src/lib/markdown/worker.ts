/// <reference lib="webworker" />
// 后台预览的 Web Worker 入口（module-spec §4）：主线程发 { seq, source }，回 { seq, html, images }（images 供挂载 ArticleImage）；
// 渲染出错时回 { seq, error: true }，每个请求都有回应，主线程不会一直等在"渲染中"。
// html 与读者页一样经 prepareArticleHtml（正文 h1 降为 h2、首段首字下沉）；words 供预览标题区（preview-match-reader）
import { prepareArticleHtml } from "../reader/article-html";
import { plainText } from "../reader/excerpt";
import { readingStats, type ReadingStats } from "../reader/reading-stats";
import { renderMarkdown, type ImageRef } from "./render";

export interface RenderRequest {
  seq: number;
  source: string;
}

export type RenderResponse = { seq: number; html: string; images?: ImageRef[]; words: ReadingStats } | { seq: number; error: true };

declare const self: DedicatedWorkerGlobalScope;

self.addEventListener("message", async (event: MessageEvent<RenderRequest>) => {
  const { seq, source } = event.data;
  try {
    const { html, images } = await renderMarkdown(source, { sourceMap: true, uploadPlaceholders: true }); // 预览：带 data-line 供同步滚动；上传占位输出挂载点
    self.postMessage({ seq, html: prepareArticleHtml(html).html, images, words: readingStats(plainText(source)) } satisfies RenderResponse);
  } catch (error) {
    console.error("预览渲染失败", error);
    self.postMessage({ seq, error: true } satisfies RenderResponse);
  }
});
