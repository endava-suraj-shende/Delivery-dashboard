// Records the product tour video shown on the home page.
// Usage (stack must be running on http://localhost:5173):  node scripts/record-tour.mjs
// Output: public/media/product-tour.webm, product-tour-poster.jpg and public/media/shots/*.jpg (home-page showcase)
import { chromium } from '@playwright/test'
import { promises as fs } from 'node:fs'
import path from 'node:path'

const BASE = process.env.TOUR_BASE_URL ?? 'http://localhost:5173'
const OUT_DIR = path.resolve('public/media')
const TMP_DIR = path.resolve('.tour-video')
const ACCOUNT = { email: 'demo.admin@example.com', password: 'Demo-Admin-2026!' }
const SIZE = { width: 1280, height: 720 }
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const SHOTS = path.join(OUT_DIR, 'shots')
const shot = async (page, name) => {
  await caption(page, '')
  await pause(350)
  await page.screenshot({ path: path.join(SHOTS, `${name}.jpg`), type: 'jpeg', quality: 80 })
}

async function caption(page, text) {
  // on-screen caption rendered into the recording so the video explains itself without narration
  await page.evaluate((t) => {
    let el = document.getElementById('tour-caption')
    if (!el) {
      el = document.createElement('div')
      el.id = 'tour-caption'
      Object.assign(el.style, {
        position: 'fixed', left: '50%', bottom: '28px', transform: 'translateX(-50%)', zIndex: '99999', maxWidth: '70vw',
        padding: '12px 18px', borderRadius: '12px', background: 'rgba(11,16,32,0.92)', color: '#fff', fontSize: '17px', lineHeight: '1.4',
        fontFamily: 'system-ui, Segoe UI, sans-serif', boxShadow: '0 10px 30px rgba(0,0,0,0.35)', border: '1px solid rgba(34,211,238,0.5)',
        transition: 'opacity 300ms', opacity: '0',
      })
      document.body.appendChild(el)
    }
    el.textContent = t
    el.style.opacity = t ? '1' : '0'
  }, text)
}

async function smoothScroll(page, to, ms = 1400) {
  await page.evaluate(async ({ to, ms }) => {
    const main = document.querySelector('main') ?? document.scrollingElement
    const from = main.scrollTop
    const start = performance.now()
    await new Promise((res) => {
      const step = (t) => {
        const p = Math.min(1, (t - start) / ms)
        main.scrollTop = from + (to - from) * (1 - Math.pow(1 - p, 3))
        if (p < 1) requestAnimationFrame(step); else res()
      }
      requestAnimationFrame(step)
    })
  }, { to, ms })
}

