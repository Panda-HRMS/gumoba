# Gumoba landing page

One static page, no build step.

1. Replace `YOUR_GITHUB` in `index.html` with your GitHub user or organization.
2. Push the repository to GitHub.
3. In the repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.

The workflow in `.github/workflows/pages.yml` publishes this folder whenever something in `site/` changes on `main`. You can also run it by hand from the **Actions** tab.
