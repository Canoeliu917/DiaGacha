# DiaGacha v60 金属丝与红毛线续作包

2026-12-01，Asia/Shanghai。v60 是本轮视觉设计与跨电脑续作版本；可运行游戏沿用 v57 玩法基线。500张正式卡没有据此全部替换成金属毛线图。

## 先打开

- [离线总入口](index.html)：主参考、三张场景、固定色卡、21形态与16姿态。
- [明早接续指南](START-HERE.md)：主图、明确约束、下一步工作及源码获取。
- [本次认可的门槛原图](approved/threshold-v60.png)：直接复制用户本次上传附件，不修图、不改线粗。它是裙摆细线版。
- [21种形态与16姿态目录](poses/catalog-21.md)：原有分类、动作重心、金属丝转译与红色剧情落点。
- [三种材质提示词](prompts/materials-zh.txt) · [统一风格规范](style/MATERIAL_STYLE.md) · [六维玩法](gameplay/SIX_DIMENSIONS.md)
- [当前可运行游戏基线](game-v57.html)：双击浏览器打开。分享仍沿用v57固定地址。

## 21型对照页

三页各7型，共21型；图为本轮材质转译建议，待逐型验收，不替代本次认可的主图。

![01–07](poses/boards/forms-01-07.png)
![08–14](poses/boards/forms-08-14.png)
![15–21](poses/boards/forms-15-21.png)

## 文件与边界

所有图片、提示词和文档均为包内相对路径；离线总入口不依赖服务端、字体下载或Node。可选执行 `node verify.cjs` 核对文件SHA-256、21形态和16姿态。原型图的固定色卡采用精确sRGB基色，生成图未宣称逐像素校色或完整动态碰撞验证。

包内 `source/` 保存分类、评分与卡池的核对来源；需要完整工程脚本与历史记录时，获取 [v60完整源码快照](https://github.com/Canoeliu917/DiaGacha/archive/refs/tags/v60.zip)，或克隆 [工作分支](https://github.com/Canoeliu917/DiaGacha/tree/codex/scoring-v38)。

[GitHub v60发布页](https://github.com/Canoeliu917/DiaGacha/releases/tag/v60)
