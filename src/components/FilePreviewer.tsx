import React from 'react';
import { Link } from 'react-router-dom';
import { GlassButton } from '@/components/liquid-glass';
import { IconDownload, IconExternal, IconFile, IconShield } from '@/components/AcademicIcons';
import { withBase, type ReportFile } from '@/lib/data';
import { useApp } from '@/lib/app-context';
import { useAuth } from '@/lib/auth';

export function FilePreviewer({ file }: { file: ReportFile }) {
  const { isEn, prefix } = useApp();
  const { canDownload, canViewFull } = useAuth();

  const downloadUrl = withBase(file.downloadUrl);
  const previewUrl = file.previewUrl ? withBase(file.previewUrl) : null;
  const iframeUrl =
    previewUrl && (file.previewKind === 'pdf' || file.previewKind === 'office-pdf')
      ? canDownload
        ? `${previewUrl}#navpanes=0&view=FitH`
        : `${previewUrl}#toolbar=0&navpanes=0&view=FitH`
      : previewUrl || undefined;

  return (
    <div className="paper-sheet overflow-hidden">
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderColor: 'var(--border-light)',
        }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="acad-badge acad-badge-ochre font-mono">{file.ext.toUpperCase()}</span>
          <span className="truncate text-sm font-semibold" style={{ color: 'var(--color-main-title)' }}>
            {file.name}
          </span>
          <span className="font-mono text-xs shrink-0" style={{ color: 'var(--color-muted)' }}>
            {file.sizeText}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canDownload ? (
            <>
              {previewUrl &&
                (file.previewKind === 'pdf' ||
                  file.previewKind === 'office-pdf' ||
                  file.previewKind === 'html') && (
                  <GlassButton asChild size="sm" icon={<IconExternal className="h-3.5 w-3.5" />}>
                    <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                      {isEn ? 'Open Fullscreen' : '新窗口全屏'}
                    </a>
                  </GlassButton>
                )}
              <GlassButton
                asChild
                size="sm"
                material="tinted"
                className="bg-[#1E3246] text-[#FCF9F2]"
                icon={<IconDownload className="h-3.5 w-3.5" />}
              >
                <a href={downloadUrl} download={file.name}>
                  {isEn ? 'Download Original' : '下载原文件'}
                </a>
              </GlassButton>
            </>
          ) : canViewFull ? (
            <span className="acad-badge">
              {isEn ? 'Lab members only: download' : '仅课题组成员可下载'}
            </span>
          ) : (
            <GlassButton asChild size="sm" icon={<IconShield className="h-3.5 w-3.5" />}>
              <Link to={`${prefix}/auth`}>
                {isEn ? 'Sign In to Download' : '登录后可下载'}
              </Link>
            </GlassButton>
          )}
        </div>
      </div>

      {/* PDF or CI-converted Office PDF */}
      {(file.previewKind === 'pdf' || file.previewKind === 'office-pdf') && (
        <div>
          {file.previewKind === 'office-pdf' && (
            <div
              className="border-b px-5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--bg-fact)',
                borderColor: 'var(--border-fact)',
                color: 'var(--color-h1)',
              }}
            >
              {isEn
                ? 'Showing auto-converted PDF preview via LibreOffice CI. Click "Download Original" for the editable Office file.'
                : '当前展示由 GitHub Actions 自动转换的 PDF 预览副本，如需编辑请点击右上角「下载原文件」。'}
            </div>
          )}
          <div className="p-3 sm:p-4" style={{ backgroundColor: 'var(--bg-row-alt)' }}>
            <iframe
              src={iframeUrl}
              title={file.name}
              className="block h-[70vh] min-h-[460px] w-full rounded-md border bg-white"
              style={{ borderColor: 'var(--border-light)' }}
            />
          </div>
          {canDownload ? (
            <div
              className="border-t px-5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-light)',
                color: 'var(--color-muted)',
              }}
            >
              {isEn ? 'Inline preview unavailable? ' : '若浏览器无法内嵌预览，请'}
              <a
                href={previewUrl || undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline underline-offset-2"
                style={{ color: 'var(--color-fact)' }}
              >
                {isEn ? 'open in a new tab' : '点击新窗口打开'}
              </a>
              {isEn ? ' or download the file.' : '或直接下载原文件。'}
            </div>
          ) : (
            <div
              className="border-t px-5 py-2.5 text-xs"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-light)',
                color: 'var(--color-muted)',
              }}
            >
              {canViewFull
                ? isEn
                  ? 'Non-lab-member accounts may view full content online only; downloading is restricted to lab members.'
                  : '当前为非课题组成员账号，支持完整在线查看；下载原文件仅限课题组成员。'
                : isEn
                  ? 'Guest mode allows online viewing only. Sign in as a lab member to download original files.'
                  : '请先登录课题组成员账号以下载原文件。'}
            </div>
          )}
        </div>
      )}

      {/* Markdown Rendered in Warm Ivory Journal Prose */}
      {file.previewKind === 'markdown' && (
        <div className="px-6 py-8 sm:px-10">
          <div
            className="acad-prose max-w-[900px] mx-auto"
            dangerouslySetInnerHTML={{ __html: file.htmlContent || '' }}
          />
        </div>
      )}

      {/* Sandboxed HTML */}
      {file.previewKind === 'html' && (
        <div>
          <div
            className="border-b px-5 py-2.5 text-xs"
            style={{
              backgroundColor: 'var(--bg-innov)',
              borderColor: 'var(--border-innov)',
              color: 'var(--color-innov)',
            }}
          >
            {isEn
              ? 'Running inside an isolated sandbox iframe (allow-scripts allow-downloads).'
              : '此 HTML 文件在独立沙箱 iframe 中安全运行（allow-scripts allow-downloads），隔离主站样式与数据。'}
          </div>
          <div className="p-3 sm:p-4" style={{ backgroundColor: 'var(--bg-row-alt)' }}>
            <iframe
              src={previewUrl || undefined}
              title={file.name}
              sandbox="allow-scripts allow-downloads"
              className="block h-[70vh] min-h-[460px] w-full rounded-md border bg-white"
              style={{ borderColor: 'var(--border-light)' }}
            />
          </div>
        </div>
      )}

      {/* Image */}
      {file.previewKind === 'image' && (
        <div className="flex justify-center p-6 sm:p-8" style={{ backgroundColor: 'var(--bg-row-alt)' }}>
          <img
            src={previewUrl || undefined}
            alt={file.name}
            className="max-h-[72vh] max-w-full rounded border bg-white p-2"
            style={{ borderColor: 'var(--border-light)' }}
          />
        </div>
      )}

      {/* Office Pending Conversion */}
      {(file.previewKind === 'office-pending' || file.previewKind === 'other') && (
        <div className="px-6 py-16 text-center">
          <div
            className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-mid)',
              color: 'var(--color-main-title)',
            }}
          >
            <IconFile className="h-7 w-7" />
          </div>
          <h3 className="font-editorial text-lg font-bold" style={{ color: 'var(--color-main-title)' }}>
            {file.previewKind === 'office-pending'
              ? isEn
                ? 'Office Preview Pending CI Conversion'
                : 'Office 文件等待 CI 自动转换预览'
              : isEn
                ? 'Inline Preview Not Available'
                : '该格式暂不支持站内预览'}
          </h3>
          <p className="mx-auto mt-2 mb-6 max-w-lg text-sm leading-relaxed" style={{ color: 'var(--color-muted)' }}>
            {file.previewKind === 'office-pending'
              ? isEn
                ? 'LibreOffice was not detected locally. GitHub Actions automatically converts PPTX/DOCX to cached PDF previews upon deployment.'
                : '当前构建环境未检测到 LibreOffice，暂未生成 PDF 预览副本。推送至 GitHub 后，Actions 会自动安装 LibreOffice 与中文字体并生成缓存预览。'
              : isEn
                ? 'Please download the original file to inspect it locally.'
                : '请点击下方按钮下载原文件后使用本地软件打开。'}
          </p>
          {canDownload ? (
            <GlassButton
              asChild
              material="tinted"
              className="bg-[#1E3246] text-[#FCF9F2]"
              icon={<IconDownload className="h-4 w-4" />}
            >
              <a href={downloadUrl} download={file.name}>
                {isEn ? `Download ${file.name}` : `下载 ${file.name}`}
              </a>
            </GlassButton>
          ) : canViewFull ? (
            <span className="acad-badge">
              {isEn ? 'Downloading is restricted to lab members' : '仅课题组成员可下载原文件'}
            </span>
          ) : (
            <GlassButton asChild icon={<IconShield className="h-4 w-4" />}>
              <Link to={`${prefix}/auth`}>
                {isEn ? 'Sign In to Download' : '登录后下载原文件'}
              </Link>
            </GlassButton>
          )}
        </div>
      )}
    </div>
  );
}
