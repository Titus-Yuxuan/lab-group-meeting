import siteConfig from '@config';
import reportsFull from '@generated/reports.json';
import reportsList from '@generated/reports-list.json';
import membersData from '@generated/members.json';
import facetsData from '@generated/facets.json';
import scheduleData from '@data/schedule.json';
import publicationsData from '@data/publications.json';
import resourcesData from '@data/resources.json';

export interface ReportFile {
  name: string;
  relPath: string;
  ext: string;
  size: number;
  sizeText: string;
  downloadUrl: string;
  previewKind: string;
  previewUrl: string | null;
  officeHash?: string | null;
  htmlContent?: string | null;
}

export interface ReportItem {
  slug: string;
  folderName: string;
  relDir: string;
  date: string;
  year: string;
  yearMonth: string;
  title: string;
  title_en: string;
  speaker: string;
  speaker_en: string;
  speakerId: string;
  speakerRegistered: boolean;
  tags: string[];
  summary: string;
  summary_en: string;
  links: { label: string; url: string }[];
  fileCount: number;
  formats: string[];
  files: ReportFile[];
}

export interface MemberItem {
  id: string;
  name: string;
  name_en: string;
  role: string;
  role_zh: string;
  role_en: string;
  status: string;
  year: string;
  focus: string[];
  focus_en: string[];
  email: string;
  homepage: string;
  github: string;
  bio: string;
  bio_en: string;
  registered: boolean;
  reportCount: number;
  latestDate: string | null;
  reports: {
    slug: string;
    date: string;
    title: string;
    title_en: string;
    tags: string[];
    formats: string[];
  }[];
}

export interface ScheduleItem {
  id: string;
  date: string;
  time: string;
  location: string;
  location_en: string;
  title: string;
  title_en: string;
  speakers: string[];
  speakers_en: string[];
  type: string;
  status: string;
  reportSlug: string;
  notes: string;
  notes_en: string;
}

export interface PublicationItem {
  id: string;
  year: number;
  type: string;
  title: string;
  authors: string;
  venue: string;
  tags: string[];
  pdf: string;
  code: string;
  doi: string;
  bibtex: string;
}

export interface ResourceGroup {
  category: string;
  category_en: string;
  items: {
    title: string;
    title_en: string;
    desc: string;
    desc_en: string;
    url: string;
    internal: boolean;
  }[];
}

export const config = siteConfig;
export const reports = reportsFull as ReportItem[];
export const reportSummaries = reportsList as ReportItem[];
export const members = membersData as MemberItem[];
export const facets = facetsData as {
  years: string[];
  yearMonths: string[];
  tags: string[];
  formats: string[];
  speakers: { id: string; name: string; name_en: string }[];
};
export const schedule = scheduleData as ScheduleItem[];
export const publications = publicationsData as PublicationItem[];
export const resources = resourcesData as ResourceGroup[];

declare const __LAB_OFFLINE__: boolean | undefined;

export const isOfflinePreview =
  typeof __LAB_OFFLINE__ !== 'undefined' && __LAB_OFFLINE__ === true;

export function getBase(): string {
  if (isOfflinePreview) return './';
  let b = siteConfig.base || '/';
  if (!b.startsWith('/')) b = '/' + b;
  if (!b.endsWith('/')) b = b + '/';
  return b;
}

export function withBase(path: string): string {
  const base = getBase();
  const clean = path.replace(/^\/+/, '');
  return `${base}${clean}`;
}
