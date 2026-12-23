# 文章列表 /posts

**US ID**: US-04
**所属分组**: post-browsing
**状态**: draft

---

## 1. User Story

**作为** 读者
**我想要** 按时间浏览全部已发布文章
**以便于** 找到想读的文章

---

## 2. 验收标准

1. Given 存在已发布文章
   When 我访问 `/posts`
   Then 按发布日期倒序显示，每页 20 篇；超过一页时有上一页 / 下一页与页码，第 2 页起地址为 `/posts/page/2`；页头显示文章总数

2. Given 列表中有文章卡片
   When 我查看卡片
   Then 看到标题、摘要、日期、标签，卡片为细线框、四角有十字标记；点卡片进入详情，点标签进入标签页

3. Given 文章填了摘要 / 没填摘要
   When 列表渲染
   Then 有摘要显示摘要；没有则取正文纯文本前约 120 字（不露出 Markdown / HTML 原文），最多 3 行

4. Given 文章有封面 / 没有封面
   When 列表渲染
   Then 有封面时右侧显示 128×128 封面（裁切填满）；没有封面不留空位

5. Given 我用鼠标悬停卡片
   When 悬停
   Then 卡片底色变化并上移 3px；触屏不触发；减弱动效时不移动，只变底色

6. Given 没有任何已发布文章
   When 我访问 `/posts`
   Then 显示空态

7. Given 我访问超出范围的页码（如 `/posts/page/99`）
   When 页面加载
   Then 显示 404

8. Given 存在已发布文章的标签
   When 我访问 `/posts` 第 1 页
   Then 页头下方显示"按标签浏览"：全部标签带篇数，按篇数降序，点击进入标签页

9. Given 视口宽 ≥ 1328px
   When 我在 `/posts` 或 `/posts/page/n` 向下滚动
   Then 正文左右两侧有灯泡从上方落下、互相碰撞后堆在底部；滚到底前掉完；灯泡一直堆在屏幕底部，之后每次滚动（包括往回滚）都会弹起并重新落下；不盖住正文和页脚文字

10. Given 视口宽 < 1328px，或访问标签页
    When 我滚动页面
    Then 没有灯泡，也不加载物理引擎

11. Given 系统开启减弱动效
    When 我访问 `/posts`
    Then 不播放下落，直接显示堆好的灯泡

12. Given 两侧有灯泡
    When 我点击一个灯泡
    Then 它变成破碎的灯泡并熄灭，只有灯丝保留主题色，挨着的灯泡可能跟着碎；点空白处不受影响

13. Given 两侧灯泡都被打碎
    When 最后一个碎掉
    Then 页面停电变暗，鼠标处像手电筒一样照亮；点垂下的灯泡或按 Esc 恢复，并落下一批彩色灯泡

---

## 3. 约束与假设

**约束**:
- 摘要优先用 `summary` 字段（2026-10-15 作者决定）
- 不做列表搜索框（F-004）

---

## 4. 相关文档

- [Behaviors](./behaviors.md)
- [US→Domain 映射](../../../../../../engineering/features/F-002-博客首页与阅读/us-to-domain.md)
- [Backlog 文章列表页参考](../../../../../../backlog/blog-home-reading.md)

---

## 变更历史

| 日期 | 版本 | 变更内容 | 作者 |
|------|------|----------|------|
| 2026-10-15 | 1.0 | 初始版本 | miraclehifi |
| 2026-10-15 | 1.1 | 补验收 8 标签索引（design-ui：Backlog"标签入口"落在 `/posts` 第 1 页） | miraclehifi |
| 2026-12-23 | 1.3 | 验收 2、5 改为细线框卡片与新悬停效果（[post-card-blueprint](../../../../../../backlog/post-card-blueprint.md)） | miraclehifi |
| 2026-12-23 | 1.2 | 补验收 9–12 两侧灯泡（[falling-bulbs](../../../../../../backlog/falling-bulbs.md)） | miraclehifi |
