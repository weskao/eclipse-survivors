---
description: Verify and publish a versioned Eclipse Survivors release from main
argument-hint: "[-y|--yes]"
---

# Release Eclipse Survivors

Follow the version, changelog, verification and approval steps in
[`docs/release-process.md`](../../docs/release-process.md). Confirm that the approved release
commit is on `origin/main` before dispatching.

Before publishing, call `AskUserQuestion` to select the production platform. Present these
options in order. With `-y` or `--yes`, select Vercel.

1. **Vercel (Recommended)** — `make publish-vercel PUBLISH_RELEASE=true`
2. **GitHub Pages** — `make publish-github PUBLISH_RELEASE=true`
3. **Netlify** — `gh workflow run release.yml --ref main -f platform=netlify -f publish_release=true`

Run the selected command once. Watch its run on the approved SHA through deployment smoke
checks, GitHub Release creation, and the back-merge to `develop`. Report the version, selected
platform, production URL, GitHub Release, and actual CI results.
