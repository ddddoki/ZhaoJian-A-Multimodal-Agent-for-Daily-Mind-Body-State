# W · 最终交付清单与操作步骤

> 核对时间：2026-12-06 17:27｜依据：`照见-一周改进计划与四人分工.md` 第 8 节、第 9 节。  
> **本文件只讲「怎么交」，不代你执行 `git commit` / `git push`**（那会改动共享仓库，需你确认后自己跑）。  
> 先记住一句话：**W 的材料现在散在两处，只 push 仓库会漏掉 12 份说明文档。**

---

## 一、交付要求（分工文档原文口径）

| 出处        | 要求                            | 对 W 的含义                                               |
| --------- | ----------------------------- | ----------------------------------------------------- |
| 8.5       | 「各自整理交付材料。**W 交性能与数据验证记录**」   | 核心交付件 = `day1-evidence\W-第1天性能与数据验证记录.md`（30K，含第一～七节） |
| 第九节第 10 条 | 「W、G、X 已提交各自的**说明和验证材料**」     | 除记录表外，还要交说明文档与验证截图                                    |
| 8.3       | 「每天更新三项信息：今天完成什么、明天做什么、有什么阻碍」 | 最后一天也要给 B 发一次（用第 7 天文档第八节的最终汇报）                       |
| 第九节第 11 条 | 「B 已确认本周完成项与下一轮事项」            | **交付的终点是 B 打勾**，不是 push 完就结束                          |

> 文档**没有规定必须走 GitHub PR**，但仓库有 `origin`、历史提交是 Merge pull request，所以走仓库提交最自然；B 若只要材料，也可走路线 B 打包。

## 二、材料现状（实测，2026-12-06）

