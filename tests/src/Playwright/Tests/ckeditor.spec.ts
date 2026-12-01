import { expect, Locator, Page } from '@playwright/test'
import { test } from '../fixtures/loader'
import { Drupal } from '../objects/Drupal'
import config from '../playwright.config.loader'

// Port of the CKEditor 5 icon plugin FunctionalJavascript coverage: insert an
// icon from the toolbar, then edit it in place from the widget balloon.
// The icon pack, its icons and its settings defaults come from
// tests/modules/ui_icons_test/ui_icons_test.icons.yml.
// @see \Drupal\ui_icons_ckeditor5\Plugin\CKEditor5Plugin\IconPlugin
// @see \Drupal\ui_icons_ckeditor5\Form\IconDialog

const PACK_ID = 'test_path'
const FORMAT_ID = 'test_format'
const BUNDLE_ID = 'page'

type IconSettings = { width: number; height: number; title: string }

/**
 * Create the text format with the icon filter and its CKEditor 5 instance.
 *
 * The format is weighted first so it is the one selected by default in the
 * node form, which is what loads CKEditor 5 with the icon button.
 *
 * @param {Drupal} drupal - The Drupal object.
 * @returns {Promise<void>}
 */
async function createTextFormat (drupal: Drupal): Promise<void> {
  const php = [
    `if (!\\Drupal\\filter\\Entity\\FilterFormat::load('${FORMAT_ID}')) {`,
    `\\Drupal\\filter\\Entity\\FilterFormat::create([`,
    `'format' => '${FORMAT_ID}',`,
    `'name' => 'Test format',`,
    `'weight' => -10,`,
    `'filters' => ['icon_embed' => ['status' => TRUE, 'settings' => ['allowed_icon_pack' => ['${PACK_ID}' => '${PACK_ID}']]]],`,
    `])->save();`,
    `\\Drupal\\editor\\Entity\\Editor::create([`,
    `'editor' => 'ckeditor5',`,
    `'format' => '${FORMAT_ID}',`,
    `'image_upload' => ['status' => FALSE],`,
    `'settings' => ['toolbar' => ['items' => ['icon', 'sourceEditing']], 'plugins' => ['ckeditor5_sourceEditing' => ['allowed_tags' => []]]],`,
    `])->save();`,
    `}`,
  ].join(' ')
  await drupal.drush(`php:eval "${php}"`)
  // Outside the guard above: the format survives the whole worker, so the
  // selector has to be put back for every test or one that switched it
  // decides what the next one gets.
  await setSelectorFormat(drupal, 'icon_autocomplete')
}

/**
 * Point the icon_embed filter at one of the two icon selectors.
 *
 * @param {Drupal} drupal - The Drupal object.
 * @param {string} selector - 'icon_autocomplete' or 'icon_picker'.
 * @returns {Promise<void>}
 */
async function setSelectorFormat (drupal: Drupal, selector: string): Promise<void> {
  // No PHP variables: drush runs through a shell and the double quotes would
  // let it expand them away, which is why every helper here chains instead.
  const php = [
    `\\Drupal::configFactory()->getEditable('filter.format.${FORMAT_ID}')`,
    `->set('filters.icon_embed.settings.selector_format', '${selector}')->save();`,
  ].join(' ')
  await drupal.drush(`php:eval "${php}"`)
}

/**
 * Create the content type with a formatted body field.
 *
 * @param {Drupal} drupal - The Drupal object.
 * @returns {Promise<void>}
 */
