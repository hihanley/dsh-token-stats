# dsh-token-stats

一个 **DeepSeek Harness（dsh）** Web 插件：在左侧栏加一个 **Token 统计** 入口，主栏提供用量、速度与来源统计面板。回答三个问题——总共花了多少 token、回答有多快、这些消耗来自哪个 provider / 模型。

> 私有仓库。包名 `@hihanley/dsh-token-stats`，无构建步骤、无 npm 运行时依赖。

## 面板内容

| 指标 | 含义 |
| --- | --- |
| Total tokens | 提示流量（未缓存 + 缓存读 + 缓存写）+ 输出 token |
| Cache hit | 缓存读占提示流量的比例（不会四舍五入到 100%） |
| Uncached input | 按全新输入计费的提示 token |
| Cache read | 由 provider 缓存命中提供的提示 token |
| Cache write | 写入缓存的提示 token（非 0 时才显示） |
| Output | 输出 token |
| Output speed (TPS) | provider 输出 token ÷ 解码墙钟时间（首 token → 结算） |
| First-token avg (TTFT) | Σ(步骤开始 → 首 token) ÷ 有计时的步骤数 |

token 数字用 **K / M** 紧凑显示，悬停任意数字可看精确值。每个指标都提供 **日 / 周 / 月 / 年** 四个页签，每个页签内分四层：

- **Provider 筛选 chips**：选全部或单个已注册 provider，下面的汇总、趋势、明细都跟随选择；
- **当前周期汇总卡**：今天 / 本周 / 本月 / 今年，卡头是该周期名与起始日期；
- **最近窗口趋势图与明细表**：最近 14 天、12 个 ISO 周、12 个月或 5 年，标注窗口大小与日期范围；表里当前周期那一行高亮并带周期名前缀；
- **By provider 表**：按 provider、再按 model 拆分当前周期，每行带占该周期总量的比例。

Provider chips 显示已注册的展示名；路由已卸载时回落到原始 provider id，没有路由证据的结算落到 `Unknown` 桶而不是被丢弃。

## 数据来源

Host 半通过 profile 的 `sessionQuery` seam 读取所有在线或持久化的 Session，用与内置 projection 完全一致的口径折叠日志：

- `tokenUsage`：provider 用量样本，被重试的步骤替换上一次样本而不是重复计数；
- `sessionStats`：`step/start` → `assistant/message` 的模型时间、首 token 增量、解码区间、轮次 / 步骤数；
- 路由：每条 `assistant/message` 带 `message.source.{provider, model}`，同一批样本再按 provider/model 交叉切分；没有自身路由的尝试或步骤边界回落到最近的 `request/context`、`request/header`、`model/selection`，再回落到 `unknown`。路由拆分不改变总量——每个桶都等于其路由之和。

压缩（`compaction/summary`）与会话标题的 LLM 调用**不计入**，所以面板数字与单会话的 `tokenUsage` 卡一致，而不是 provider 账单。路由展示名来自可选的 `llm.listProviders()` 服务；该服务缺席或路由已注销时快照仍可读。

一个 JSON 快照由 `GET /token-stats/api/stats` 提供（加 `?refresh=1` 绕过 2 分钟缓存），面板挂载后每 30 秒轮询一次。

## 安装

桌面版 dsh 的 `desktop` profile 由应用管理，推荐在 **设置 → 插件** 里安装。其他 profile 可用 CLI：

```bash
# 本地开发（link）
dsh plugin --profile <profile> add link:/path/to/dsh-token-stats

# 从 GitHub 装（私有仓库需先配好 git 凭据）
dsh plugin --profile <profile> add github:hihanley/dsh-token-stats
```

装完重启 dsh，左侧栏出现「Token 统计」。卸载用同一条命令的 `remove`。

## 文件

| 文件 | 作用 |
| --- | --- |
| `index.js` | Host 半：会话日志折叠、周期分桶、provider 路由、HTTP API |
| `client.js` | Web 客户端：侧栏入口、主面板、provider 筛选、图表、表格 |
| `cordis.patch.yml` | Bundle patch，把插件行插进 profile |
| `locale/en.json`、`locale/zh.json` | 插件管理器里的标题与描述 |
| `icon.svg` | 插件图标 |

## 兼容性

- 依赖运行时服务：`sessionQuery`（Host）、`llm.listProviders()`（可选）。
- `client.js` 由 DSH Web 客户端的 `window.__ModuleLoader__` 加载，不能单独在普通浏览器里运行。
- 数字口径绑定 dsh 内置 projection 的语义；升级 dsh 后如果记账口径变了，需要同步适配。

## License

[MIT](LICENSE) © 2026 hanley
