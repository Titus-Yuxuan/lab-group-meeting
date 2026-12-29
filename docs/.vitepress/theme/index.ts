import type { Theme } from 'vitepress';
import './liquid-glass.css';

import GlassShell from './glass/GlassShell.vue';
import HomeView from './components/HomeView.vue';
import ReportsExplorer from './components/ReportsExplorer.vue';
import ReportDetail from './components/ReportDetail.vue';
import FilePreviewer from './components/FilePreviewer.vue';
import MembersView from './components/MembersView.vue';
import MemberDetail from './components/MemberDetail.vue';
import ScheduleView from './components/ScheduleView.vue';
import PublicationsView from './components/PublicationsView.vue';
import ResourcesView from './components/ResourcesView.vue';

export default {
  Layout: GlassShell,
  enhanceApp({ app }) {
    app.component('HomeView', HomeView);
    app.component('ReportsExplorer', ReportsExplorer);
    app.component('ReportDetail', ReportDetail);
    app.component('FilePreviewer', FilePreviewer);
    app.component('MembersView', MembersView);
    app.component('MemberDetail', MemberDetail);
    app.component('ScheduleView', ScheduleView);
    app.component('PublicationsView', PublicationsView);
    app.component('ResourcesView', ResourcesView);
  },
} satisfies Theme;