async function createContentType (drupal: Drupal): Promise<void> {
  const php = [
    `if (!\\Drupal\\node\\Entity\\NodeType::load('${BUNDLE_ID}')) {`,
    `\\Drupal\\node\\Entity\\NodeType::create(['type' => '${BUNDLE_ID}', 'name' => 'Page'])->save();`,
    `\\Drupal\\field\\Entity\\FieldStorageConfig::create(['field_name' => 'body', 'entity_type' => 'node', 'type' => 'text_long'])->save();`,
    `\\Drupal\\field\\Entity\\FieldConfig::create(['field_name' => 'body', 'entity_type' => 'node', 'bundle' => '${BUNDLE_ID}', 'label' => 'Body'])->save();`,
    `\\Drupal::service('entity_display.repository')->getFormDisplay('node', '${BUNDLE_ID}')->setComponent('body', ['type' => 'text_textarea'])->save();`,
    `\\Drupal::service('entity_display.repository')->getViewDisplay('node', '${BUNDLE_ID}')->setComponent('body', ['label' => 'hidden', 'type' => 'text_default'])->save();`,
    `}`,
  ].join(' ')
  await drupal.drush(`php:eval "${php}"`)
}

/**
 * Open the node form and wait for CKEditor 5 to be ready.
 *
 * @param {Page} page - The Playwright page.
 * @returns {Promise<void>}
 */
async function openEditor (page: Page): Promise<void> {
  await page.goto(config.contentTypeAdd.replace('{bundle}', BUNDLE_ID))
  await expect(page.locator('.ck-editor__editable')).toBeVisible()
  // Ensure that CKEditor 5 is focused, the icon command is enabled only when
  // the selection is inside the editable.
  await page.locator('.ck-content').click()
}

/**
 * Pick an icon in the autocomplete of the (already open) icon dialog.
 *
 * @param {Page} page - The Playwright page.
 * @param {string} iconId - The full icon id (pack_id:icon_id) to select.
 * @param {string} filename - The expected preview filename, used to wait for the ajax refresh.
 * @returns {Promise<void>}
 */
async function autocompleteIcon (page: Page, iconId: string, filename: string): Promise<void> {
  const modal = page.locator('#drupal-modal')

  // The icon has to be picked in the autocomplete results: the element only
  // rebuilds itself, and its extractor settings sub-form, on the ajax bound to
  // the 'autocompleteclose' event.
  await modal.locator('[name="icon[icon_id]"]').fill(iconId)
  // The result list is appended to the body, outside of the modal.
  const results = page.locator('ul.ui-autocomplete li')
  await expect(results).toHaveCount(1)
  await results.first().click()

  // Wait until the autocomplete preview reflects the chosen icon, which means
  // the settings sub-form has been (re)built.
  await expect(modal.locator(`.ui-icons-preview-icon img[src$="${filename}"]`)).toBeVisible()
}

/**
 * Fill the (already open) icon dialog and save it.
 *
 * Works for both the insert and the edit dialog, since they share the same
 * form.
 *
 * @param {Page} page - The Playwright page.
 * @param {string} iconId - The full icon id (pack_id:icon_id) to select.
 * @param {string} filename - The expected preview filename, used to wait for the ajax refresh.
 * @param {IconSettings|null} settings - Extractor settings to fill, or null to keep the defaults.
 * @returns {Promise<void>}
 */
async function fillIconDialogAndSave (page: Page, iconId: string, filename: string, settings: IconSettings | null = null): Promise<void> {
  const modal = page.locator('#drupal-modal')

  await autocompleteIcon(page, iconId, filename)

  if (settings) {
    await modal.locator('.ui-icons-settings-wrapper details summary').click()
    for (const [ key, value ] of Object.entries(settings)) {
      await modal.locator(`[name="icon[icon_settings][${PACK_ID}][${key}]"]`).fill(String(value))
    }
  }

  await page.locator('.ui-dialog-buttonpane').getByRole('button', { name: 'Save' }).click()
  await expect(modal).toBeHidden()
}

/**
 * Read the `<drupal-icon>` elements from the CKEditor 5 data.
 *
 * This is the markup handed over to the text filter, ie. what gets stored.
 *
 * @param {Page} page - The Playwright page.
 * @returns {Promise<{id: string, settings: IconSettings}[]>} The icons found in the editor data.
 */
