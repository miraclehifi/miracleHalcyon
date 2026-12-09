# 发布后自动重建上线

| 字段 | 值 |
|------|-----|
| 状态 | in_progress |
| 类型 | Task |
| 优先级 | P1-High |
| 来源 | 作者需求：读者页构建时生成，发布或修改文章后要手动构建、部署才更新 |
| 日期 | 2026-12-09 |
| 创建者 | miraclehifi |

## 描述

发布 / 发布更新 / 撤回 / 删除已发布文章、书影音条目变化后 POST `DEPLOY_HOOK_URL` 的代码已在 Sprint 4（[add-deploy-hook-rebuild](../tasks/sprint-4/add-deploy-hook-rebuild.md)）与 F-005 上线（ADR-007、ADR-012），但线上一直没配：Worker 未接 Workers Builds，也没有 Deploy Hook，`DEPLOY_HOOK_URL` 未设置，钩子走空实现。至今每次都是本机 `npm run build && npx wrangler deploy`。

## 目标与验收

**验收条件**:
- [x] Worker `miracle-halcyon` 的 Workers Builds 连接 GitHub `miraclehifi/miracleHalcyon`，生产分支 `main`；构建命令 `npm run build`、部署命令 `npx wrangler deploy`
- [x] 构建变量 `READER_API_ORIGIN=https://miracle-halcyon.miracle-halcyon.workers.dev`；不设 `READER_BOOTSTRAP`
- [x] 为 `main` 创建 Deploy Hook，地址写入 Worker Secret `DEPLOY_HOOK_URL`
- [ ] 手动触发一次 Deploy Hook，构建成功并上线新版本，读者页正常
- [ ] 作者登录后发布 / 修改一篇文章，读者页自动更新（ADR-007 TC-US03-10 重建时长线上实测）

## 影响分析

- **影响范围**: 只改 Cloudflare 线上配置；不改代码。之后 push 到 `main` 也会自动构建部署（替代手动 `wrangler deploy`），README"发布后自动重建"一节补具体配置
- **不变**: 钩子实现、本地 / E2E（不配置 `DEPLOY_HOOK_URL`，走空实现）

## 路由

SDD-Lite（运维配置，无代码变更，不建 Sprint 任务；与历次 deploy 同类）。

## 进展

2026-12-09：控制台完成 Workers Builds 连接（GitHub 应用只授权本仓库）、构建变量、关闭预览构建、Deploy Hook `publish-rebuild`；作者在控制台写入运行时密钥 `DEPLOY_HOOK_URL`（`wrangler secret list` 确认存在）。README 补配置表。

## 估算

- **规模**: S
