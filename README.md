# Fantastic Games

by Fantasista

手机竖屏优先的 H5 桌游合集。大厅提供游戏搜索、收藏、最近玩过、玩家资料和房号入口。H5 使用原生 ES Modules。Go 服务提供静态资源、联机规则判定和 WebSocket 推送。前端无需打包，线上运行无需 Node.js。

| 游戏 | 页面 | 支持模式 |
| --- | --- | --- |
| 胡闹运动会 | [/games/athletics/](public/games/athletics/) | 单人对战 AI、2～6 人在线房间、AI 补位 |
| 骷髅牌 | [/games/skull/](public/games/skull/) | 单人对战 AI、3～6 人在线房间、AI 补位、可选「最后的机会」 |
| 牛头王 | [/games/bulls/](public/games/bulls/) | 单人对战 AI、2～10 人在线房间、AI 补位 |
| 璀璨宝石 | [/games/gems/](public/games/gems/) | 单人对战 AI、2～4 人在线房间、AI 补位 |
| 骆驼大赛 | [/games/camel/](public/games/camel/) | 单人对战 AI、3～8 人在线房间、AI 补位、6 人起可结盟 |

## 运行和测试

使用 Go 1.25 或更高版本，从仓库根目录启动。首次构建会按 go.mod 下载 WebSocket 依赖。

```sh
go run -buildvcs=false ./cmd/server
```

也可保留原来的 `npm start` 入口。测试环境需另装 Node.js 22 或 24，运行以下命令检查 Go 后端、HTTP 与 WebSocket 协议、浏览器规则和跨语言对照结果。

```sh
npm test
go test -race -count=1 ./...
REPLAY_SEEDS=150 go test -count=1 -v ./server/games/athletics
```

