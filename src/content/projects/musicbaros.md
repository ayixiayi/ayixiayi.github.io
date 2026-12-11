---
title: MusicBarOs
slug: musicbaros
subtitle: 抽一张卡，放一首歌。
summary: 我和四位同学做了一台用 NFC 卡片点歌的播放器。再刷一次就从头听，手腕往旁边移就能调音量。
tags:
  - React
  - NFC
  - MediaPipe
stack:
  - TypeScript
  - React
  - Capacitor
  - MediaPipe
repo: https://github.com/ayixiayi/MusicBarOs
motif: music
status: archived
period: 2025.11 — 2026.01
order: 3
featured: true
milestoneDate: 2026-01-04
highlights:
  - 上海交通大学《工程学导论》五人课程项目。
  - Android 端用 NFC 读卡，摄像头识别手腕位置，Web Audio 从播放中的歌曲提取频谱。
---

## 把选歌这一步拿回手里

我一直想做一把平泽进那样的激光竖琴。光路校准和金属加工都没想好怎么做，倒是先学会了键盘映射。大一上《工程学导论》时，我和四位同学做了另一件跟音乐有关的东西。

我们把歌和实体卡片绑在一起。想听哪首，就拿起那张卡，碰一下读卡器。想再听一遍，做同一个动作就行。

## 卡先到了，歌单还没来

播放器刚打开的时候，读卡器可能比歌单加载得更快。这时直接查歌单，明明绑过的卡也会查不到。

在 [Android 播放页](https://github.com/ayixiayi/MusicBarOs/blob/3742b46b19502d8add637d6a63f5b98715e238ac/android/pages/Visualizer.tsx#L90-L136)里，卡号先存进 `sessionStorage`。歌单为空就先留着，等数据到了再取出并清掉。匹配到当前曲目时，播放器把进度拨回零。匹配到别的曲目时，才切歌。

## 手停在哪里，音量才不动

摄像头通过 MediaPipe 追踪手腕。画面正中间留了 20% 的宽度，手放在那里可以休息。移到两侧，音量才开始增减。

如果每识别到一帧就调一格，动作稍慢一点，音量就变得太多。所以[手势控制器](https://github.com/ayixiayi/MusicBarOs/blob/3742b46b19502d8add637d6a63f5b98715e238ac/android/components/GestureVolumeController.tsx#L161-L223)先把每帧的变化量加起来，满一格才发一次指令。灵敏度设为 5 时，每帧累积 0.05 格，持续 20 帧才调一格。手回到中央，余量逐帧衰减。

这里还有个取舍。按帧累积很好实现，但同一个动作在帧率低的设备上会慢一些。如果重做这部分，我会按两帧之间实际经过的时间来算。
