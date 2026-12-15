# Fantastic Games 提交规范

## 提交流程

- 直接在 `main` 分支提交，完成验证后推送到 `origin/main`。默认不创建功能分支或拉取请求。
- 开始前检查 `git status -sb` 和远端状态。工作区干净时用 `git pull --ff-only origin main` 同步。如果分支已有分歧，先保留双方改动并解决分歧，禁止强制推送。
- 每次提交只处理一件事。按路径暂存相关文件，用 `git diff --cached` 和 `git diff --cached --check` 核对内容，不提交密钥、本地配置、构建产物或他人的无关改动。
- 代码变更提交前运行 `npm test`。推送使用 `git push origin main`，首次推送使用 `git push -u origin main`。推送后核对本地和远端的提交哈希。

## 提交消息

遵循 Conventional Commits，标题格式为 `类型(范围): 中文描述`。范围可省略，使用英文半角冒号和一个空格。描述用中文写明具体改动，可保留 Go、WebSocket 等技术名称。

| 类型 | 用途 |
| --- | --- |
| `feat` / `fix` | 新功能 / 修复问题 |
| `docs` / `style` | 文档 / 代码格式 |
| `refactor` / `perf` | 重构 / 性能优化 |
| `test` / `build` / `ci` | 测试 / 构建与依赖 / 持续集成 |
| `chore` / `revert` | 仓库维护 / 回退变更 |

范围使用小写模块名，例如 `lobby`、`rooms`、`athletics`、`pairs`。需要说明原因或影响时，标题后空一行，用中文写正文。破坏性变更在冒号前加 `!`，并说明迁移方式。

```text
feat(rooms): 支持断线后恢复对局
fix(pairs): 修复错配后未切换回合的问题
docs: 更新本地启动说明
```

## 本地校验

每个新克隆在仓库根目录执行一次 `git config --local core.hooksPath .githooks`。提交时 `commit-msg` 使用 Node.js 检查标题的类型、范围、分隔符和中文描述。
