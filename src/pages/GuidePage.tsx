import React from 'react';
import { Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { GlassButton } from '@/components/liquid-glass';
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionList,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { IconUpload } from '@/components/AcademicIcons';
import { useApp } from '@/lib/app-context';

import guideZhRaw from '../../docs/guide/index.md?raw';
import guideEnRaw from '../../docs/en/guide/index.md?raw';

export function GuidePage() {
  const { isEn, prefix } = useApp();

  const md = isEn ? guideEnRaw : guideZhRaw;

  const faqs = isEn
    ? [
        {
          v: 'q1',
          q: 'Will my original PPTX / DOCX files be modified?',
          a: 'Never. The system generates a separate PDF copy for online preview while keeping your original file intact for download.',
        },
        {
          v: 'q2',
          q: 'What if my files exceed the 25 MB upload limit?',
          a: 'Compress embedded images inside PowerPoint or Word (150 ppi is plenty for slides), or upload large videos and datasets to shared cloud storage and paste the link in the summary field.',
        },
        {
          v: 'q3',
          q: 'How long until my report appears on the homepage?',
          a: 'After you see the confirmation receipt, the report will be published automatically once reviewed by the lab admin—usually within a few minutes.',
        },
        {
          v: 'q4',
          q: 'Where do I get the submission passcode?',
          a: 'The internal passcode is shared within the lab group. Please ask the lab admin if you forgot it or need it again.',
        },
      ]
    : [
        {
          v: 'q1',
          q: 'PPTX / DOCX 原文件会被修改或丢失吗？',
          a: '不会。系统仅为在线预览生成单独的 PDF 副本，你上传的原文件会完整保留，组员可随时下载原版。',
        },
        {
          v: 'q2',
          q: '文件超过 25 MB 限制怎么办？',
          a: '建议在 PowerPoint / Word 中压缩图片（幻灯片选 150 ppi 即可）。大视频、数据集或压缩包请上传至课题组网盘，并在摘要中附访问链接。',
        },
        {
          v: 'q3',
          q: '提交后多久会在网站上显示？',
          a: '页面提示提交成功后，经管理员确认即可自动上线并生成预览，通常在数分钟内完成。',
        },
        {
          v: 'q4',
          q: '提交口令从哪里获取？',
          a: '提交口令仅在课题组内部共享。如忘记或未获取，请联系课题组管理员。',
        },
      ];

  return (
    <div className="mx-auto max-w-[960px] space-y-6 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="acad-badge acad-badge-navy">
            {isEn ? 'Submission Guide' : '在线提交说明'}
          </span>
        </div>

        <GlassButton
          asChild
          material="tinted"
          size="sm"
          className="bg-[#1E3246] text-[#FCF9F2]"
          icon={<IconUpload className="h-3.5 w-3.5" />}
        >
          <Link to={`${prefix}/submit`}>
            {isEn ? 'Go to Upload Page' : '前往提交汇报'}
          </Link>
        </GlassButton>
      </div>

      <article className="paper-sheet p-7 sm:p-11">
        <div className="acad-prose">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{md}</ReactMarkdown>
        </div>
      </article>

      {/* Interactive WebGL2 GlassAccordion FAQ */}
      <section className="space-y-3 pt-2">
        <h2
          className="font-editorial text-xl font-bold"
          style={{ color: 'var(--color-main-title)' }}
        >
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
