import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

// Canvas skips a field whose transform returns null and keeps its previous
// value, so a cleared icon must come back as an empty list.

const TRANSFORM = readFileSync(
  join(__dirname, '../../../../modules/ui_icons_canvas/js/ui-icon.transform.js'),
  'utf8',
)

test('A cleared icon is sent to Canvas as empty', { tag: [ '@base' ] }, async ({ page }) => {
  await page.evaluate(`window.Drupal = {}; ${TRANSFORM}`)

  const cleared = await page.evaluate(() =>
    (window as any).Drupal.canvasTransforms.uiIcon([{ value: { icon_id: '' } }]),
  )
  expect(cleared).toEqual([])

  const picked = await page.evaluate(() =>
    (window as any).Drupal.canvasTransforms.uiIcon([{ value: { icon_id: 'test_path:foo' } }]),
  )
  expect(picked).toEqual({ target_id: 'test_path:foo' })
})
