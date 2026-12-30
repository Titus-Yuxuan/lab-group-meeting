# How to Submit a Report

All group meeting reports are submitted through **GitHub Pull Requests (PRs)**. Choose the workflow that suits you best:

## Option 1: Web Upload (No Git Needed)

1. Navigate to `reports/YYYY/YYYY-MM/` in the GitHub repository.
2. Create a folder named `YYYY-MM-DD-Speaker-Topic` (e.g. `2026-12-30-WangWu-Benchmark-Demo`).
3. Click `Add file → Upload files` and drag in any combination of `.pdf`, `.pptx`, `.docx`, `.md`, `.html`, or images.
4. At the bottom, choose **Create a new branch for this commit and start a pull request**.
5. Wait for the automated PR check to pass, then an admin merges it. The site updates automatically within ~1–2 minutes.

## Option 2: Local Git PR

```bash
git checkout main && git pull origin main
git checkout -b report/2026-12-30-wangwu
mkdir -p "reports/2026/2026-12/2026-12-30-WangWu-Demo"
cp ~/slides.pptx "reports/2026/2026-12/2026-12-30-WangWu-Demo/"
npm run validate:all
git add reports/
git commit -m "report: 2026-12-30 WangWu Demo"
git push -u origin report/2026-12-30-wangwu
```

Open a Pull Request on GitHub afterwards.
