# 小可爱 · DeepSeek Harness 桌宠

把粉色刘海、穿青绿色独角兽连体服的「小可爱」带到 DeepSeek Harness 窗口。插件使用随包分发的透明精灵图，运行时无需下载素材。

## 安装

从 [GitHub Releases](https://github.com/daiyun169/dsh-xiaokeai-pet/releases) 下载对应版本的安装包。

在 DeepSeek Harness 桌面版打开「设置 → 插件 → 添加插件」，输入本地包地址 `file:/绝对路径/dsh-xiaokeai-pet-1.0.0.tgz`，然后启用「小可爱」插件包。若界面提示重载，按提示重载。保留安装包直到安装完成。

使用 Web CLI 时，从安装包所在目录执行：

```sh
dsh plugin --profile web add "file:$PWD/dsh-xiaokeai-pet-1.0.0.tgz"
dsh --profile web
```

## 使用

- 宠物显示在窗口右下角。点击挥手，双击跳跃，按住拖动时朝移动方向跑动。
- 待机时把鼠标移到宠物附近，它会朝鼠标方向看。缩放或调整窗口大小时，拖动过的宠物会留在可见区域内。
- 当前打开的会话工作或等待输入时，宠物会切换到相应动作。一次工作结束时会播放检查动作。Harness 提供失败完成状态时，会播放沮丧动作。
- 系统开启「减少动态效果」时，宠物用静态姿势显示状态。
- 在插件管理中停用或移除插件即可隐藏宠物。

打包目标为 DeepSeek Harness 0.3.0-rc.2。插件在 Harness 窗口内运行。
