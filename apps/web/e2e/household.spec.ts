import AxeBuilder from '@axe-core/playwright'
import { type Browser, expect, type Page, test } from '@playwright/test'
import { totp } from './totp'

test.describe.configure({ mode: 'serial' })

const password = 'correct horse battery'
const shots = process.env.SHOTS
const phone = { viewport: { width: 375, height: 812 }, hasTouch: true, deviceScaleFactor: 2 }
const laptop = { viewport: { width: 1366, height: 768 }, deviceScaleFactor: 2 }

/** Accessibility in both themes, and no sideways scrolling. */
async function check(page: Page, name: string) {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect
      .soft(
        violations.map(
          (v) => `${name}/${colorScheme}: ${v.id} ${v.nodes[0]?.html} ${v.nodes[0]?.any[0]?.message}`,
        ),
      )
      .toEqual([])
    if (shots) await page.screenshot({ path: `${shots}/${name}-${colorScheme}.png` })
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect.soft(overflow, `${name} scrolls sideways`).toBeLessThanOrEqual(0)
}

async function newPerson(browser: Browser, device: object) {
  const context = await browser.newContext({ ...device, permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await context.newPage()
  page.on('pageerror', (e) => expect.soft(e.message, 'page error').toBe(''))
  return page
}
async function signUp(page: Page, name: string) {
  await page.getByLabel('Your name').fill(name)
  await page.getByLabel('Email').fill(`${name.toLowerCase()}@example.test`)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Create account' }).click()
}
async function signIn(page: Page, name: string) {
  await page.goto('/sign-in')
  await page.getByLabel('Email').fill(`${name.toLowerCase()}@example.test`)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
}

let asha: Page
let ravi: Page
let link = ''

test('the first person creates a household', async ({ browser }) => {
  asha = await newPerson(browser, laptop)
  await asha.goto('/family')
  await expect(asha.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await check(asha, 'sign-in')
  await asha.getByRole('link', { name: 'Create an account' }).click()
  await asha.getByRole('button', { name: 'Create account' }).click()
  await expect(asha.getByLabel('Your name')).toBeFocused()
  await expect(asha.getByText('Enter a valid email address.')).toBeVisible()
  await check(asha, 'sign-up-errors')
  await signUp(asha, 'Asha')
  await expect(asha.getByRole('heading', { name: 'Set up your household' })).toBeVisible()
  await check(asha, 'setup')
  await asha.getByLabel('Household name').fill('The Rao family')
  await asha.getByRole('button', { name: 'Create household' }).click()
  await expect(asha.getByRole('heading', { name: 'Home' })).toBeVisible()
  await expect(asha.getByText('Invite your family')).toBeVisible()
  await check(asha, 'home')
})

test('she invites someone with a private link', async () => {
  await asha.getByRole('link', { name: 'Invite' }).click()
  await asha.getByRole('button', { name: 'Invite' }).click()
  await check(asha, 'invite')
  await asha.getByLabel('Their name').fill('Ravi')
  await asha.getByRole('button', { name: 'Create link' }).click()
  await asha.getByRole('button', { name: 'Copy link' }).click()
  await expect(asha.getByRole('button', { name: 'Copied' })).toBeVisible()
  link = await asha.evaluate(() => navigator.clipboard.readText())
  expect(link).toMatch(/\/join#[\w-]{43}$/)
  await asha.keyboard.press('Escape')
  await expect(asha.getByRole('dialog')).toHaveCount(0)
  await expect(asha.getByText('Waiting to join')).toBeVisible()
})

test('he joins from his phone', async ({ browser }) => {
  ravi = await newPerson(browser, phone)
  await ravi.goto(link)
  await expect(ravi.getByRole('heading', { name: "You've been invited" })).toBeVisible()
  expect(ravi.url()).not.toContain('#')
  await ravi.getByRole('link', { name: 'Create an account' }).click()
  await signUp(ravi, 'Ravi')
  await expect(ravi.getByRole('heading', { name: 'Join The Rao family' })).toBeVisible()
  await expect(ravi.getByText('Asha invited you.')).toBeVisible()
  await check(ravi, 'join-phone')
  await ravi.getByRole('button', { name: 'Join' }).click()
  await expect(ravi.getByRole('heading', { name: 'Home' })).toBeVisible()
  await check(ravi, 'home-phone')
  await ravi.getByRole('link', { name: 'Family' }).click()
  await expect(ravi.getByText('Ravi (you)')).toBeVisible()
  await expect(ravi.getByRole('button', { name: 'Invite' })).toHaveCount(0)
  await check(ravi, 'family-phone')
})

test('a stranger gets nowhere, even with the used link', async ({ browser }) => {
  const mallory = await newPerson(browser, phone)
  await mallory.goto(link)
  await mallory.getByRole('link', { name: 'Create an account' }).click()
  await signUp(mallory, 'Mallory')
  await expect(mallory.getByRole('heading', { name: "This invitation can't be used" })).toBeVisible()
  await mallory.getByRole('button', { name: 'Continue' }).click()
  await mallory.getByLabel('Household name').fill('Mine')
  await mallory.getByRole('button', { name: 'Create household' }).click()
  await expect(mallory.getByRole('alert')).toContainText('already belongs to a family')
  await mallory.context().close()
})

test('two-step sign-in protects his account', async () => {
  await ravi.getByRole('link', { name: 'Settings' }).click()
  await ravi.getByRole('button', { name: 'Turn on' }).click()
  await ravi.getByText("Can't scan?").click()
  await check(ravi, 'mfa-phone')
  const secret = await ravi.getByTestId('totp-secret').innerText()
  await ravi.getByLabel('6-digit code').fill('000000')
  await ravi.getByRole('dialog').getByRole('button', { name: 'Turn on' }).click()
  await expect(ravi.getByRole('alert')).toContainText('did not work')
  await ravi.getByLabel('6-digit code').fill(totp(secret))
  await ravi.getByRole('dialog').getByRole('button', { name: 'Turn on' }).click()
  await expect(ravi.getByText('Add a second device')).toBeVisible()
  await check(ravi, 'settings-phone')

  await ravi.getByRole('button', { name: 'Sign out', exact: true }).click()
  await signIn(ravi, 'Ravi')
  await expect(ravi.getByRole('heading', { name: 'Enter your code' })).toBeVisible()
  await ravi.goto('/family')
  await expect(ravi.getByRole('heading', { name: 'Enter your code' })).toBeVisible()
  await ravi.getByLabel('6-digit code').fill(totp(secret, Date.now() + 30_000))
  await ravi.getByRole('button', { name: 'Verify' }).click()
  await expect(ravi.getByText('Ravi (you)')).toBeVisible()
})

test('roles change, and removal takes effect', async () => {
  await asha.reload()
  await check(asha, 'family')
  await asha.getByRole('button', { name: 'Manage Ravi' }).click()
  await asha.getByLabel('Role').selectOption('admin')
  await asha.getByRole('button', { name: 'Save role' }).click()
  await expect(asha.getByText('Ravi is now: Administrator.')).toBeVisible()
  await ravi.reload()
  await expect(ravi.getByRole('button', { name: 'Invite' })).toBeVisible()

  await asha.getByRole('button', { name: 'Manage Ravi' }).click()
  await asha.getByRole('button', { name: 'Remove from household…' }).click()
  await check(asha, 'remove')
  await asha.getByRole('button', { name: 'Remove Ravi' }).click()
  await expect(asha.getByText('Ravi was removed.')).toBeVisible()
  await ravi.reload()
  await expect(ravi.getByRole('heading', { name: 'Set up your household' })).toBeVisible()
})

test('household details can be changed later', async () => {
  await asha.getByRole('link', { name: 'Settings' }).click()
  await asha.getByRole('button', { name: 'Edit household' }).click()
  await asha.getByLabel('Household name').fill('Rao house')
  await asha.getByLabel('Time zone').selectOption('Asia/Kolkata')
  await asha.getByRole('button', { name: 'Save' }).click()
  await expect(asha.getByRole('dialog')).toHaveCount(0)
  await asha.reload()
  await expect(asha.getByText('INR · Asia/Kolkata')).toBeVisible()
  await expect(asha.getByRole('navigation')).toContainText('Rao house')
})

test('a forgotten password can be reset', async ({ request }) => {
  await asha.getByRole('link', { name: 'Settings' }).click()
  await asha.getByRole('button', { name: 'Sign out', exact: true }).click()
  await asha.getByRole('link', { name: 'Forgot password?' }).click()
  await asha.getByLabel('Email').fill('asha@example.test')
  await asha.getByRole('button', { name: 'Send reset link' }).click()
  await expect(asha.getByText('Check your email')).toBeVisible()
  let url = ''
  await expect(async () => {
    const mail = await (await request.get('http://127.0.0.1:54324/api/v1/message/latest')).json()
    url = mail.Text.match(/https?:\/\/\S+verify\S+/)[0].replace(/[)\]]+$/, '')
  }).toPass()
  await asha.goto(url)
  await asha.getByLabel('New password').fill('another good password')
  await asha.getByRole('button', { name: 'Save password' }).click()
  await expect(asha.getByRole('heading', { name: 'Home' })).toBeVisible()
})

test('it can be installed and says so when offline', async () => {
  const manifest = await (await asha.request.get('/manifest.webmanifest')).json()
  expect(manifest.display).toBe('standalone')
  await asha.context().setOffline(true)
  await expect(asha.getByText("You're offline.")).toBeVisible()
  await asha.context().setOffline(false)
})