async function main() {
  await fs.rm(TMP_DIR, { recursive: true, force: true })
  await fs.mkdir(SHOTS, { recursive: true })
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: SIZE, recordVideo: { dir: TMP_DIR, size: SIZE }, colorScheme: 'light', reducedMotion: 'no-preference' })
  const page = await ctx.newPage()

  // 1. home
  await page.goto(`${BASE}/welcome`)
  await page.waitForSelector('text=a date you can defend', { timeout: 60_000 })
  await caption(page, 'AI-powered delivery intelligence for technology-services teams')
  await pause(3500)

  // 2. sign in
  await caption(page, 'Sign in - directors land on the Portfolio, delivery managers on their engagements')
  await page.goto(`${BASE}/welcome?auth=login`)
  const dialog = page.getByRole('dialog', { name: 'Sign in' })
  await dialog.getByPlaceholder('you@endava.com').fill(ACCOUNT.email)
  await dialog.getByPlaceholder('Your password').fill(ACCOUNT.password)
  await pause(600)
  await dialog.getByRole('button', { name: 'Sign in', exact: true }).click()
  await page.waitForSelector('[data-testid="portfolio-page"]', { timeout: 90_000 })
  await page.waitForSelector('[data-testid="portfolio-page"] tbody tr', { timeout: 90_000 })
  await caption(page, 'Portfolio: every engagement on one page with an explainable health score')
  await pause(1500)
  await page.screenshot({ path: path.join(OUT_DIR, 'product-tour-poster.jpg'), type: 'jpeg', quality: 82 })
  await shot(page, 'portfolio')
  await caption(page, 'Portfolio: every engagement on one page with an explainable health score')
  await pause(3000)
  await smoothScroll(page, 700)
  await caption(page, 'Each driver is shown - flow, blockers, timeliness, commitments, budget - so the score is never a black box')
  await pause(4000)

  // 3. engagement
  await smoothScroll(page, 0, 800)
  await caption(page, 'Open an engagement to see its commitments, budget and forecast')
  await page.locator('[data-testid="portfolio-page"] tbody tr').first().click()
  await page.waitForSelector('[data-testid="engagement-page"]', { timeout: 60_000 })
  await page.waitForSelector('[data-testid="engagement-page"] table tbody tr', { timeout: 60_000 })
  await pause(1200)
  await shot(page, 'engagement')
  await caption(page, 'Open an engagement to see its commitments, budget and forecast')
  await pause(2300)
  await caption(page, 'Commitments: epics, releases and sprints with progress, due date and the chance of landing on time')
  await smoothScroll(page, 520)
  await pause(4500)
  await caption(page, 'Client view hides people and internal detail for anything you share outside the team')
  await page.getByRole('button', { name: /Client view/ }).first().click()
  await pause(3000)

  // 4. AI Insights
  await caption(page, 'AI Insights: explained slip-risk, early warnings and recommended actions')
  await page.goto(`${BASE}/intelligence?preset=last_30_days`)
  await page.waitForSelector('[data-testid="daily-briefing"]', { timeout: 90_000 })
  await page.waitForSelector('[data-testid="risk-table"] tbody tr', { timeout: 90_000 })
  await pause(1200)
  await shot(page, 'insights')
  await caption(page, 'AI Insights: explained slip-risk, early warnings and recommended actions')
  await pause(2800)
  await page.getByRole('tab', { name: /Recommended actions/ }).click()
  await caption(page, 'Recommended actions grouped by urgency: do today, this week, when convenient')
  await pause(3500)
  await page.getByRole('tab', { name: /Early warnings/ }).click()
  await caption(page, 'Early warnings compare each weekly series with its own normal - team, person and board')
  await pause(4000)

  // 5. assistant
  await caption(page, 'Ask the AI Assistant on any page - answers are computed by the engine, never invented')
  await page.getByTestId('assistant-launcher').click()
  await page.getByTestId('assistant-panel').getByRole('button', { name: 'Who has the most blocked tickets?' }).click()
  await page.getByTestId('assistant-panel').getByText(/Most blocked tickets|Nobody has blocked/).waitFor({ timeout: 60_000 })
  await pause(1200)
  await shot(page, 'assistant')
  await caption(page, 'Ask the AI Assistant on any page - answers are computed by the engine, never invented')
  await pause(3300)
  await page.keyboard.press('Escape')

  // 6. overview forecast
  await caption(page, 'Delivery narrative and an honest forecast: a likely date and a safe bet, from real throughput')
  await page.goto(`${BASE}/?preset=last_30_days`)
  await page.waitForSelector('[data-testid="forecast-card"]', { timeout: 90_000 })
  await page.waitForSelector('[data-testid="forecast-card"] svg', { timeout: 60_000 })
  await smoothScroll(page, 900)
  await pause(1500)
  await shot(page, 'forecast')
  await caption(page, 'Delivery narrative and an honest forecast: a likely date and a safe bet, from real throughput')
  await pause(3500)
  await caption(page, 'Explore the interactive demo or sign up to connect your first board')
  await pause(2500)
  await caption(page, '')
  await pause(500)

  await ctx.close()
  await browser.close()
  const files = (await fs.readdir(TMP_DIR)).filter((f) => f.endsWith('.webm'))
  if (!files.length) throw new Error('No video produced')
  await fs.copyFile(path.join(TMP_DIR, files[0]), path.join(OUT_DIR, 'product-tour.webm'))
  await fs.rm(TMP_DIR, { recursive: true, force: true })
  const stat = await fs.stat(path.join(OUT_DIR, 'product-tour.webm'))
  console.log(`Recorded public/media/product-tour.webm (${Math.round(stat.size / 1024)} KB) and product-tour-poster.jpg + shots/`)
}

main().catch((e) => { console.error(e); process.exit(1) })