| 位置                                                 | 内容                                                              | git 状态           | 会不会被 push 带上     |
| -------------------------------------------------- | --------------------------------------------------------------- | ---------------- | ---------------- |
| 仓库 `C:\Users\admin\Zhaojian-ddddoki`               | `web/app.js`、`web/data.js`、`web/student.js`（本周代码产出，+65 / −17 行） | `M` 已修改未提交       | ❌ 不提交就丢          |
| 同上                                                 | `day1-evidence\`（**48 张 PNG + 13 份 CSV + 2 份 MD**，共 46 MB）      | `??` 未跟踪         | ❌ 不 add 就丢       |
| 同上 · `day1-evidence\*.md`                          | `W-第1天性能与数据验证记录.md`（核心交付件）、`W-手表接入摸底说明.md`                      | 未跟踪              | ❌                |
| 工作区 `C:\Users\admin\WorkBuddy\2026-11-25-23-39-22` | **12 份 W 说明文档**（第 1～7 天、运行说明、性能记录、手表清单、一页摘要）                    | **该目录不是 git 仓库** | ❌ **push 永远带不上** |

**好消息**：`.gitignore` 已忽略 `.local/`（演示数据库不会被误传）、`__pycache__/`、`.env`。**坏消息**：46 MB / 61 个文件，单文件最大 2.4 MB（`deeplink-fixed.png`），没超 GitHub 100 MB 上限，但 push 会慢一点，别中途关窗口。

## 三、交付前 3 项检查（逐项做完再动手）

1. **VS Code 保存所有标签页**：看每个标签标题右侧有没有**小圆点**（未保存）。有就 `Ctrl + S`；看不到磁盘新版本用命令面板 `File: Revert File`。这一步不做，仓库里可能是旧代码。
2. **确认服务状态**：`curl.exe -s "http://127.0.0.1:8767/api/session"` 能返回 JSON 即可演示。交付**不需要停服务**；`W-照见运行说明.md` 里已写清启动命令，B 拿到能自己跑。
3. **确认不会误传数据库**：`git status --short` 里**不应出现** `.local/`。它已被忽略，正常不会出现；若出现，先别 add。

---

## 四、路线 A｜一次提交到 GitHub（推荐）

### 4.0 先把 12 份文档放进仓库（否则必漏）

在 PowerShell **逐行**输入并回车（`git` 命令前先做这步）：

```powershell
cd C:\Users\admin\Zhaojian-ddddoki
```

```powershell
New-Item -ItemType Directory -Force -Path "docs\W" | Out-Null
```

```powershell
Copy-Item "C:\Users\admin\WorkBuddy\2026-11-25-23-39-22\W-*.md" -Destination "docs\W\" -Force
```

```powershell
Get-ChildItem "docs\W" | Select-Object Name
```

最后一条应列出 **12 个 .md 文件**。若 `New-Item` / `Copy-Item` 提示不识别，说明 PowerShell 环境异常，改用 VS Code 资源管理器**手动新建 `docs\W` 文件夹并复制粘贴**这 12 个文件，效果一样。

> 这是**新增文件**，不删除、不覆盖仓库原有内容。若你不想把过程文档进仓库，跳过 4.0、走路线 B 打包即可。

### 4.1 图形界面提交（命令行不熟就用这条）

1. 打开 VS Code → 左侧「**源代码管理**」图标（分叉形状，或 `Ctrl + Shift + G`）。
2. 「更改」列表里应看到 `web/app.js`、`web/data.js`、`web/student.js`；「未跟踪」里应有 `day1-evidence/` 和 `docs/W/`。
3. 点列表顶部的 **`+`**（暂存全部更改）。**暂存前扫一眼，确认没有 `.local/` 和 `.env`。**
4. 上方消息框输入提交说明（**引号用英文半角**，这里直接粘文字，不加引号）：
   ```text
   W: 一周改进交付（首页缓存/趋势图/深链修复 + 性能与数据验证记录）
   ```
5. 点 **✓ 提交**（勾号按钮）。若提示配置用户名，本机已配好 `Wuyou1011`，不会弹。
6. 点右上角 **「…」→ 推送 / Push**（或底部状态栏的同步图标）。首次可能弹 GitHub 登录窗口，用浏览器登录账号即可（本机 `credential.helper=manager`，多半已存凭据）。
7. 等进度条走完，46 MB 可能要几分钟，**别关 VS Code**。

### 4.2 PowerShell 命令行提交（逐行，效果同 4.1）

```powershell
cd C:\Users\admin\Zhaojian-ddddoki
git status --short
```

```powershell
git add web/app.js web/data.js web/student.js day1-evidence docs/W
```

```powershell
git status --short
```

> 第二条 `git status` 应全部是绿色的 `A` / `M`，**确认没有 `.local/`**。若 `git` 提示「不是内部或外部命令」，退回 4.1 图形界面，别折腾环境变量。

```powershell
git commit -m "W: 一周改进交付（首页缓存/趋势图/深链修复 + 性能与数据验证记录）"
```

```powershell
git push origin main
```

**若团队要求走 PR**（历史提交是 Merge pull request，这样更稳妥，不会直接改 main）：

```powershell
git checkout -b w/week1-delivery
git push origin w/week1-delivery
```

然后到 GitHub 网页点 **Compare & pull request** → 填说明 → 提交，等 B 合并。**直接推 `main` 前先问 B 一句**，避免和 X / G 的提交撞车。

### 4.3 验证真的交上去了

```powershell
git log --oneline -2
git status --short
```

`git status` 应**无输出**（工作区干净）。再到浏览器打开  
`https://github.com/ddddoki/Zhaojian-A-Multimodal-Agent-for-Daily-Mind-Body-State`，确认能看见 `day1-evidence/`、`docs/W/` 和最新提交。

## 五、路线 B｜不推仓库，打包发给 B（B 只要材料时）

1. 打开「文件资源管理器」→ 进入 `C:\Users\admin\Zhaojian-ddddoki`。
2. 按住 `Ctrl`，依次点选 `day1-evidence` 文件夹、`web` 文件夹 → 右键 →「**发送到 → 压缩(zipped)文件夹**」。
3. 把生成的 zip 重命名为 `W-交付-20261206.zip`（**文件名别带空格和全角符号**）。
4. 再把工作区那 12 份 `W-*.md` 也复制进这个 zip（打开 zip → 把文件拖进去）。
5. 发给 B，附一句：`W-第7天-验收结论一页摘要.md` 是入口，先看它。

> 用 PowerShell 一步打包也行（zip 会生成在仓库根目录）：
>
> ```powershell
> Compress-Archive -Path "day1-evidence","web" -DestinationPath "W-交付-20261206.zip" -Force
> ```