async function getEditorIcons (page: Page): Promise<{ id: string | null; settings: Record<string, unknown> }[]> {
  return await page.evaluate(() => {
    const editable = document.querySelector('.ck-editor__editable') as any
    const data = editable.ckeditorInstance.getData()
    const dom = new DOMParser().parseFromString(data, 'text/html')
    return [ ...dom.querySelectorAll('drupal-icon') ].map(element => ({
      id: element.getAttribute('data-icon-id'),
      settings: JSON.parse(element.getAttribute('data-icon-settings') || '{}'),
    }))
  })
}

/**
 * Assert the rendered icon markup, from the icon pack template.
 *
 * @param {Locator} icon - Locator on the icon `img` element.
 * @param {string} filename - The expected filename the 'src' ends with.
 * @param {string} iconClass - The expected 'class' attribute.
 * @param {IconSettings} settings - The expected settings printed as attributes.
 * @returns {Promise<void>}
 */
async function expectIcon (icon: Locator, filename: string, iconClass: string, settings: IconSettings): Promise<void> {
  await expect(icon).toHaveAttribute('src', new RegExp(`${filename.replace('.', '\\.')}$`))
  await expect(icon).toHaveAttribute('class', iconClass)
  for (const [ key, value ] of Object.entries(settings)) {
    await expect(icon).toHaveAttribute(key, String(value))
  }
}

/**
 * Pick an icon from the library grid opened over the icon dialog.
 *
 * The flow of picker.spec.ts, kept local because the grid is reached from the
 * preview box of the autocomplete here, not from an icon_picker input.
 *
 * @param {Page} page - The Playwright page.
 * @param {string} iconId - The full icon id (pack_id:icon_id) to select.
 * @returns {Promise<void>}
 */
async function pickIconFromLibrary (page: Page, iconId: string): Promise<void> {
  // Labels start as a spinner and js/icon.preview.js swaps every label in once
  // the preview endpoint answers. Clicking during that pass detaches the node
  // mid-click, so wait for the whole grid to settle first.
  await expect(page.locator('.icon-picker-modal__content img[src*="spinner.svg"]')).toHaveCount(0)
  await page
    .locator(`.icon-picker-modal__content .form-item:has(input[name="icon_full_id"][value="${iconId}"]) label`)
    .click()
  await expect(page.locator('.icon-library-widget-modal')).toBeHidden()
}

test.beforeEach('Setup', async ({ drupal }) => {
  await drupal.installModules([ 'node', 'text', 'ckeditor5', 'ui_icons_ckeditor5', 'ui_icons_picker', 'ui_icons_popover', 'ui_icons_test' ])
  await createTextFormat(drupal)
  await createContentType(drupal)
  await drupal.loginAsAdmin()
})

// The default settings case never opens the settings details: the icon must
// still be rendered with the defaults declared by the icon pack.
const insertCases: { name: string; iconId: string; filename: string; iconClass: string; fillSettings: boolean; settings: IconSettings }[] = [
  {
    name: 'default settings',
    iconId: `${PACK_ID}:foo`,
    filename: 'foo.png',
    iconClass: 'icon icon-foo',
    fillSettings: false,
    settings: { width: 32, height: 33, title: 'Default title' },
  },
  {
    name: 'changed settings',
    iconId: `${PACK_ID}:bar`,
    filename: 'bar.png',
    iconClass: 'icon icon-bar',
    fillSettings: true,
    settings: { width: 98, height: 99, title: 'Test title' },
  },
]

