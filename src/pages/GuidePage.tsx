import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  GlassButton,
  GlassTabs,
  type GlassTabOption,
} from '@/components/liquid-glass';
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionList,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { IconDownload } from '@/components/AcademicIcons';
import { withBase } from '@/lib/data';
import { useApp } from '@/lib/app-context';

import guideZhRaw from '../../docs/guide/index.md?raw';
import templatesZhRaw from '../../docs/guide/templates.md?raw';
import guideEnRaw from '../../docs/en/guide/index.md?raw';
import templatesEnRaw from '../../docs/en/guide/templates.md?raw';

function cleanGuideMd(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<a\s+:href="withBase\('([^']+)'\)"[^>]*>([^<]+)<\/a>/g, (_, href, label) => `[${label}](${withBase(href)})`)
    .replace(/\{download\}/g, '')
    .trim();
}

export function GuidePage() {
  const { isEn, prefix } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const isTemplates = location.pathname.includes('templates');
  const activeTab: 'guide' | 'templates' = isTemplates ? 'templates' : 'guide';

  const tabs: GlassTabOption<'guide' | 'templates'>[] = [
    { value: 'guide', label: isEn ? 'How to Submit' : '在线提交流程' },
    { value: 'templates', label: isEn ? 'Guidelines & Templates' : '归档规范与模板' },
  ];

  const md = isTemplates
    ? cleanGuideMd(isEn ? templatesEnRaw : templatesZhRaw)
    : cleanGuideMd(isEn ? guideEnRaw : guideZhRaw);

  const faqs = isEn
    ? [
        {
          v: 'q1',
          q: 'Will my original PPTX / DOCX files be modified?',
          a: 'Never. The system automatically builds a cached PDF preview copy for inline viewing while keeping your original file intact for download.',
        },
        {
          v: 'q2',
          q: 'What if my files exceed the 25 MB upload limit?',
          a: 'Compress embedded images inside PowerPoint (e.g. 150 ppi), or upload large videos/datasets to a cloud drive and paste the link into the Reference Links field on the Submit page.',
        },
        {
          v: 'q3',
          q: 'What if my name is not in the Members list yet?',
          a: 'No problem—just type your name on the Submit page. The website automatically creates a personal archive page for you after publishing.',
        },
        {
          v: 'q4',
          q: 'Where do I get the group submission passcode?',
          a: 'Please contact the lab administrator to obtain the current passcode before submitting.',
        },
      ]
    : [
        {
          v: 'q1',
          q: 'PPTX / DOCX 原文件会被改写或丢失吗？',
          a: '不会。发布时系统仅自动生成缓存的 PDF 预览副本供在线浏览，你上传的原文件会完整保留并支持下载。',
        },
        {
          v: 'q2',
          q: '文件总大小超过 25 MB 怎么办？',
          a: '建议在 PowerPoint 中执行「压缩图片」（150 ppi）；若包含大型视频或原始数据集，请上传至网盘并将链接填写在「提交」页的「参考链接」栏。',
        },
        {
          v: 'q3',
          q: '我的姓名还没有出现在「成员」列表怎么办？',
          a: '完全没关系，直接在「提交」页输入你的姓名即可，发布后系统会自动为你生成个人汇报归档页。',
        },
        {
          v: 'q4',
          q: '课题组提交口令在哪里获取？',
          a: '请向课题组管理员获取当前口令后在「提交」页输入。',
        },
      ];

  return (
    <div className="mx-auto max-w-[960px] space-y-6 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <GlassTabs
          options={tabs}
          value={activeTab}
          onValueChange={(v) => navigate(v === 'templates' ? `${prefix}/guide/templates` : `${prefix}/guide/`)}
          size="md"
          aria-label={isEn ? 'Guide sections' : '指南栏目'}
        />

        <div className="flex flex-wrap gap-2">
          <GlassButton asChild size="sm" icon={<IconDownload className="h-3.5 w-3.5" />}>
            <a href={withBase('templates/notes.md')} download="notes.md">
              notes.md
            </a>
          </GlassButton>
        </div>
      </div>

      <article className="paper-sheet p-7 sm:p-11">
        <div className="acad-prose">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{md}</ReactMarkdown>
        </div>
      </article>

      {/* Interactive WebGL2 GlassAccordion FAQ */}
      <section className="space-y-3 pt-2">
        <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'Frequently Asked Questions' : '常见问题速查'}
        </h2>
        <GlassAccordion variant="tiles" className="w-full">
          <GlassAccordionList className="w-full">
            {faqs.map((item) => (
              <GlassAccordionItem key={item.v} value={item.v} className="w-full">
                <GlassAccordionTrigger className="w-full">{item.q}</GlassAccordionTrigger>
                <GlassAccordionContent>{item.a}</GlassAccordionContent>
              </GlassAccordionItem>
            ))}
          </GlassAccordionList>
        </GlassAccordion>
      </section>
    </div>
  );
}
