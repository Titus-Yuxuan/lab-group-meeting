# Naming & Templates

Place each report inside `reports/YYYY/YYYY-MM/YYYY-MM-DD-Speaker-Topic/`.

- **Optional `meta.json`**: add `title`, `title_en`, `speaker`, `speakerId`, `date`, `tags`, `summary`, `summary_en`, and `links`.
- **Fallback**: if `meta.json` is omitted, date, speaker, and title are parsed automatically from the folder name.
- **File size limits**: warning at **25 MB**, hard block at **50 MB** per file.
<script setup>
import { withBase } from 'vitepress'
</script>

- **Templates**:
  - <a :href="withBase('/templates/meta.json')" download="meta.json">Download meta.json template</a>
  - <a :href="withBase('/templates/notes.md')" download="notes.md">Download notes.md template</a>
