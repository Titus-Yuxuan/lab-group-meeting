import React from 'react';
import { IconDownload, IconExternal } from '@/components/AcademicIcons';
import { resources, withBase } from '@/lib/data';
import { useApp } from '@/lib/app-context';

export function ResourcesPage() {
  const { isEn } = useApp();

  return (
    <div className="space-y-8 pt-3">
      <header className="border-b pb-5" style={{ borderColor: 'var(--border-mid)' }}>
        <div className="text-[11px] font-semibold tracking-[0.14em] uppercase" style={{ color: 'var(--color-accent)' }}>
          {isEn ? 'References & Templates' : '工具与模板'}
        </div>
        <h1 className="font-editorial mt-1.5 text-[clamp(1.8rem,3.6vw,2.6rem)] font-bold" style={{ color: 'var(--color-main-title)' }}>
          {isEn ? 'Resources & Links' : '常用资源与工具链接'}
        </h1>
        <p className="mt-2 max-w-2xl text-[15px] leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          {isEn
            ? 'Templates, academic databases, and writing references maintained in data/resources.json.'
            : '汇总空白汇报模板、学术检索工具与写作参考（编辑 data/resources.json 即可增删）。'}
        </p>
      </header>

      {resources.map((group) => (
        <section key={group.category_en}>
          <div className="mb-4 flex items-center gap-3">
            <h2 className="font-editorial text-xl font-bold" style={{ color: 'var(--color-main-title)' }}>
              {isEn ? group.category_en : group.category}
            </h2>
            <span className="h-px flex-1" style={{ backgroundColor: 'var(--border-light)' }} />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {group.items.map((item) => (
              <a
                key={item.url}
                href={item.internal ? withBase(item.url) : item.url}
                target={item.internal ? undefined : '_blank'}
                rel={item.internal ? undefined : 'noopener noreferrer'}
                download={item.internal ? '' : undefined}
                className="paper-card paper-card-hover flex h-full flex-col gap-3 p-6 no-underline"
              >
                <div className="flex items-center justify-between">
                  <span
                    className="flex h-9 w-9 items-center justify-center rounded-xl border"
                    style={{
                      backgroundColor: item.internal ? 'var(--bg-author)' : 'var(--bg-fact)',
                      borderColor: item.internal ? 'var(--border-author)' : 'var(--border-fact)',
                      color: item.internal ? 'var(--color-author)' : 'var(--color-fact)',
                    }}
                  >
                    {item.internal ? <IconDownload className="h-4 w-4" /> : <IconExternal className="h-4 w-4" />}
                  </span>
                  <span className={`acad-badge ${item.internal ? 'acad-badge-moss' : 'acad-badge-navy'}`}>
                    {item.internal ? (isEn ? 'Template' : '本地模板') : isEn ? 'External' : '外部链接'}
                  </span>
                </div>
                <h3 className="font-editorial text-[17px] font-bold" style={{ color: 'var(--color-h1)' }}>
                  {isEn ? item.title_en : item.title}
                </h3>
                <p className="text-[13.5px] leading-[1.65]" style={{ color: 'var(--color-muted)' }}>
                  {isEn ? item.desc_en : item.desc}
                </p>
              </a>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
