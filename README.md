# UUSIMA 智慧教学实验平台

本项目为 React + Vite 静态演示应用。AI 创课和 AI 编课均在浏览器内模拟运行，无需大模型接口、API 密钥、后端服务或 Netlify Functions。

## 本地运行

```sh
npm install
npm run dev
```

开发服务默认使用 3000 端口。生产构建和预览：

```sh
npm run build
npm start
```

`npm start` 直接预览 `dist` 静态文件，也可以使用 `npm run preview`。

## Netlify 部署

仓库根目录已提供 `netlify.toml`：构建命令为 `npm run build`，发布目录为 `dist`。连接仓库后使用这两个设置即可，无需配置模型环境变量。

手动部署时，先执行 `npm run build`，再将 `dist` 目录中的全部文件一起上传到 Netlify。`public/_redirects` 会自动复制到构建目录，为页面导航提供静态回退。只上传构建产物即可使用创课和编课功能。

## AI 创课与 AI 编课

教师角色 → 我的课程 → 自建课程 → AI 创课。默认提供物联网和人工智能课程指令，按输入需求、资料和本地模板组织课程名称、简介、教学目标、章节及五类教学步骤。默认四章节演示约 26 秒，支持随时停止，完成后保存为当前浏览器内的未发布课程。

编辑已有课程时，在编辑页右上角点击「AI 编课」（位于「预览效果」左侧）。工作台载入当前课程，应用本地模拟修改并保存回原课程，保留已有资料、发布状态、自学权限及步骤配置。

支持上传 PDF、DOCX、TXT、Markdown 参考资料：最多 5 份，单份不超过 10 MB，总计不超过 20 MB。可读取的正文用于本地结构识别；无法读取的资料以文件名作为参考。文件不会发送到外部服务。

课程工作台复用 `/?view=course-study` 的学习页面，提供图文阅读、带字幕的本地视频、单选练习、虚拟仿真与 Jupyter 界面示例、可计算的 CSV 实验，以及报告草稿和导出功能。

课程及报告草稿保存在当前站点的浏览器本地存储中，切换浏览器或清理站点数据后不会保留。

## 检查

```sh
npm run lint
npm run test:course-ai
npm run test:course-study
npm run build
```
