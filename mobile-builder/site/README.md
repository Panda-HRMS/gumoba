# Gumoba landing page

One static page, no build step.

1. Push the repository to GitHub.
2. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.

The workflow in `.github/workflows/pages.yml` publishes this folder whenever something in `site/` changes on `main`. You can also run it by hand from the **Actions** tab.
