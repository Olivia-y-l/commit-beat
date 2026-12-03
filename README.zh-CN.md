# 🎵 commit-beat

**你的 git 提交历史，听起来像一首歌。**

每一次 commit 变成一个音符。改动越大，音越高；删除的行数决定音符拖多长；中间隔了几天没提交，就自然变成一个休止。一条命令，把任意仓库变成能听的 WAV。

![commit-beat 演示](docs/demo.svg)

![commit-beat 展示页](docs/landing.png)

完整展示页在 `index.html`，包含真实音频播放器和 `docs/tracks/` 里三首由本地仓库生成的 WAV。

零依赖，无构建步骤，Node 18+。

## 快速开始

```bash
git clone https://github.com/Olivia-y-l/commit-beat.git
cd commit-beat
node bin/commit-beat.js /你的仓库路径
```

它会在当前目录写出 `commit-beat.wav`，同时把旋律打印出来：

```
commit-beat · my-saas
36 commits · 2026-10-29 → 2026-11-15 · 0:44 of music
C4 A4 G5 E6 G5 G5 E6 G5 D5 C6 D5 D5 C6 D5 A4 G5 E6 …
wrote commit-beat.wav (3.7 MB)
```

想直接用 `commit-beat` 命令：

```bash
npm link          # 在项目目录里执行
commit-beat --since="1 year ago"
```

## 参数

| 参数 | 默认值 | 作用 |
| --- | --- | --- |
| `[repo]` | `.` | 任意 git 仓库路径 |
| `--since <when>` | `30 days ago` | git 日期过滤（`1 year ago`、`2026-01-01`…） |
| `--until <when>` | – | 范围终点 |
| `--bpm <n>` | `96` | 速度，30–240 |
| `--limit <n>` | `200` | 只取最近 N 个提交 |
| `-o, --out <file>` | `commit-beat.wav` | 输出路径 |
| `--text` | 关 | 只打印音符，不生成音频 |
| `--json` | 关 | 只打印事件 JSON |
| `-h, --help` | – | 帮助 |

例子：

```bash
commit-beat . --since="1 year ago" --bpm=120 -o history.wav
commit-beat ../my-app --since=2026-01-01 --text
commit-beat . --since="90 days ago" --json > beats.json
```

## 一个提交是怎么变成音符的

- **音高**：按总改动行数排序，映射到 C 大调五声音阶的 C4–A6。排序映射保证“安静的一周”和“大重构”一定落在不同音区，再做一次平滑，避免旋律突然跳八度。
- **时值**：删除越多，音符越长；删 100 行的提交，音符大约是小提交的两倍。
- **休止**：同一天的连续提交快速流过，超过 6 小时加一口气，超过 2 天加一个完整停顿。
- **沙锤**：删除行数和涉及文件数驱动一小段滤波噪声，用 commit hash 做种子——同一个仓库永远生成同一首歌。
- **低音**：每四个提交垫一个低音根音（C2 / G2 交替），把乐句稳住。
- **音色**：正弦波加两个泛音，短起音、指数衰减，峰值归一化到 −1 dBFS。

全部在进程内以 44.1 kHz 单声道渲染，写成 16-bit PCM WAV。没有音频库、没有网络请求、不需要 ffmpeg。

## 为什么是 WAV

它是唯一一个所有机器不用解码器就能打开、也能直接拖进 DAW 的格式。96 bpm 下 200 个提交大约三到四分钟，20–30 MB。想要小文件就 `--limit 80`，想自己 remix 就用 `--json`。

## 它不是什么

- 还不是 MIDI 导出器。
- 不是真正的作曲：映射是确定性的、刻意简单的，所以输出更像“数据氛围旋律”，不是制作完成的歌。
- 不是在线服务——提交数据不离开你的机器，这正是重点。

## 开发

```bash
npm test     # node --test，无开发依赖
```

测试覆盖日志解析（含二进制 numstat）、音高映射、排序平滑、确定性合成和 WAV 头。

## License

MIT。
