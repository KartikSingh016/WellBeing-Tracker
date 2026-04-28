# WellBeing-Tracker

A beginner-friendly React project for tracking:

- meals and calories
- daily expenses
- personal tasks

It also includes animated summary cards and pie charts so the dashboard feels more alive.

## Run locally

1. Install dependencies:

```bash
npm install
```

2. Start the development server:

```bash
npm run dev
```

3. Open the local URL shown in the terminal. Vite usually starts at `http://localhost:5173`.

## Build for production

```bash
npm run build
```

## Main features

- working add-entry forms for meals, expenses, and tasks
- saved browser storage with safer loading logic
- animated dashboard cards
- pie charts for meal balance and spending categories
- editable daily calorie and expense limits
- USDA calorie estimate button for meals, with manual override before saving
- mobile-friendly layout

## Calorie auto-fill

The meal form can estimate calories from USDA FoodData Central.

- by default, the app uses `DEMO_KEY` for light testing
- for steadier use, create your own free API key at [USDA FoodData Central](https://fdc.nal.usda.gov/api-key-signup/)
- the app stores your key in browser local storage, not in the repository

Important:

- do not hardcode a real API key into the project before publishing
- if you deploy publicly later, a backend or serverless function is safer for private keys

## Upload to GitHub

If this folder is not already a git repository, you can use:

```bash
git init
git add .
git commit -m "Build Life HQ tracker"
```

Then create a new repository on GitHub and connect it:

```bash
git remote add origin YOUR_REPOSITORY_URL
git branch -M main
git push -u origin main
```
