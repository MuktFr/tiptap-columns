import { describe, test, expect } from 'bun:test';
import {
	createEditor, p, column, columns, content, setCursor, posOf,
} from './helpers.js';

// Sends the key to ProseMirror, and tells whether an extension handled it.
// An unhandled key is left to the browser, which happy-dom does not imitate.
const press = (editor, key) => {
	const modifiers = key.split('-');
	const event = new KeyboardEvent('keydown', { key: modifiers.pop(), ctrlKey: modifiers.includes('Mod'), cancelable: true });
	return editor.view.someProp('handleKeyDown', (handler) => handler(editor.view, event)) ?? false;
};

describe('isolated columns', () => {
	test('Backspace at the start of a column does not merge it with the previous one', () => {
		const editor = createEditor([columns({}, column({}, p('one')), column({}, p('two')))]);
		setCursor(editor, 'two');
		press(editor, 'Backspace');
		expect(content(editor)).toEqual([columns({}, column({}, p('one')), column({}, p('two')))]);
	});

	test('Enter twice in the middle of a column does not split it', () => {
		const editor = createEditor([columns({}, column({}, p('onetwo')), column({}, p('three')))]);
		setCursor(editor, 'onetwo', 3);
		press(editor, 'Enter');
		press(editor, 'Enter');
		expect(content(editor)[0].content).toHaveLength(2);
		expect(content(editor)[0].content[0]).toEqual(column({}, p('one'), p(), p('two')));
	});
});

describe('Enter twice at the end of the last column', () => {
	test('leaves the group', () => {
		const editor = createEditor([columns({}, column({}, p('one')), column({}, p('two'))), p('after')]);
		setCursor(editor, 'two', 3);
		press(editor, 'Enter');
		press(editor, 'Enter');
		expect(content(editor)).toEqual([
			columns({}, column({}, p('one')), column({}, p('two'))),
			p(),
			p('after'),
		]);
		expect(editor.state.selection.$from.depth).toBe(1);
		editor.commands.insertContent('x');
		expect(content(editor)[1]).toEqual(p('x'));
	});

	test('stays in a column that is not the last one', () => {
		const editor = createEditor([columns({}, column({}, p('one')), column({}, p('two')))]);
		setCursor(editor, 'one', 3);
		press(editor, 'Enter');
		press(editor, 'Enter');
		expect(content(editor)[0].content[0]).toEqual(column({}, p('one'), p(), p()));
	});

	test('a first Enter in an empty last column stays inside', () => {
		const editor = createEditor([columns({}, column({}, p('one')), column({}, p()))]);
		editor.commands.setTextSelection(editor.state.doc.content.size - 3);
		press(editor, 'Enter');
		expect(content(editor)[0].content[1]).toEqual(column({}, p(), p()));
	});

	test('in a nested group, leaves only the inner group', () => {
		const editor = createEditor([columns({}, column({}, columns({}, column({}, p('inner')))))]);
		setCursor(editor, 'inner', 5);
		press(editor, 'Enter');
		press(editor, 'Enter');
		expect(content(editor)).toEqual([
			columns({}, column({}, columns({}, column({}, p('inner'))), p())),
		]);
	});
});

describe('Mod-a', () => {
	const selected = (editor) => editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, '|');

	test('first selects the column, then the whole document', () => {
		const editor = createEditor([p('before'), columns({}, column({}, p('one'), p('more')), column({}, p('two')))]);
		setCursor(editor, 'one', 1);
		press(editor, 'Mod-a');
		expect(editor.state.selection.from).toBe(posOf(editor, 'one'));
		expect(editor.state.selection.to).toBe(posOf(editor, 'more', 4));

		press(editor, 'Mod-a');
		expect(selected(editor)).toBe('before|one|more|two');
	});

	test('in a nested group, widens one column at a time', () => {
		const editor = createEditor([p('before'), columns({}, column({}, p('outer'), columns({}, column({}, p('inner')))))]);
		setCursor(editor, 'inner', 1);
		press(editor, 'Mod-a');
		expect(selected(editor)).toBe('inner');
		press(editor, 'Mod-a');
		expect(selected(editor)).toBe('outer|inner');
		press(editor, 'Mod-a');
		expect(selected(editor)).toBe('before|outer|inner');
	});

	test('outside a group, selects the whole document', () => {
		const editor = createEditor([p('before'), columns({}, column({}, p('one')))]);
		setCursor(editor, 'before', 1);
		press(editor, 'Mod-a');
		expect(selected(editor)).toBe('before|one');
	});
});