for (const data of insertCases) {
  test(`Insert an icon with ${data.name}`, { tag: [ '@base' ] }, async ({ page, drupal }) => {
    await test.step(`Open the icon dialog from the toolbar`, async () => {
      await openEditor(page)

      const button = page.getByRole('button', { name: 'Insert Icon' })
      await expect(button).toBeEnabled()
      await button.click()

      await expect(page.locator('#drupal-modal')).toBeVisible()
      await expect(page.locator('.ui-dialog:has(#drupal-modal)')).toHaveClass(/\bui-icons-widget-modal\b.*\bui-dialog--narrow\b/)
      await expect(page.locator('[name="icon[icon_id]"]')).toBeVisible()
    })

    await test.step(`Select the icon and save the dialog`, async () => {
      await fillIconDialogAndSave(page, data.iconId, data.filename, data.fillSettings ? data.settings : null)
    })

    await test.step(`The icon is previewed in the editor`, async () => {
      await expectIcon(page.locator('.ck-content .drupal-icon span img'), data.filename, data.iconClass, data.settings)
    })

    await test.step(`The editor data holds the drupal-icon tag`, async () => {
      const icons = await getEditorIcons(page)
      expect(icons).toHaveLength(1)
      expect(icons[0].id).toBe(data.iconId)
      for (const [ key, value ] of Object.entries(data.settings)) {
        // Because of json we lost types.
        expect(String(icons[0].settings[key])).toBe(String(value))
      }
    })

    await test.step(`The saved node renders the icon`, async () => {
      await page.locator('[name="title[0][value]"]').fill('My test content')
      await page.locator('[data-drupal-selector="edit-submit"]').click()
      await drupal.expectMessage('has been created')

      await expectIcon(page.locator('.drupal-icon img'), data.filename, data.iconClass, data.settings)
    })
  })
}

test('Edit an icon in place from the widget toolbar', { tag: [ '@base' ] }, async ({ page }) => {
  const iconId1 = `${PACK_ID}:foo`
  const iconId2 = `${PACK_ID}:bar`
  const initialSettings: IconSettings = { width: 40, height: 41, title: 'Initial title' }
  const updatedSettings: IconSettings = { width: 80, height: 81, title: 'Updated title' }

  await test.step(`Insert an icon with custom settings`, async () => {
    await openEditor(page)
    await page.getByRole('button', { name: 'Insert Icon' }).click()
    await expect(page.locator('#drupal-modal')).toBeVisible()
    await fillIconDialogAndSave(page, iconId1, 'foo.png', initialSettings)

    await expect(page.locator('.ck-content .drupal-icon span img')).toBeVisible()
    expect(await getEditorIcons(page)).toHaveLength(1)
  })

  await test.step(`Open the edit dialog from the widget toolbar`, async () => {
    await page.locator('.ck-widget.drupal-icon').click()
    await expect(page.locator('[aria-label="Icon toolbar"]')).toBeVisible()
    await page.locator('[aria-label="Icon toolbar"]').getByRole('button', { name: 'Edit' }).click()
    await expect(page.locator('#drupal-modal')).toBeVisible()
  })

  await test.step(`The dialog is pre-filled with the existing icon`, async () => {
    await expect(page.locator('[name="icon[icon_id]"]')).toHaveValue(iconId1)

    // Regression guard for the #default_settings keying: they must be keyed by
    // pack id, otherwise the extractor sub-form comes back empty. The fields
    // live inside a collapsed <details>, so read the values without toggling
    // it open.
    for (const [ key, value ] of Object.entries(initialSettings)) {
      await expect(page.locator(`[name="icon[icon_settings][${PACK_ID}][${key}]"]`)).toHaveValue(String(value))
    }
  })

  await test.step(`Change the icon and its settings`, async () => {
    await fillIconDialogAndSave(page, iconId2, 'bar.png', updatedSettings)
  })

  await test.step(`The widget is updated in place, not duplicated`, async () => {
    await expect(page.locator('.ck-content .drupal-icon span img[src$="bar.png"]')).toBeVisible()

    const icons = await getEditorIcons(page)
    expect(icons, 'Editing replaces the icon instead of inserting a new one.').toHaveLength(1)
    expect(icons[0].id).toBe(iconId2)
    for (const [ key, value ] of Object.entries(updatedSettings)) {
      // Because of json we lost types.
      expect(String(icons[0].settings[key])).toBe(String(value))
    }
  })
})

