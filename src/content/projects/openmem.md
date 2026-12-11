---
title: OpenMem
slug: openmem
subtitle: 编程助手的本地记忆，怎样分清两条中文记录？
summary: 给编程 Agent 做的本地记忆服务，分开保存项目现状和当时做决定的理由。部分代码源自 CaviraOSS/OpenMemory。
tags:
  - TypeScript
  - MCP
  - AI Agent
stack:
  - TypeScript
  - MCP
  - SQLite
repo: https://github.com/ayixiayi/OpenMem
motif: memory
status: active
period: 2026 — 至今
order: 2
featured: true
milestoneDate: 2026-10-07
credits: 部分代码源自 CaviraOSS/OpenMemory，在此致谢。
highlights:
  - 通过 MCP 在同一笔事务里写入事实和决策记录，状态变了，旧理由仍然可查。
  - 默认使用本地 SQLite 和内置的合成嵌入，离线也能按项目检索。
sources:
  - label: 实测使用的 OpenMem 源码
    url: https://github.com/ayixiayi/OpenMem/tree/7751f4103e7251573e8f2db8ea5862bb0ca66059
  - label: 本站的部署配置
    url: https://github.com/ayixiayi/ayixiayi.github.io/blob/8c73c896bfe4d06547bc974c6e1e641dfc617d3f/.github/workflows/deploy.yml
---

## OpenMem 跨会话示例

我拿这个网站的发布目录做了一次实验。构建完成后，`dist/` 和 `dist-test/` 都能打开，后者还多了几篇专供 Playwright 使用的测试文章。我想知道，关掉进程再开一个会话，Agent 还能不能同时找回该上传的目录和当时选它的理由。

### 第一次会话，记下发布约定

我用 `openmemory_store` 在 `ayixiayi.github.io` 下面写入一条事实和一条决策。事实只有一个值 `dist/`，决策保留完整解释。

> GitHub Pages 只发布 dist/。dist-test/ 含有 Playwright 测试文章，不能作为发布目录。

<details>
<summary>查看这次写入的 MCP 参数</summary>

```json
{
  "type": "both",
  "project": "ayixiayi.github.io",
  "observation_type": "decision",
  "content": "GitHub Pages 只发布 dist/。dist-test/ 含有 Playwright 测试文章，不能作为发布目录。",
  "facts": [
    {
      "subject": "pages",
      "predicate": "publish_dir",
      "object": "dist/"
    }
  ]
}
```

</details>

### 第二次会话，只给项目名

关闭第一个 MCP 进程，重新启动 OpenMem，沿用同一份 SQLite 数据库。新会话调用 `openmemory_wakeup`，读回了这两段内容。

```text
## Current Facts (1)
- pages · publish_dir: dist/

## Essential Context (1 memories)
[DECISION]
- GitHub Pages 只发布 dist/。dist-test/ 含有 Playwright 测试文章，不能作为发布目录。
```

把项目名换成另一个空项目后，这两条记录都没有出现。两次会话都使用本地 SQLite 和内置的合成嵌入。

## 两句中文怎么会是同一条记忆？

「用户偏好中文回答」和「项目禁止自动部署」毫不相干。旧分词器却会把这两句话都处理成空集合，去重程序就把它们合成了一条。

现在的[分词器](https://github.com/ayixiayi/OpenMem/blob/7751f4103e7251573e8f2db8ea5862bb0ca66059/src/utils/text.ts#L35-L55)会按相邻的两个字切分。「中文回答」能拆出「中文」「文回」「回答」。这种方法很适合找回原文里出现过的词，遇到换一种说法的句子就没那么灵了。

为此写的[回归测试](https://github.com/ayixiayi/OpenMem/blob/7751f4103e7251573e8f2db8ea5862bb0ca66059/tests/test_dual_track.ts#L38-L47)一共写入三次。前两句各自得到一个 ID，再写一次第一句，返回的还是最初的 ID。

OpenMem 部分代码源自 [CaviraOSS/OpenMemory](https://github.com/CaviraOSS/OpenMemory)，在此致谢。