## 六、交完之后还必须做的 2 件事（**交付的终点在 B，不在 GitHub**）

1. **给 B 发最终汇报**：把 `W-第7天-验收与演示准备.md` **第八节**那段整段复制发出去（本清单不代抄，避免可转发内容被重复同步）。需要时附 `W-第7天-验收结论一页摘要.md`、`W-照见性能记录.md`、`W-照见运行说明.md`。按 8.3 顺带说清「今天完成什么 / 明天做什么 / 有什么阻碍」——明天即下一轮事项，阻碍见摘要第六节 6 项遗留。
2. **等 B 确认**：第九节第 11 条「B 已确认本周完成项与下一轮事项」由 B 打勾，W 不代签。B 确认前，第 10 条 W 侧算「已提交」，整体验收仍待 B。

## 七、翻车对照

| 现象                            | 原因                 | 处理                                                  |
| ----------------------------- | ------------------ | --------------------------------------------------- |
| push 后 GitHub 上只有代码，没有 12 份文档 | 文档在工作区，从来没进仓库      | 补做 4.0，再 add / commit / push 一次                     |
| `git` 提示不识别                   | 本机 PATH 没带 Git     | 用 4.1 的 VS Code 源代码管理面板                             |
| push 弹登录 / 报 403              | GitHub 凭据未存或账号无写权限 | 浏览器登录 `ddddoki` 有权限的账号；仍不行请 B 加协作者或改走 PR            |
| 提交里混进 `.local/demo.sqlite3`   | 忽略规则失效             | `git rm --cached -r .local` 后重新 commit（**不要删本地文件**） |
| push 很慢像卡住                    | 46 MB / 61 文件      | 等，别关窗口；或改走路线 B                                      |
| VS Code 里看不到最新文档              | 未保存缓冲区挡住磁盘版本       | `File: Revert File` 或关标签不保存重开                       |
| 直接推 main 被拒                   | 分支保护 / 他人已提交       | 改走 4.2 的新分支 + PR，或先 `git pull` 再推                   |

## 八、交付物总清单（打勾用）

