# 任务总览

**最后更新**: 2026-12-25

## Sprint 列表

| Sprint | 状态 | 目标 | 范围 | 任务 |
|--------|------|------|------|------|
| [Sprint 1](sprint-1/_index.md) | completed | 主干打通 | F-001：spike、项目骨架、auth、post 全部接口、基础组件、文章列表、写文章页（自动保存、预览、发布 / 更新 / 撤回） | 72 |
| [Sprint 2](sprint-2/_index.md) | completed（code-review 完成，待 verify） | 写作体验 | F-001：US-02 登出；US-05 普通图片上传（media 后端 + 前端链路）；US-10 工具栏与悬停提示；US-04 视图切换、窄屏 Tab、同步滚动；US-06 本地暂存与恢复横幅、401 暂存跳转；US-07 入场动效；US-09 删除（写文章页确认框、列表左滑 + 撤销） | 18 |
| [Sprint 3](sprint-3/_index.md) | completed（code-review 完成，待 verify） | 图片增强 | F-001：US-11 安卓动态照片（Motion Photo）实况照片上传（含上传接口视频字段；2026-10-15 去掉 HEIC / iPhone）；US-12 图片插件、`ArticleImage`（RefineFrame）/ `ImageGallery` / `LiveBadge` / `ImageMenu`、图片写法说明；插入图片上限 50MB、大元数据 JPEG 两项 | 14 |
| [Sprint 4](sprint-4/_index.md) | completed（code-review 完成，待 verify） | 博客首页与阅读 | F-002：读者端外壳与主题、首页、`/posts` 与标签页、文章详情（排版、三栏、上一篇 / 下一篇、图片与灯箱）、构建时预渲染与 Deploy Hook 重建、文章封面（F-001 增量）、主题切换动画；本地一键启动脚本；测试统一在 Sprint 末 | 21 |
| [Sprint 5](sprint-5/_index.md) | completed | F-001 P0 验收测试补齐 | F-001：verify 发现的 4 个无测试 P0（登录提交中 / 失败状态、非法 slug 行内提示、未保存离开确认）补 E2E；验收文档期望值同步现行契约（[f001-p0-test-gaps](../backlog/f001-p0-test-gaps.md)） | 4 |
| [Sprint 6](sprint-6/_index.md) | completed（待 code-review） | 图片上传体验升级 | F-001 增量：浏览器端压缩、上传进度卡片（失败重试 / 移除、已中断）、读者页不渲染上传占位、实况照片开关（默认关）与"仅转为静态图"、图片菜单实况项（[media-upload-experience](../backlog/media-upload-experience.md)） | 9 |
| [Sprint 7](sprint-7/_index.md) | in_progress | 媒体存储清理 | F-006：后台 `/admin/storage` 未引用图片 / 实况视频检测与一键清理（检测接口、清理接口、存储页、清理流程；与 Sprint 6 并行，文件不重叠） | 4 |
| [Sprint 8](sprint-8/_index.md) | completed（已发布） | Afilmory 外链照片 | F-001 增量 US-13：照片信息接口、外链照片渲染、缩略图 → 主图加载、粘贴分享代码、外链实况、灯箱主图（[afilmory-photo-embed](../backlog/afilmory-photo-embed.md)） | 6 |
| [Sprint 9](sprint-9/_index.md) | in_progress（20 / 20，待全量回归与补审；2026-10-23 插入游戏海报墙任务 12–14、按发行年份分段任务 15、统一海报墙任务 16、豆瓣批量导入任务 19–20） | 书影音 | F-005：豆瓣 Rexxar spike、条目接口（迁移 0004、封面 `/covers/*`）、识别接口、后台列表与录入表单、识别框、读者构建数据与 `/media` 页面（[media-douban-sync](../backlog/media-douban-sync.md)）；插入：强调色改蓝、电影 / 剧集海报墙（[media-poster-wall](../backlog/media-poster-wall.md)） | 10 |
| [Sprint 10](sprint-10/_index.md) | completed（已发布，待 code-review） | 实况照片专用图标 | F-001 增量：`LiveBadge` 与编辑器工具栏实况开关改用作者指定的专用图标，`LiveBadge` 只留图标不带文字（[live-photo-icon](../backlog/live-photo-icon.md)） | 2 |
| [Sprint 11](sprint-11/_index.md) | completed（已发布，待 code-review） | 预览与读者端统一 | F-001 增量：写文章页预览改用读者文章详情同一张纸——纸张框、`ArticleHeader`、`prepareArticleHtml`、`.article-content`（[preview-match-reader](../backlog/preview-match-reader.md)） | 1 |
| [Sprint 12](sprint-12/_index.md) | completed（已发布 8e7ef841） | Spotify 歌曲卡片 | F-001 增量 US-14：歌曲信息接口、`rehypeMusicCards` 卡片渲染、粘贴歌曲链接（[spotify-music-card](../backlog/spotify-music-card.md)） | 3 |
| [Sprint 13](sprint-13/_index.md) | completed（已发布 a030d78c，待 code-review） | 读者端页面切换过渡 | F-002 增量 US-01 BH-10：跨文档 View Transitions，顶栏不动、旧页淡出新页上移淡入（[page-transitions](../backlog/page-transitions.md)） | 1 |
| [Sprint 14](sprint-14/_index.md) | completed（已发布，待 code-review） | 文章列表页两侧灯泡 | F-002 增量 US-04 BH-11–14：滚动时两侧灯泡下落堆叠、减弱动效与窄屏处理、点击碎裂；BH-15 停电彩蛋（[falling-bulbs](../backlog/falling-bulbs.md)） | 4 |
| [Sprint 15](sprint-15/_index.md) | completed（已发布 76f5de7，待 code-review） | 文章卡片细线框样式 | F-002 增量 US-04 BH-02、BH-09：`PostCard` 改为直角细线框 + 四角十字标记（[post-card-blueprint](../backlog/post-card-blueprint.md)） | 1 |
| [Sprint 16](sprint-16/_index.md) | completed（发布后按作者要求撤回） | 读者端加载幕布 | F-002 增量 US-01 BH-10、BH-11：两层幕布盖上 / 收走、灯泡点亮、页面准备好即收走（[loading-curtain](../backlog/loading-curtain.md)） | 1 |
| [Sprint 17](sprint-17/_index.md) | completed（已发布 1fb629d，待 code-review） | 文章详情页两侧树枝 | F-002 增量 US-08 BH-10–14：树枝自然生长、叶子随阅读进度长出、鼠标互动、点击落叶、滚动摇摆（[growing-branches](../backlog/growing-branches.md)） | 3 |
| [Sprint 18](sprint-18/_index.md) | completed（已发布 8a33778，待 code-review） | 滚动条样式 | F-002 增量 US-01 BH-11：全站滚动条参考 macOS，滚动浮出、停下淡出、悬停变粗（[scrollbar-style](../backlog/scrollbar-style.md)） | 2 |
| [Sprint 19](sprint-19/_index.md) | completed（随 Sprint 19 提交发布，待 code-review） | 书影音时间导航与封面背景 | F-005 增量 US-03 BH-24、BH-25：左侧圆点导航、翻开海报时铺封面背景（[media-time-rail-backdrop](../backlog/media-time-rail-backdrop.md)） | 2 |
| [Sprint 20](sprint-20/_index.md) | completed（随 Sprint 21 发布，待 code-review） | 季节 / 天气 / 昼夜切换开关 | F-002 增量 US-01 BH-12、BH-13：页脚入口与面板，四季按顺序前进，昼夜与顶栏主题同步，留出过渡动画接口（[season-weather-switch](../backlog/season-weather-switch.md)） | 1 |
| [Sprint 21](sprint-21/_index.md) | completed（随本次提交发布，待真机与完整 code-review） | 季节 × 天气 × 昼夜的 16 种画面 | F-002 增量 US-11：舞台与暖光、四季枝叶、天气、居民（[season-scenes](../backlog/season-scenes.md)） | 9 |

规划方式：迭代递进（2026-10-13 作者选择）——只详细拆当前 Sprint，下一个 Sprint 在上一个完成后基于最新设计拆分。
