import { defineConfig } from 'vitepress';
import siteConfig from '../../site.config.mjs';

const isPrivate = Boolean(siteConfig.privateMode);
const base = siteConfig.base || '/';

const head: any[] = [
  ['meta', { name: 'theme-color', content: '#0f172a' }],
];

if (isPrivate) {
  head.push(['meta', { name: 'robots', content: 'noindex, nofollow' }]);
}

export default defineConfig({
  base,
  title: siteConfig.shortName.zh,
  description: siteConfig.description.zh,
  lastUpdated: false,
  cleanUrls: true,
  srcExclude: ['public/**'],
  head,

  themeConfig: {
    search: {
      provider: 'local',
      options: {
        locales: {
          root: {
            translations: {
              button: {
                buttonText: '搜索',
                buttonAriaLabel: '搜索文档与汇报',
              },
              modal: {
                noResultsText: '未找到相关结果',
                resetButtonTitle: '清除查询',
                footer: {
                  selectText: '选择',
                  navigateText: '切换',
                  closeText: '关闭',
                },
              },
            },
          },
          en: {
            translations: {
              button: {
                buttonText: 'Search',
                buttonAriaLabel: 'Search docs and reports',
              },
            },
          },
        },
      },
    },
    socialLinks: isPrivate
      ? []
      : [
          {
            icon: 'github',
            link: siteConfig.repoUrl,
          },
        ],
  },

  locales: {
    root: {
      label: '简体中文',
      lang: 'zh-CN',
      title: siteConfig.shortName.zh,
      description: siteConfig.description.zh,
      themeConfig: {
        nav: [
          { text: '首页', link: '/' },
          { text: '汇报归档', link: '/reports/', activeMatch: '^/reports/' },
          { text: '成员', link: '/members/', activeMatch: '^/members/' },
          { text: '组会日程', link: '/schedule' },
          {
            text: '成果与资源',
            items: [
              { text: '科研成果 / 论文', link: '/publications' },
              { text: '常用资源链接', link: '/resources' },
            ],
          },
          { text: '提交指南', link: '/guide/', activeMatch: '^/guide/' },
        ],
        sidebar: {
          '/guide/': [
            {
              text: '提交指南',
              items: [
                { text: '保姆级提交流程', link: '/guide/' },
                { text: '目录规范与模板', link: '/guide/templates' },
              ],
            },
          ],
        },
        docFooter: {
          prev: '上一页',
          next: '下一页',
        },
        outline: {
          label: '本页目录',
        },
        darkModeSwitchLabel: '外观',
        lightModeSwitchTitle: '切换到浅色模式',
        darkModeSwitchTitle: '切换到深色模式',
        sidebarMenuLabel: '菜单',
        returnToTopLabel: '返回顶部',
        langMenuLabel: '切换语言',
        footer: {
          message: isPrivate
            ? '内部资料 · 请勿外传'
            : `${siteConfig.affiliation.zh}`,
          copyright: `© ${new Date().getFullYear()} ${siteConfig.name.zh}`,
        },
      },
    },

    en: {
      label: 'English',
      lang: 'en-US',
      link: '/en/',
      title: siteConfig.shortName.en,
      description: siteConfig.description.en,
      themeConfig: {
        nav: [
          { text: 'Home', link: '/en/' },
          { text: 'Reports', link: '/en/reports/', activeMatch: '^/en/reports/' },
          { text: 'Members', link: '/en/members/', activeMatch: '^/en/members/' },
          { text: 'Schedule', link: '/en/schedule' },
          {
            text: 'Research',
            items: [
              { text: 'Publications', link: '/en/publications' },
              { text: 'Resources', link: '/en/resources' },
            ],
          },
          { text: 'Submit Guide', link: '/en/guide/', activeMatch: '^/en/guide/' },
        ],
        sidebar: {
          '/en/guide/': [
            {
              text: 'Submission Guide',
              items: [
                { text: 'How to Submit', link: '/en/guide/' },
                { text: 'Naming & Templates', link: '/en/guide/templates' },
              ],
            },
          ],
        },
        footer: {
          message: isPrivate
            ? 'Internal Use Only'
            : `${siteConfig.affiliation.en}`,
          copyright: `© ${new Date().getFullYear()} ${siteConfig.name.en}`,
        },
      },
    },
  },
});