test('Pick an icon from the library opened inside the icon dialog', { tag: [ '@base' ] }, async ({ page, drupal }) => {
  // The popover takes the preview box over from the picker, and the setup
  // installs both.
  await drupal.drush(`php:eval "\\Drupal::service('module_installer')->uninstall(['ui_icons_popover']);"`)
  const iconId = `${PACK_ID}:foo`
  const modal = page.locator('#drupal-modal')

  await test.step(`Open the icon dialog from the toolbar`, async () => {
    await openEditor(page)
    await page.getByRole('button', { name: 'Insert Icon' }).click()

    await expect(modal).toBeVisible()
    await expect(modal.locator('[name="icon[icon_id]"]')).toBeVisible()
  })

  await test.step(`The preview box of the dialog opens the library`, async () => {
    await modal.locator('.ui-icons-preview--picker').click()

    await expect(page.locator('.icon-picker-modal__content')).toBeVisible()
    // The library gets a dialog target of its own. Every modal shares the one
    // #drupal-modal element, so a plain modal here would replace the very form
    // the picked icon has to be written back to.
    await expect(page.locator('#ui-icons-picker-dialog')).toBeVisible()
    await expect(modal.locator('[name="icon[icon_id]"]')).toHaveCount(1)
  })

  await test.step(`Picking writes back to the dialog form`, async () => {
    await pickIconFromLibrary(page, iconId)

    await expect(modal.locator('[name="icon[icon_id]"]')).toHaveValue(iconId)
    // Setting the value triggers `change`, which the element uses to rebuild
    // itself and its settings sub-form through ajax.
    await expect(modal.locator('.ui-icons-preview-icon img[src$="foo.png"]')).toBeVisible()
  })

  await test.step(`Saving the dialog still reaches the editor`, async () => {
    await page.locator('.ui-dialog-buttonpane').getByRole('button', { name: 'Save' }).click()
    await expect(modal).toBeHidden()

    // The regression guard. Core clears Drupal.ckeditor5.saveCallback on any
    // 'dialog:afterclose' reaching the window, the library close included, and
    // js/picker.js puts it back. Without that the form still submits and still
    // returns an 'editorDialogSave' command, the editor simply has nothing
    // left to hand the values to and inserts nothing.
    const icons = await getEditorIcons(page)
    expect(icons, 'Closing the library must not drop the editor save callback.').toHaveLength(1)
    expect(icons[0].id).toBe(iconId)
  })
})


test('Use the icon_picker selector in the icon dialog', { tag: [ '@base' ] }, async ({ page, drupal }) => {
  const iconId = `${PACK_ID}:foo`
  const modal = page.locator('#drupal-modal')

  await setSelectorFormat(drupal, 'icon_picker')

  await test.step(`The dialog input opens the library instead of autocompleting`, async () => {
    await openEditor(page)
    await page.getByRole('button', { name: 'Insert Icon' }).click()
    await expect(modal).toBeVisible()

    const input = modal.locator('input.form-icon-dialog')
    await expect(input).toBeVisible()
    // icon_picker trades the autocomplete away for the grid.
    await expect(input).not.toHaveAttribute('data-autocomplete-path', /./)

    await input.click()
    await expect(page.locator('.icon-picker-modal__content')).toBeVisible()
  })

  await test.step(`Picking writes back to the dialog form`, async () => {
    await pickIconFromLibrary(page, iconId)

    await expect(modal.locator('[name="icon[icon_id]"]')).toHaveValue(iconId)
    await expect(modal.locator('.ui-icons-preview-icon img[src$="foo.png"]')).toBeVisible()
  })

  await test.step(`Saving the dialog inserts the icon in the editor`, async () => {
    await page.locator('.ui-dialog-buttonpane').getByRole('button', { name: 'Save' }).click()
    await expect(modal).toBeHidden()

    const icons = await getEditorIcons(page)
    expect(icons, 'The picker selector must reach the editor like the autocomplete does.').toHaveLength(1)
    expect(icons[0].id).toBe(iconId)
  })
})

