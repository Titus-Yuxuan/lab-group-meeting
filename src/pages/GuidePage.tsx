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

export function GuidePage() {
  const { isEn, prefix } = useApp();
  const location = useLocation();
  const navigate = useNavigate();

  const isTemplates = location.pathname.includes('templates');
  const activeTab: 'guide' | 'templates' = isTemplates ? 'templates' : 'guide';

  const tabs: GlassTabOption<'guide' | 'templates'>[] = [
    { value: 'guide', label: isEn ? 'How to Submit' : '保姆级提交流程' },
    { value: 'templates', label: isEn ? 'Naming & Templates' : '目录规范与模板' },
  ];

  const md = isTemplates
    ? (isEn ? templatesEnRaw : templatesZhRaw)
    : (isEn ? guideEnRaw : guideZhRaw);

  const faqs = isEn
    ? [
        {
          v: 'q1',
          q: 'Will my original PPTX / DOCX files be modified?',
          a: 'Never. GitHub Actions creates a cached PDF preview copy during deployment while keeping your original file intact for download.',
        },
        {
          v: 'q2',
          q: 'What if a file exceeds 25 MB or 50 MB?',
          a: 'PR checks warn above 25 MB and block merges above 50 MB. Compress images inside PowerPoint or share large datasets/videos via external links in meta.json.',
        },
        {
          v: 'q3',
          q: 'What if I am not listed in data/members.json yet?',
          a: 'The index builder automatically creates a temporary speaker archive from your folder name. You can optionally add your profile to data/members.json in the same PR.',
        },
      ]
    : [
        {
          v: 'q1',
          q: 'PPTX / DOCX 会被改写或丢失吗？',
          a: '不会。GitHub Actions 仅在构建站点时使用 LibreOffice 生成缓存 PDF 预览副本，原文件完整保留并可直接下载。',
        },
        {
          v: 'q2',
          q: '文件太大被自动拦截怎么办？',
          a: '单文件超过 25 MB 会收到黄色提醒，超过 50 MB 会阻止合并。建议在 PowerPoint 中压缩图片（150 ppi），或将大视频上传至网盘并在 meta.json 中放链接。',
        },
        {
          v: 'q3',
          q: '我的姓名还没有出现在「成员」列表怎么办？',
          a: '完全没关系，系统会自动从汇报文件夹名识别并生成临时个人归档。如需完善个人简介，可以在 PR 中顺便编辑 data/members.json。',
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
            <a href={withBase('templates/meta.json')} download="meta.json">
              meta.json
            </a>
          </GlassButton>
          <GlassButton asChild size="sm" icon={<IconDownload className="h-3.5 w-3.5" />}>
            <a href={withBase('templates/notes.md')} download="notes.md">
              notes.md
            </a>
          </GlassButton>
        </div>
      </div>

      <article className="paper-sheet p-7 sm:p-11">
        <div className="acad-prose">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ href, title, children }) =>
                href?.startsWith('/templates/') ? (
                  <a href={withBase(href)} download>{children}</a>
                ) : (
                  <a href={href} title={title}>{children}</a>
                ),
            }}
          >
            {md}
          </ReactMarkdown>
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