- [ ] `web/app.js`、`web/data.js`、`web/student.js` 已保存且已提交
- [ ] `day1-evidence\`（48 PNG + 13 CSV + 2 MD，含**核心交付件**记录表）已提交
- [ ] 12 份 `W-*.md` 已复制进 `docs\W\`（或已进路线 B 的 zip）
- [ ] `git status --short` 干净、`.local/` 未被提交
- [ ] GitHub 网页能看到最新提交与两个目录
- [ ] 最终汇报 + 三项信息已发给 B
- [ ] 等 B 打勾第九节第 11 条

> 关联：`W-第7天-验收结论一页摘要.md`（一页结论）、`W-第7天-验收与演示准备.md` 第八节（给 B 的汇报）、`W-照见运行说明.md`（B 拿到后怎么启动）。

---

## 九、交付前准备执行记录（2026-12-07 13:12）

> 本节为**增补**，上面原有正文未改动。执行范围：第三节三项检查 + 4.0 补漏。**未执行 `git commit` / `git push`，未删除任何文件夹。**

### 9.1 三项检查复核结果

| # | 检查项             | 结果                                                                                                        |
| - | --------------- | --------------------------------------------------------------------------------------------------------- |
| 1 | VS Code 保存所有标签页 | ✅ 通过：VS Code 未运行、无热退出备份；磁盘 `web/*.js` 含全部修复点（`pendingHash`、`snapshotCache`、`LABEL2KEY`），`node --check` 全过 |
| 2 | 服务返回 JSON       | ✅ 通过（已修正）：原为 exit 7、服务已停；现已启动并探活返回 `{"user": null, "demo": true, "desktop_pet": true}`，8767 LISTENING     |
| 3 | 不误传数据库          | ✅ 通过：`git status` 仅 3 个 `M` + `?? day1-evidence/` + `?? docs/`；`.local/` 仍被 `.gitignore:3` 忽略             |

### 9.2 已完成的准备动作

1. **备份先行**：桌面「软创」5 份旧版文档原样备份到 `W-旧版备份-20261207\`，**未删除**。
2. **文档同步**：工作区 **13 份 `W-*.md`** 全部复制到桌面「软创」，逐份 `cmp` 一致；桌面现有 14 份（多出的 `W-第1天性能与数据验证记录.md` 是记录表，与仓库一致，保留不动）。
3. **补齐截图**：`network-fail.png`、`network-recover.png` 补入桌面仓库副本的 `day1-evidence\`，两处均为 64 项。
4. **4.0 补漏已做完**：主仓库 `C:\Users\admin\Zhaojian-ddddoki\docs\W\` 与桌面副本 `软创\Zhaojian-ddddoki\docs\W\` **各 13 份**说明文档，两边 `git status` 均出现 `?? docs/`。

### 9.3 口径更正

本文写于 2026-12-06 17:27，当时工作区有 12 份 W 文档；随后新增 `W-最终交付清单与操作步骤.md`，**现为 13 份**。上面 4.0 与第八节提到的「12 份」按 **13 份**理解；`git add` 命令不变（已含 `docs/W`）。

### 9.4 现在只剩这些（W 本人执行）

- [ ] `git add web/app.js web/data.js web/student.js day1-evidence docs/W` → `git commit -m "..."` → `git push origin main`（或新分支 + PR；推 main 前先问 B）
- [ ] 把 `W-第7天-验收与演示准备.md` 第八节发给 B，附一页摘要 / 性能记录 / 运行说明
- [ ] 等 B 打勾第九节第 11 条
- [ ] 打包时**不要勾选** `软创\Zhaojian-A-Multimodal-Agent-for-Daily-Mind-Body-State`（残缺旧 fork，无 `server.py` 与 `web\`）；该目录保留未动

---

## 十、PR 已发送（2026-12-07）

> 本节为**增补**，上面原有正文未改动。

- **PR**：[ddddoki/ZhaoJian…#23](https://github.com/ddddoki/ZhaoJian-A-Multimodal-Agent-for-Daily-Mind-Body-State/pull/23) — `W: 一周改进交付（性能与数据验证记录 + 说明文档 + 证据截图）`，状态 open。
- **方向**：`Wuyou1011:w/week1-delivery` → `ddddoki:main`；80 个**新增文件**，不改任何现有代码。
- **为何走 fork**：API 核对 `Wuyou1011` 对团队仓库 `push=false / admin=false`，无直接推送权限；使用已有 fork `Wuyou1011/Zhaojian-A-Multimodal-Agent-for-Daily-Mind-Body-State` 开 PR（GitHub 标准贡献流程）。主仓库已新增 `fork` remote。
- **为何基于最新 main**：`main` 已由 #21 / #22 推进到 `6866c7f`，队友重写了 `web/student.js`、`web/data.js` 并新增「健康趋势」页（`vitals.js`）。交付分支基于 `6866c7f`，只新增文件，PR 零冲突。W 本周对 3 个 js 的改动（+65 / −17 行）基于旧提交 `a6adf7f`，**未直接提交**，以 `docs/W/W-代码改动补丁-基于a6adf7f.patch` 存档，待 B 决定是否移植；本地改动另存于 `git stash@{0}`。
- **推送过程**：46 MB 大包连续两次 HTTP 408，改为分批推送（说明文档 → 记录表与 CSV → PNG 每批 3 张）后全部成功，远端与本地 HEAD 一致。
- **注意**：主仓库当前停在 `w/week1-delivery` 分支；切回 `main` 会让工作区里的 `day1-evidence/`、`docs/W/` 暂时消失（它们已在该分支提交，不会丢失，切回来即可恢复）。桌面「软创」里的完整材料包不受影响。

### 10.1 9.4 打勾表状态更新

- [x] `git add` / `git commit` / `git push`（实际改为推到 fork 分支并开 PR，未直接推 `main`）
- [x] 交付材料已提交到 PR #23
- [ ] 把 `W-第7天-验收与演示准备.md` 第八节发给 B，附一页摘要 / 性能记录 / 运行说明
- [ ] 等 B 打勾第九节第 11 条
- [ ] 打包时**不要勾选** `软创\Zhaojian-A-Multimodal-Agent-for-Daily-Mind-Body-State`（残缺旧 fork）
