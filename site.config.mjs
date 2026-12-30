/**
 * 课题组站点一键配置中心 / Centralized Site Configuration
 * -----------------------------------------------------------
 * 只需要修改本文件（以及 data/*.json），即可完成品牌定制、
 * GitHub Pages 路径配置、文件大小限制和公/私有模式切换。
 */

/* global __LAB_PRIVATE_MODE__, __LAB_SITE_BASE__, __LAB_SUBMIT_ENDPOINT__ */
const envPrivate =
  (typeof __LAB_PRIVATE_MODE__ !== 'undefined' && __LAB_PRIVATE_MODE__ === true) ||
  (typeof process !== 'undefined' &&
    process.env &&
    String(process.env.PRIVATE_MODE || '').toLowerCase() === 'true');

const envBase =
  (typeof __LAB_SITE_BASE__ !== 'undefined' && __LAB_SITE_BASE__) ||
  (typeof process !== 'undefined' && process.env && process.env.SITE_BASE
    ? process.env.SITE_BASE
    : null);

const envSubmitEndpoint =
  (typeof __LAB_SUBMIT_ENDPOINT__ !== 'undefined' && __LAB_SUBMIT_ENDPOINT__) ||
  (typeof process !== 'undefined' && process.env && process.env.SUBMIT_ENDPOINT
    ? process.env.SUBMIT_ENDPOINT
    : null);

export const siteConfig = {
  /** 课题组名称（中/英） */
  name: {
    zh: '示例智能计算课题组',
    en: 'Example Intelligent Computing Lab',
  },

  /** 侧边/首页简称 */
  shortName: {
    zh: 'IC Lab 组会归档',
    en: 'IC Lab Meetings',
  },

  /** 所属学校与学院 */
  affiliation: {
    zh: '示例大学 · 计算机与信息科学学院',
    en: 'School of Computer & Information Science, Example University',
  },

  /** 课题组简介 */
  description: {
    zh: '聚焦人工智能、数据分析与可信系统研究，集中归档课题组每次组会汇报、文献精读与实验进展材料。',
    en: 'Focusing on AI, data analytics, and trustworthy systems. A centralized archive for group meeting reports, paper readings, and progress updates.',
  },

  /** 主要研究方向 */
  researchAreas: [
    {
      title: { zh: '多模态机器学习', en: 'Multimodal Machine Learning' },
      desc: {
        zh: '跨模态表征对齐、视觉-语言推理与高效微调方法。',
        en: 'Cross-modal alignment, vision-language reasoning, and parameter-efficient tuning.',
      },
    },
    {
      title: { zh: '可信与可解释 AI', en: 'Trustworthy & Explainable AI' },
      desc: {
        zh: '模型鲁棒性评估、不确定性量化与可解释决策机制。',
        en: 'Robustness evaluation, uncertainty quantification, and interpretable decision-making.',
      },
    },
    {
      title: { zh: '智能系统与工程', en: 'Intelligent Systems & Engineering' },
      desc: {
        zh: '面向科研工作流的高效推理、评测基准与原型系统构建。',
        en: 'Efficient inference, evaluation benchmarks, and prototype systems for scientific workflows.',
      },
    },
  ],

  /** 联系信息 */
  contact: {
    location: { zh: '信息楼 402 室', en: 'Room 402, Information Building' },
    email: 'lab-contact@example.edu',
  },

  /** GitHub 仓库信息 */
  repoUrl: 'https://github.com/Titus-Yuxuan/lab-group-meeting',

  /**
   * 隐藏页面上的 GitHub 仓库链接与图标（默认 true）：
   * 组员全程只在课题组网页浏览与 /submit 提交，不引导访问仓库地址。
   * 注意：若仓库本身仍为 Public，仅隐藏链接不代表真正私有。
   */
  hideRepoLinks: true,

  /**
   * 网页端直接提交配置（配合 worker/ 目录下的 Cloudflare Worker 安全中转）
   * 部署 Worker 后，将获得的 HTTPS 地址填入 endpoint（或通过环境变量 SUBMIT_ENDPOINT 注入）。
   * 切勿在此处填写 GitHub Token！Token 仅保存在 Cloudflare Worker Secret 中。
   */
  submission: {
    enabled: true,
    endpoint: envSubmitEndpoint || '',
    maxTotalMB: 25,
    maxFileMB: 25,
  },

  /**
   * GitHub Pages 子路径：
   * - 项目仓库 https://<org>.github.io/<repo>/ 填写 '/<repo>/'
   * - 组织根站 https://<org>.github.io/ 或自定义域名填写 '/'
   */
  base: envBase || '/lab-group-meeting/',

  /** 默认语言：'zh' | 'en' */
  defaultLocale: 'zh',

  /**
   * 【私有开关 / Private Mode Switch】
   * 可在此直接设为 true，或在构建时传入环境变量 PRIVATE_MODE=true。
   * 开启后自动：
   * 1. 注入 <meta name="robots" content="noindex, nofollow"> 阻止搜索引擎收录
   * 2. 隐藏外部仓库跳转/编辑链接，减少内部信息暴露
   * 3. 顶部显示「内部资料 / Internal」角标
   * 4. 构建结束输出私有部署说明（免费版 GitHub 私有库不支持 Pages）
   */
  privateMode: envPrivate || false,

  /** PR 自动校验文件体积阈值（单位：MB） */
  limits: {
    warnMB: 25,
    maxFileMB: 50,
  },

  /** 允许上传的汇报文件扩展名（小写，含点号） */
  allowedExtensions: [
    '.md',
    '.pdf',
    '.pptx',
    '.ppt',
    '.docx',
    '.doc',
    '.html',
    '.htm',
    '.png',
    '.jpg',
    '.jpeg',
    '.webp',
    '.svg',
    '.gif',
    '.txt',
    '.csv',
    '.json',
    '.ipynb',
    '.zip',
  ],

  /** Office -> PDF 预览转换设置 */
  officePreview: {
    enabled: true,
    libreOfficeCmd: 'soffice',
    sourceExtensions: ['.pptx', '.ppt', '.docx', '.doc'],
  },

  /** 组会默认说明（展示在首页/日程页） */
  meetingMeta: {
    cadence: {
      zh: '不定期举行（按年/月归档）',
      en: 'Flexible schedule (archived by year/month)',
    },
    venue: {
      zh: '信息楼 402 会议室 / 腾讯会议',
      en: 'Room 402 / Online Meeting',
    },
  },
};

export default siteConfig;