test('Use the icon_popover selector in the icon dialog', { tag: [ '@base' ] }, async ({ page, drupal }) => {
  const iconId = `${PACK_ID}:foo`
  const modal = page.locator('#drupal-modal')
  const panel = modal.locator('.ui-icons-popover__panel')

  await setSelectorFormat(drupal, 'icon_popover')

  await test.step('The dialog shows the popover trigger instead of the input', async () => {
    await openEditor(page)
    await page.getByRole('button', { name: 'Insert Icon' }).click()
    await expect(modal).toBeVisible()

    await expect(modal.locator('.ui-icons-popover__trigger')).toBeVisible()
    await expect(modal.locator('[name="icon[icon_id]"]')).toBeHidden()
  })

  await test.step('The panel opens over the dialog, inside the viewport', async () => {
    await modal.locator('.ui-icons-popover__trigger').click()
    await expect(panel).toBeVisible()
    await expect(panel).toBeInViewport()

    // The popover sits in the top layer, so no part of the dialog covers it.
    const onTop = await panel.evaluate((element) => {
      const box = element.getBoundingClientRect()
      return element.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
    })
    expect(onTop).toBe(true)
  })

  await test.step('Escape closes the panel and leaves the dialog open', async () => {
    await page.keyboard.press('Escape')

    await expect(panel).toBeHidden()
    await expect(modal).toBeVisible()
  })

  await test.step('Picking writes back and rebuilds the settings', async () => {
    await modal.locator('.ui-icons-popover__trigger').click()
    await page.keyboard.type('foo')
    await panel.locator(`[role="option"][data-icon-id="${iconId}"]`).click()

    await expect(modal.locator('[name="icon[icon_id]"]')).toHaveValue(iconId)
    await expect(modal.locator('.ui-icons-settings-wrapper details')).toBeVisible()
  })

  await test.step('Saving the dialog inserts the icon in the editor', async () => {
    await page.locator('.ui-dialog-buttonpane').getByRole('button', { name: 'Save' }).click()
    await expect(modal).toBeHidden()

    const icons = await getEditorIcons(page)
    expect(icons, 'The popover selector must reach the editor like the autocomplete does.').toHaveLength(1)
    expect(icons[0].id).toBe(iconId)
  })
})

test('Pick an icon from the popover opened by the autocomplete preview in the icon dialog', { tag: [ '@base' ] }, async ({ page }) => {
  const iconId = `${PACK_ID}:foo`
  const modal = page.locator('#drupal-modal')
  const panel = modal.locator('.ui-icons-popover__panel')
  const preview = modal.getByRole('button', { name: 'Browse icons' })

  await test.step('The dialog keeps the input and offers the preview', async () => {
    await openEditor(page)
    await page.getByRole('button', { name: 'Insert Icon' }).click()
    await expect(modal).toBeVisible()

    await expect(modal.locator('[name="icon[icon_id]"]')).toBeVisible()
    await expect(preview).toBeVisible()
  })

  await test.step('Escape closes the panel and leaves the dialog open', async () => {
    await preview.click()
    await expect(panel).toBeVisible()
    await expect(panel).toBeInViewport()

    await page.keyboard.press('Escape')
    await expect(panel).toBeHidden()
    await expect(modal).toBeVisible()
    await expect(preview).toBeFocused()
  })

  await test.step('Picking writes back and rebuilds the element', async () => {
    await preview.click()
    await page.keyboard.type('foo')
    await panel.locator(`[role="option"][data-icon-id="${iconId}"]`).click()

    await expect(modal.locator('[name="icon[icon_id]"]')).toHaveValue(iconId)
    await expect(modal.locator('.ui-icons-preview-icon img[src$="foo.png"]')).toBeVisible()
    await expect(modal.locator('.ui-icons-settings-wrapper details')).toBeVisible()
    // The rebuild replaces the preview button, the new one takes the focus.
    await expect(preview).toBeFocused()
  })

  await test.step('Saving the dialog inserts the icon in the editor', async () => {
    await page.locator('.ui-dialog-buttonpane').getByRole('button', { name: 'Save' }).click()
    await expect(modal).toBeHidden()

    const icons = await getEditorIcons(page)
    expect(icons).toHaveLength(1)
    expect(icons[0].id).toBe(iconId)
  })
})

