# What Should I Cook Tonight?

A tiny static web app that suggests a recipe based on ingredients you already have at home. No backend, no build tools — just HTML, CSS, and JavaScript, calling the Anthropic API directly from the browser.

## How it works

1. Type in the ingredients you have (comma-separated or one at a time).
2. Optionally set a dietary preference and how much time you have.
3. Click "What should I cook?" — the app sends your ingredients to Claude and gets back one simple recipe you can make tonight, including which ingredients you already have and which (if any) you'd still need.

## Running it locally

No install needed. Just open `index.html` in a browser, or serve the folder with any static file server, e.g.:

```
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## API key

The first time you open the app, it will ask for an Anthropic API key (get one at https://console.anthropic.com). The key is stored only in your browser's `localStorage` — it is never sent anywhere except directly to Anthropic's API, and it never touches this repo or any server.

## Deploying

This app is a static site, so it deploys as-is to Vercel, Netlify, GitHub Pages, or similar with zero configuration.
