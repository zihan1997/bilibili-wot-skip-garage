# B站坦克世界 · 跳过车库

Tampermonkey 用户脚本，在 B站视频页本地识别车库和开局画面，跳过车库片段。

## 安装
安装 Tampermonkey 后，打开 [脚本安装链接](https://raw.githubusercontent.com/zihan1997/bilibili-wot-skip-garage/main/skip-garage.user.js)，确认安装。

## 更新
在 GitHub 的 main 分支修改 skip-garage.user.js，发布时提高脚本头部的 @version（例如 0.1.3 改为 0.1.4），然后提交。

## 匹配等待校准

匹配等待识别需先在本机标记样本。暂停在“标准模式”徽章和坦克分类图标清晰可见的等待画面，打开悬浮球的“识别调试与校准”，点击“标记当前帧为匹配等待”。用“检测当前帧”检查等待与战斗画面，再按需启用自动跳过。样本保存在本机；不同录制如识别不准，可重新标记。