// Core sizes a dialog when it opens and only re-clamps it on viewport changes,
// so expanding the settings used to push the buttons below the fixed dialog.
// The test pack settings are short: only a viewport this low overflows.
// The edit dialog opens with the icon already set, so the library is never
// opened: closing it would unbind the dialog resize handlers in core.
for (const selector of [ 'icon_autocomplete', 'icon_picker' ]) {
  test(`The icon dialog stays in the viewport when the ${selector} settings expand`, { tag: [ '@base' ] }, async ({ page, drupal }) => {
    const modal = page.locator('#drupal-modal')
    const save = page.locator('.ui-dialog-buttonpane').getByRole('button', { name: 'Save' })

    await setSelectorFormat(drupal, selector)
    await page.setViewportSize({ width: 1280, height: 360 })

    await test.step(`Open the edit dialog of an existing icon`, async () => {
      await openEditor(page)
      await page.evaluate((iconId) => {
        const editable = document.querySelector('.ck-editor__editable') as any
        editable.ckeditorInstance.setData(`<p><drupal-icon data-icon-id="${iconId}"></drupal-icon></p>`)
      }, `${PACK_ID}:foo`)
      await page.locator('.ck-widget.drupal-icon').click()
      await page.locator('[aria-label="Icon toolbar"]').getByRole('button', { name: 'Edit' }).click()

      await expect(modal.locator('.ui-icons-preview-icon img[src$="foo.png"]')).toBeVisible()
      await expect(save).toBeInViewport({ ratio: 1 })
    })

    await test.step(`Expanding the settings keeps the buttons reachable`, async () => {
      await modal.locator('.ui-icons-settings-wrapper details summary').click()
      await expect(modal.locator(`[name="icon[icon_settings][${PACK_ID}][title]"]`)).toBeVisible()
      await expect(save).toBeInViewport({ ratio: 1 })
    })
  })
}

// Below 600px core opens the dialog without autoResize, the only code turning
// a percentage height into pixels. jQuery UI cannot read one, so a '75%'
// height used to leave the dialog content 0px high.
test('The icon dialog content is not clipped on a narrow viewport', { tag: [ '@base' ] }, async ({ page }) => {
  const modal = page.locator('#drupal-modal')
  const input = modal.locator('[name="icon[icon_id]"]')

  await page.setViewportSize({ width: 360, height: 740 })
  await openEditor(page)
  await page.getByRole('button', { name: 'Insert Icon' }).click()
  await expect(input).toBeVisible()

  const modalBox = (await modal.boundingBox())!
  const inputBox = (await input.boundingBox())!
  expect(inputBox.y).toBeGreaterThanOrEqual(modalBox.y)
  expect(inputBox.y + inputBox.height).toBeLessThanOrEqual(modalBox.y + modalBox.height)
})

// The dialog Save is an ajax submit, a different path from the node form in
// picker.spec.ts. The element's own request is held so Save always lands
// while it is in flight.
test('Save the icon dialog while the element rebuilds keeps the icon', { tag: [ '@base' ] }, async ({ page }) => {
  const iconId = `${PACK_ID}:foo`
  const modal = page.locator('#drupal-modal')

  await openEditor(page)
  await page.getByRole('button', { name: 'Insert Icon' }).click()
  await expect(modal.locator('[name="icon[icon_id]"]')).toBeVisible()

  await page.route(/element_parents=/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000))
    await route.continue().catch(() => {})
  })

  await modal.locator('[name="icon[icon_id]"]').fill(iconId)
  const results = page.locator('ul.ui-autocomplete li')
  await expect(results).toHaveCount(1)
  await results.first().click()
  await page.locator('.ui-dialog-buttonpane').getByRole('button', { name: 'Save' }).click()
  await expect(modal).toBeHidden()

  const icons = await getEditorIcons(page)
  expect(icons).toHaveLength(1)
  expect(icons[0].id).toBe(iconId)
})