浏览器打开 [桌游大厅](http://localhost:3000/)。同一 Wi-Fi 下的手机打开启动日志中电脑的局域网地址。自定义端口可运行 `PORT=8080 go run -buildvcs=false ./cmd/server`。

大厅的「游戏大厅」「我的收藏」「最近玩过」在页内切换，网址和浏览历史保持不变。当前选择保存在该标签页的 `sessionStorage` 中，刷新、浏览器后退或从游戏返回大厅时会恢复。旧版 `#all`、`#favorites` 和 `#recent` 链接仍可打开对应栏目。

在微信内打开时，进入游戏和返回大厅共用一条浏览历史，避免因站内跳转唤起微信的前进、后退工具栏。请通过游戏内的「大厅」入口返回，微信的返回键可能直接退出网页。其他浏览器保留正常的前进和后退行为。

房主选择一款游戏，点击「多人在线对战」和「创建房间」。其他玩家在大厅点击「加入房间」并输入六位房间号，即可自动进入对应游戏，也可以打开邀请链接。人数到齐后由房主开始。邀请链接沿用当前访问地址，房主请避免分享 localhost。旧版 `/?room=123456` 链接仍可使用。

刷新后在原浏览器点击「返回在线房间」即可重连。

骷髅牌的单人和多人模式都需要连接 Go 服务，共用同一套判定和 AI。非先手先同时暗盖，先手最后盖牌并率先行动。牌堆从左到右排列，最右为顶牌，虚线右边展示已翻的牌。基础玩法默认开启，建房或单人开局时可勾选「最后的机会」。断线时可重连，联机中主动离开由 AI 接替。

牛头王采用三局累计罚分的摇铃玩法。每局每人有 10 张手牌和一次摇铃机会。所有人同时选牌，摇铃组先于普通组接牌，组内按数字从小到大结算。接到第六张时收走前五张，牌太小时自选一行收走。三局后罚分最少者获胜。单人和多人模式都需要连接 Go 服务，支持重连和 AI 接替。

璀璨宝石的单人和多人对局都由 Go 服务判定。按基础版规则，联机由房主指定年龄最小的玩家先手，单人默认本人先手。点击公共库存区选择三种不同颜色，或在该色库存至少为 4 时连点两次拿同色。点牌堆盲抽，点明牌可预留或购买，最多预留 3 张。购买时可以主动用黄金替换同色筹码。回合结束前自选退还超过 10 枚的筹码，满足多位贵族要求时选一位。达到 15 分后完成当前轮，最高分同分时购卡较少者获胜，仍相同则共享胜利。

骆驼大赛采用第二版规则。单人默认本人先手，联机由房主指定最年轻的玩家先手。点击金字塔摇骰、拿彩色赛段券、放观众板块或暗押终局名次。6～8 人时还可结盟，结算时自动选用盟友收益最高的正分券。每赛段摇出 5 颗骰子，任意骆驼越线立即结算，金币最多者获胜，并列共享胜利。单人和联机均需连接 Go 服务。

收藏、最近游戏、昵称和本地存档保存在当前浏览器的 localStorage。更换浏览器、域名或端口会使用独立的数据。沿用旧版的 `hn-` 存储键以兼容已有运动会进度。联机房间保存在服务器内存里，重启服务会清空房间。

## 代码结构

```text
public/
  index.html            大厅入口
  catalog.js            游戏清单与入口路径
  lobby/                大厅交互、布局、品牌图标
  shared/               对局界面、通用组件、存储、玩家头像与角色图
    game-home.js         全屏游戏首页、单人和联机入口
    game-home.css        首页布局、标题和主按钮样式
    rooms/              联机客户端、建房、邀请和等候室界面
  games/
    athletics/          胡闹运动会客户端、规则、角色说明与专属素材
    skull/              骷髅牌牌桌、操作与矢量牌面
    bulls/              牛头王牌桌、接牌预览与矢量牌面
    gems/               璀璨宝石牌桌、费用预览与宝石插图
    camel/              骆驼大赛赛道、操作与矢量插图
cmd/server/main.go      Go 入口、端口与定时调度
server/
  transport/            静态文件、HTTP 指令、WebSocket 订阅
  rooms/                房间生命周期、会话校验、超时与私有快照
  games/                联机规则与游戏注册表
    athletics/          运动会联机引擎、角色效果与 AI
    skull/              骷髅牌规则、私有视图与 AI
    gems/               璀璨宝石卡牌、得分结算与 AI
    bulls/              牛头王暗选、摇铃顺序、计分与 AI
    camel/              骆驼大赛移动、竞猜、计分与 AI
tests/
  integration/          H5 资源和联机协议测试，由 Go 启动临时测试服务
  games/                按游戏分组的浏览器规则测试和回放脚本
```

玩家资料由[公共编辑器](public/shared/profile-editor.js)统一维护。头像使用[独立的 SVG 素材](public/shared/assets/avatars/)，在[头像清单](public/shared/avatars.js)末尾追加新项即可。头像编号按清单顺序保存，请保留已有顺序。读取资料时兼容旧版 `hn-profile`，保存时写入 `fg:lobby:profile`。

## 接入新游戏

1. 在 `public/games/<id>/` 放置 `index.html`、`app.js`、封面及规则模块。目录名使用小写英文、数字和短横线。独立页面使用相对资源路径，返回大厅使用 `<a href="/">`。公共对局界面已接入微信导航。自定义页面在游戏根节点上调用一次 `const navigate = bindGameNavigation(root)`（来自 `public/catalog.js`），代码触发的跳转也使用 `navigate(url)`。
2. 在 [游戏清单](public/catalog.js) 注册唯一 id、中文名、分类、人数、预计时长、封面路径、主题色和介绍。全屏主页复用 [gameHome](public/shared/game-home.js)，支持标题图 `logo`、英文副标题 `subtitle` 和专用插画 `scenery`，未指定插画时使用 `cover`。数组顺序决定大厅和轮播的顺序。已发布的 id 不宜更名，否则会影响收藏、存档和分享链接。
3. 用 [存储模块](public/shared/storage.js) 的 `rememberGame(id)` 记录访问，使用 `gameStorage(id)` 隔离存档。支持续玩时写入 `save`，完赛时清除，并处理 `?resume=1`。复用 [通用对局界面](public/shared/table.js) 时已包含最近访问和续玩入口。
4. 规则模块可在 Node 中直接测试，避免绑定 DOM。联机游戏在 [服务端注册表](server/games/games.go) 注册规则适配器，设置清单的 `online: true`，复用[公共联机客户端](public/shared/rooms/client.js)。
5. 在 `tests/games/<id>/` 增加测试，在对应的 Go 包中补充服务端测试，并执行 `npm test`。修改 public 中的静态文件无需重启本地 Go 服务。提交前检查手机尺寸、浏览器返回、刷新和恢复对局。

Go 代码使用 gofmt，前端使用两空格缩进。统一使用 UTF-8 和 LF，格式化配置见 .editorconfig 和 .prettierrc.json。图片与规则源文件跟随项目管理，导出压缩包和测试截图放在仓库外。

## 提交规范

直接在 `main` 上提交并推送，提交消息使用 Conventional Commits 格式和中文描述。首次克隆后执行 `git config --local core.hooksPath .githooks` 启用标题检查。详见[提交规范](AGENTS.md)。

## 部署

```sh
docker build -t fantastic-games .
docker run --rm -p 3000:3000 fantastic-games
```

镜像由 Go 多阶段构建，运行层只包含静态编译的服务程序与 public 资源。也可用 `go build -buildvcs=false -o bin/fg ./cmd/server` 构建程序，在含有 public 目录的工作目录下执行。

如需异地联机，可部署一个 Go 实例并用 HTTPS 反向代理整个站点，页面与 API 保持同源。代理需转发原始 Host 并允许 `/api/rooms/ws` 的 WebSocket Upgrade，空闲超时建议至少 60 秒。仅托管 public 目录无法提供在线房间。当前版本适合熟人房间试玩，未实现账号、跨实例房间同步或持久化联机对局。

### Sealos 自动部署

推送到 `main` 时，若改动涉及 `public/`、`cmd/`、`server/`、`go.mod`、`go.sum`、`Dockerfile` 或 `.dockerignore`，[Sealos 工作流](.github/workflows/sealos.yml) 会运行 `npm test`、构建镜像并启动容器检查首页。通过后推送带提交哈希和运行编号的镜像，更新现有单副本应用，等待新副本就绪并检查公网首页。**发布会清空进行中的联机房间。**

在 GitHub Actions 的 Sealos 页面选择 Run workflow，使用 `main` 可手动验证测试、构建、镜像仓库登录、Kubernetes 服务端试运行和公网访问。手动验证不会推送镜像或重启应用。重跑历史 push 任务会重新发布对应版本，恢复旧代码建议在 `main` 上回退相关提交。

部署凭据保存在仅允许 `main` 的 GitHub 环境 `sealos-production`。更换凭据后先运行手动验证。请勿把凭据写入仓库。

| 环境密钥 | 用途 |
| --- | --- |
| `SEALOS_IMAGE` | 现有完整镜像仓库路径，不含标签 |
| `SEALOS_REGISTRY_USER`、`SEALOS_REGISTRY_PASSWORD` | Harbor 机器人账号与密码 |
| `SEALOS_KUBECONFIG` | Base64 编码的专用 kubeconfig，当前上下文指定命名空间，仅需对目标 Deployment 的 get 和 patch 权限 |
| `SEALOS_DEPLOYMENT` | 现有 Deployment 名称，与目标容器同名 |
| `SEALOS_URL` | 公网 HTTPS 根地址，末尾不带斜杠 |
