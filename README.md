<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/1951194e-46f0-4e7c-8c58-0b8e7e71251d

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## AI 创课

教师角色 → 我的课程 → 自建课程 → AI 创课。支持 PDF、DOCX、TXT、Markdown 参考资料；最多 5 份，单份不超过 10MB，总计不超过 20MB。生成课程会以未发布状态保存在当前浏览器，包含基本信息、章节、教学步骤和步骤正文。AI 工作台左侧直接复用 `/?view=course-study` 的课程任务学习页面，章节目录与正文随课程数据实时更新。五类学习步骤提供可翻页图文、带字幕的本地视频、可判分单选练习、可编辑 CSV 的浏览器分析实验，以及支持本机草稿和导出的报告编辑器；内置销售数据分析示例可直接体验。

编辑已有课程时，在教师自建课程编辑页右上角点击「AI 编课」（位于「预览效果」左侧）。工作台会载入当前课程，支持上传资料或对话修改，完成后保存回原课程；保留原发布状态、原有资料与未改变步骤的实验配置。

将 `.env.example` 复制为 `.env.local` 并填写 `GEMINI_API_KEY`，重启开发服务即可使用真实 AI 生成；`GEMINI_MODEL` 可选择账户支持的模型。密钥只在 Node 服务端使用。未配置密钥时，AI 创课界面显示演示模式提示，并使用本地规则生成草稿，读取 DOCX / 文本正文，PDF 仅参考文件名。真实 AI 模式下参考资料会提交至 Gemini 进行生成。

开发和 `npm run preview` 都包含建课 API。生产环境执行 `npm run build` 后使用 `npm start` 启动同源 Node 服务（默认 3000 端口，可设置 `PORT`）；仅部署 `dist` 静态目录无法提供 AI 接口。现有项目尚无服务端登录认证，公开部署时应接入平台原有的登录和接口权限。

执行 `npm run test:course-ai` 可验证资料校验、DOCX 解析、课程结构和演示生成流程。
