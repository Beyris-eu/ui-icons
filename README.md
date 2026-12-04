# UI Icons

Pick icons from any icon pack in fields, menus, CKEditor 5 and components.\
UI Icons builds on the Drupal core [Icon API](https://www.drupal.org/docs/develop/drupal-apis/icon-api), where any module or theme declares icon packs in YAML.\
It adds the user interface to pick an icon and its settings, and integrations with Drupal site building tools.

After installing this module, check our [repository of examples](https://gitlab.com/ui-icons/ui-icons-example) to include existing icon pack providers.

## Integrations

Once discovered from the icon packs, icons can be used:

- in a **Field**, with its own widget and formatter, and optional icon
  settings per value.
- in **Link fields**, with a widget and a formatter, and support for Link
  Attributes and Linkit.
- in **Menu links**, with a configurable selector and allowed icon packs.
- in **CKEditor 5** and a **text filter**, to add icons in rich text, with or
  without a span wrapper.
- as a **Media** source.
- in **UI Patterns 2** components, as an icon prop.
- in **Drupal Canvas**.

Icons are picked with an autocomplete, a modal grid from the UI Icons Picker
submodule, or an in-place popover with groups from the UI Icons Popover
submodule. When enabled, the popover is the default selector in UI Patterns.\
Icon packs can also come from a web font, with the UI Icons Web fonts
submodule.

Feel free [to propose](https://git.drupalcode.org/project/ui_icons/-/work_items)
other integrations.

## Icons library

The **UI Icons Library** sub-module generates an icons library page, rendered
with the front theme, to be used as documentation for content editors or as a
showcase for business and clients.

## Showcases

This module does not include third-party icons but makes it **very simple to
add existing icons** from any provider or your own, and mix them together!

Examples in contrib space:

<table border="0">
<tr>
<td><a href="https://www.drupal.org/project/ui_suite_bootstrap">Bootstrap 5</a></td>
<td><a href="https://www.drupal.org/project/ui_suite_dsfr">DSFR (French Gov)</a></td>
<td><a href="https://www.drupal.org/project/ui_suite_uswds">USWDS (US Gov)</a></td>
</tr>
<tr>
<td><img src="https://www.drupal.org/files/bootstrap_1.png" /></td>
<td><img src="https://www.drupal.org/files/dsfr.png" /></td>
<td><img src="https://www.drupal.org/files/uswds.png" /></td>
</tr>
<tr>
<td><a href="https://git.drupalcode.org/project/ui_suite_bootstrap/-/blob/5.2.x/ui_suite_bootstrap.icons.yml">1 pack</a></td>
<td><a href="https://git.drupalcode.org/project/ui_suite_dsfr/-/blob/1.1.x/ui_suite_dsfr.icons.yml">3 packs</a></td>
<td><a href="https://git.drupalcode.org/project/ui_suite_uswds/-/blob/4.1.x/ui_suite_uswds.icons.yml">1 pack</a></td>
</tr>
<tr>
<td><a href="https://www.drupal.org/project/ui_suite_daisyui">DaisyUI</a></td>
<td></td>
<td></td>
</tr>
<tr>
<td><img src="https://www.drupal.org/files/daisyui_0.png" /></td>
<td></td>
<td></td>
</tr>
<tr>
<td><a href="https://git.drupalcode.org/project/ui_suite_daisyui/-/blob/5.0.x/ui_suite_daisyui.icons.yml">4 packs</a></td>
<td></td>
<td></td>
</tr>
</table>

Our [examples repository](https://gitlab.com/ui-icons/ui-icons-example) has
ready-made configurations for 18 popular icon sets, such as Bootstrap Icons,
Font Awesome, Heroicons, Lucide, Material Symbols and Tabler.

## Drupal core

We are willing to push part of this module to Drupal core, The Icon API was a
first step, next step:

- [Add form element(s) for Icon API](https://www.drupal.org/project/drupal/issues/3528969)

Feel free to contact me if you're willing to help.

## Incompatibility

- UI Icons for CKEditor 5 is not compatible with the
  [ckeditor5_icons module](https://www.drupal.org/project/ckeditor5_icons)

## UI Suite

UI Icons works on its own, and is part of
[UI Suite](https://www.drupal.org/project/ui_suite), a set of modules to
implement design systems in Drupal.

<!-- project-page-end -->

## Installation

Install as you would normally install a contributed Drupal module.
See: [Installing Modules](https://www.drupal.org/docs/extending-drupal/installing-modules) for further information.

## Documentation

See [online documentation](https://project.pages.drupalcode.org/ui_icons) or local [docs/index.md](./docs/index.md).

## Maintainers

Current maintainers:

- Jean Valverde - [mogtofu33](https://www.drupal.org/u/mogtofu33)
- Pierre Dureau - [pdureau](https://www.drupal.org/user/1903334)

Supporting organizations:

- [Beyris](https://www.drupal.org/beyris)
