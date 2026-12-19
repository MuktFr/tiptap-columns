# tiptap-columns

Columns for [TipTap 3](https://tiptap.dev): a group holds any number of columns, and each column holds any block content, including another group.

- A column can have a size, in `%`, `px`, `em`, `rem` or `vw`. Columns without a size share the room left.
- A group decides what happens when space runs out: stack the columns, wrap them one by one, or keep them side by side.
- Class and CSS variable names are options, so the editor can produce the HTML your site already styles.
- Plain JavaScript modules, without a build step.

## Install

```sh
npm install tiptap-columns
```

`@tiptap/core` and `@tiptap/pm` are peer dependencies: the library uses the same instances as your editor.

## Use

```js
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { Columns, Column, ColumnInsertButton } from 'tiptap-columns';
import 'tiptap-columns/styles/columns.css';

new Editor({
	element: document.querySelector('#editor'),
	extensions: [StarterKit, Columns, Column, ColumnInsertButton],
});
```

`ColumnInsertButton` is optional. It shows a "+" between two columns on hover, to insert a column there.

The stylesheet is optional too. It lays out the columns on your site and in the editor, and shows which column holds the cursor.

## Content

| Node | Content | Attribute |
|---|---|---|
| `columns` | `column+` | `whenNarrow`: `'stack'` (default), `'wrap'` or `'keep'` |
| `column` | `block+` | `width`: a number and a unit such as `'30%'`, or `null` |

A column is isolated, like a table cell: Backspace at its start never merges it with the previous one, and Enter never splits it.

When the editor reads HTML, content placed directly in a group goes into a column without size, and a column outside a group becomes a group of one column.

## HTML

```html
<div class="tiptap-columns tiptap-columns_wrap" style="--tiptap-columns-count: 2;">
	<div class="tiptap-columns__column tiptap-columns__column_sized" style="--tiptap-columns-width: calc((100% - var(--tiptap-columns-gap) * (var(--tiptap-columns-count) - 1)) * 0.3);">…</div>
	<div class="tiptap-columns__column">…</div>
</div>
```

A size in `%` applies to the width of the group minus its gaps. Two columns of 50% then fill the group exactly. Sizes in other units are used as they are.

The group always needs `--tiptap-columns-gap` to compute sizes in `%`. The stylesheet sets it to `2em` on the group.

## Options

`Columns` and `Column` take the same options. Give both the same values.

| Option | Default | Role |
|---|---|---|
| `classNames` | see below | class names, merged with the defaults |
| `cssVariables` | see below | CSS variable names, merged with the defaults |
| `HTMLAttributes` | `{}` | extra attributes for the element |

| `classNames` key | Default | Set on |
|---|---|---|
| `columns` | `tiptap-columns` | a group |
| `column` | `tiptap-columns__column` | a column |
| `wrap` | `tiptap-columns_wrap` | a group with `whenNarrow: 'wrap'` |
| `notStacked` | `tiptap-columns_not-stacked` | a group with `whenNarrow: 'keep'` |
| `sized` | `tiptap-columns__column_sized` | a column with a size |
| `activeColumns` | `tiptap-columns_active` | the group holding the cursor, in the editor only |
| `activeColumn` | `tiptap-columns__column_active` | the column holding the cursor, in the editor only |

| `cssVariables` key | Default | Role |
|---|---|---|
| `width` | `--tiptap-columns-width` | size of a column |
| `count` | `--tiptap-columns-count` | number of columns of a group |
| `gap` | `--tiptap-columns-gap` | gap between columns |

```js
const classNames = { columns: 'my-columns', column: 'my-columns__column' };
Columns.configure({ classNames });
Column.configure({ classNames });
```

If you change the names, copy the stylesheet and rename them there too.

`ColumnInsertButton` takes:

| Option | Default |
|---|---|
| `className` | `tiptap-columns__insert-button` |
| `labels.insertColumn` | `Insert a column` |

The button is empty: its label is in `aria-label` and `title`, and the stylesheet draws the "+" as its background. To show an icon instead, replace `background` in your own CSS, or add the class of an icon font to `className`:

```css
.tiptap-columns__insert-button {
	border: 0;
	background: url(plus.svg) center / contain no-repeat;
}
```

## Commands

The commands for a column act on the column holding the cursor, or on the column at `pos`. The commands for a group do the same with the nearest group. The word "remove" keeps the content and "delete" deletes it.

| Command | Action |
|---|---|
| `insertColumns({ count = 2 })` | Insert a group of equal columns, cursor in the first one. Selected blocks go into the first column. |
| `removeColumns({ pos })` | Remove the group, and keep the content of every column, in order. |
| `deleteColumns({ pos })` | Delete the group and its content. |
| `appendColumn({ pos })` | Add a column at the end of the group. |
| `setColumnsWhenNarrow(value, { pos })` | Set `whenNarrow`. |
| `insertColumnBefore({ pos })` | Add a column before. |
| `insertColumnAfter({ pos })` | Add a column after. |
| `moveColumnBefore({ pos })` | Swap the column with the one before. |
| `moveColumnAfter({ pos })` | Swap the column with the one after. |
| `deleteColumnBlock({ pos })` | Delete the column and its content. Deleting the only column deletes the group. |
| `setColumnWidth(width, { pos })` | Set the size. An empty value or `null` removes it. A malformed value is refused. |

A new column has no size, and the other columns keep theirs.

The texts of an interface should say "before" and "after", not "left" and "right": columns may be stacked.

`deleteColumnBlock` is not called `deleteColumn`, because the TipTap table extension already uses that name.

## Keyboard

- Enter twice at the end of the last column leaves the group.
- A first Mod-a selects the content of the column, the next one the enclosing column, then the whole document.

## Tests

```sh
bun install
bun test
```

## Credits

The Mod-a behaviour follows the columns of the [react-email](https://github.com/resend/react-email) editor. The commands were designed after reading the grid of [Filament](https://github.com/filamentphp/filament). Both are under the MIT license.

## License

MIT

## AI usage

[Dalia](https://daliascale.org) level D3, guided creation: the specifications and design choices are all human, the code was written with an AI taking and adapting code made by humans in existing libs.
