---
title: agentrc
slug: agentrc
subtitle: 在三个编码工具里共用一份偏好，分别处理它们需要我确认的操作。
summary: 给 Amp、Antigravity 和 Codex 共用的个人配置。Amp 插件会检查文件最终写到哪里，再决定是否需要审批。
tags:
  - TypeScript
  - Amp
  - Antigravity
stack:
  - TypeScript
  - Amp
  - Antigravity
  - Codex
repo: https://github.com/ayixiayi/agentrc
motif: orchestration
status: active
period: 2026 — 至今
order: 4
featured: false
milestoneDate: 2026-10-08
highlights:
  - 一份 AGENTS.md 同步到三个工具，安装时备份已有的个人文件。
  - Amp 和 Antigravity 共享命令检查规则，额外的模型审批只在 Amp 中启用。
---

## 两个看起来都在仓库里的文件

我希望 Agent 改项目里的代码时尽量少打断我。但如果它要改的是我电脑上的另一份配置，我想先知道。一个符号链接就能让这件事变得有点麻烦。

[这个测试](https://github.com/ayixiayi/agentrc/blob/a1203980235c66762379f614ff648a0e91d3d2fa/tests/approval.test.ts#L139-L154)先建了两个并排的目录，分别叫 `repo` 和 `outside`，再让 `repo/config` 指向 `outside`。

- 新建 `repo/src/new.ts`，文件留在项目里，直接写入。
- 新建 `repo/config/new.txt`，文件落到项目外，交给审批模型判断。

新文件还不存在，直接查它的真实路径会失败。[插件](https://github.com/ayixiayi/agentrc/blob/a1203980235c66762379f614ff648a0e91d3d2fa/amp/plugins/approval.ts#L305-L313)会沿路径往上找到已经存在的目录，解析符号链接，再把剩下的文件名拼回去。

## 一次迟到的确认

审批模型会看到我这轮的请求和最近几次工具调用。需要我本人确认时，Amp 最多等五分钟。超时后，这次请求被拒绝，Agent 可以先做别的事。

如果我回来后才点同意，此时项目可能已经变了。插件把原操作和迟到的确认一起发回当前会话，由 Agent 判断是否还需要执行。[超时与迟到确认的测试](https://github.com/ayixiayi/agentrc/blob/a1203980235c66762379f614ff648a0e91d3d2fa/tests/approval.test.ts#L206-L228)

## 换工具时保留什么

从 Claude Code [换到 Antigravity](https://github.com/ayixiayi/agentrc/commit/a1203980235c66762379f614ff648a0e91d3d2fa) 时，我保留了用来拦截破坏性命令的规则，把其余审批交给 Antigravity 自己处理。Codex 只同步个人偏好。以后再改一条写代码的约定，只要改一份文件，再运行[安装脚本](https://github.com/ayixiayi/agentrc/blob/a1203980235c66762379f614ff648a0e91d3d2fa/scripts/install.sh)。
