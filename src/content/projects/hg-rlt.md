---
title: HG-RLT
slug: hg-rlt
subtitle: 人接管了机械臂，上一段动作该在哪里结束？
summary: 用人工示范纠正双臂 YAM 上的 π0.5 策略。训练时，怎样避免把操作者的动作也算到模型头上？
tags:
  - Python
  - JAX
  - π0.5
stack:
  - Python
  - NumPy
  - JAX
  - HDF5
repo: https://github.com/ayixiayi/HG-RLT
motif: robot
status: active
period: 2026 — 至今
order: 1
featured: true
milestoneDate: 2026-10-16
highlights:
  - HG-DAgger 收集人工纠正片段，RLT 在关键阶段调整策略给出的关节目标。
  - 采集端用 NumPy 做推理，训练端用 JAX 更新参数，采集端在两段动作之间加载新权重。
---

## 一段记录，两种用途

假设机械臂快抓偏了，我接手把夹爪移回物体上方，最后抓取成功。对模仿学习来说，接手的这几步恰好是下一轮要学的示范。对强化学习来说，把这次成功算给接管前的策略，就等于在奖励那次偏差。

所以我在同一份 HDF5 记录里保留了控制权变化的时刻、每条指令的发送时间和有效标记。整理训练数据时，人工示范进入 HG-DAgger 的数据集。构造 RLT 回放时，程序在接管处截断这段决策，后面靠人完成的任务不给这段策略记成功。[回放与奖励规则](https://github.com/ayixiayi/HG-RLT/blob/964d5aaca4b596425528078fe9ab7a245c65fde1/dagger_offline/rlt_learn.py#L1-L25)

## 少了一步，就让它少一步

为了让两段动作接得上，上一段还没执行完，下一次推理就已经开始了。这段时间里，机械臂仍在执行之前排好的指令。训练时需要知道哪些动作已经定了，后来的决策改不了它们。

有个[回归测试](https://github.com/ayixiayi/HG-RLT/blob/964d5aaca4b596425528078fe9ab7a245c65fde1/dagger_offline/test_rlt.py#L383-L421)把这个问题缩小到了三步。

- 第 50 步，指令有效。
- 第 51 步，机械臂暂停，没有有效指令。
- 第 52 步，指令有效。随后操作者接管。

旧代码会继续往后找，直到凑够三条。这样一来，人的第一条指令就可能混进策略的记录里。

[改动](https://github.com/ayixiayi/HG-RLT/blob/964d5aaca4b596425528078fe9ab7a245c65fde1/dagger_offline/rlt_learn.py#L131-L172)很小。先划出每次决策的时间范围，再从下一段自己的记录中取开头几步。这个例子里只取第 50 和 52 步，剩下的位置补零，有效长度记为 2。测试还逐项比较了这两步的关节目标，确保它们和下一段回放的开头完全相同。

## 采集端不用装 JAX

采集环境只需要跑小型策略网络的前向计算。我用 NumPy 实现这部分，把依赖 JAX 的训练放在另一个进程。训练端写好新版权重后一次性替换文件，采集端等到一段动作结束才加载。这样同一段动作从头到尾都用同一版参数。[策略与权重更新](https://github.com/ayixiayi/HG-RLT/blob/964d5aaca4b596425528078fe9ab7a245c65fde1/dagger_offline/rlt.py#L1-L20)
