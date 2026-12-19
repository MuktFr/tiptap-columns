import { describe, test, expect } from 'bun:test';
import { TextSelection } from '@tiptap/pm/state';
import {
	createEditor, p, column, columns, content, setCursor, posOf, nodePos, selectNode, cursorText,
} from './helpers.js';

const twoColumns = () => createEditor([
	p('before'),
	columns({}, column({ width: '30%' }, p('one')), column({}, p('two'))),
	p('after'),
]);

const threeColumns = () => createEditor([
	columns({}, column({}, p('one')), column({}, p('two')), column({}, p('three'))),
	p('after'),
]);

describe('insertColumns', () => {
	test('replaces an empty paragraph with two equal columns, cursor in the first', () => {
		const editor = createEditor([p('before'), p(), p('after')]);
		editor.commands.setTextSelection(posOf(editor, 'before', 'before'.length) + 2);
		expect(editor.commands.insertColumns()).toBe(true);
		expect(content(editor)).toEqual([
			p('before'),
			columns({}, column({}, p()), column({}, p())),
			p('after'),
		]);
		expect(editor.state.selection.$from.node(-1).type.name).toBe('column');
		expect(editor.state.selection.$from.index(-2)).toBe(0);
	});

	test('takes a number of columns', () => {
		const editor = createEditor([p()]);
		editor.commands.insertColumns({ count: 3 });
		expect(content(editor)).toEqual([columns({}, column({}, p()), column({}, p()), column({}, p()))]);
	});

	test('puts the selected blocks in the first column', () => {
		const editor = createEditor([p('before'), p('first'), p('second'), p('after')]);
		editor.view.dispatch(editor.state.tr.setSelection(
			TextSelection.create(editor.state.doc, posOf(editor, 'first', 2), posOf(editor, 'second', 3)),
		));
		editor.commands.insertColumns();
		expect(content(editor)).toEqual([
			p('before'),
			columns({}, column({}, p('first'), p('second')), column({}, p())),
			p('after'),
		]);
		expect(editor.state.doc.textBetween(editor.state.selection.from, editor.state.selection.to, '|')).toBe('rst|sec');
	});

	test('at the end or the start of a paragraph, keeps it whole', () => {
		const editor = createEditor([p('hello')]);
		setCursor(editor, 'hello', 5);
		editor.commands.insertColumns();
		expect(content(editor)).toEqual([p('hello'), columns({}, column({}, p()), column({}, p()))]);

		setCursor(editor, 'hello');
		editor.commands.insertColumns();
		expect(content(editor)[0].type).toBe('columns');
		expect(content(editor)[1]).toEqual(p('hello'));
	});

	test('in the middle of a paragraph, splits it', () => {
		const editor = createEditor([p('hello')]);
		setCursor(editor, 'hello', 2);
		editor.commands.insertColumns();
		expect(content(editor)).toEqual([
			p('he'),
			columns({}, column({}, p()), column({}, p())),
			p('llo'),
		]);
		expect(editor.state.selection.$from.index(-2)).toBe(0);
	});

	test('inside a column, nests a group', () => {
		const editor = createEditor([columns({}, column({}, p('one'), p()))]);
		editor.commands.setTextSelection(posOf(editor, 'one', 'one'.length) + 2);
		editor.commands.insertColumns();
		expect(content(editor)).toEqual([
			columns({}, column({}, p('one'), columns({}, column({}, p()), column({}, p())))),
		]);
	});
});

describe('removeColumns', () => {
	test('keeps the content of every column, in order', () => {
		const editor = twoColumns();
		setCursor(editor, 'two', 1);
		expect(editor.commands.removeColumns()).toBe(true);
		expect(content(editor)).toEqual([p('before'), p('one'), p('two'), p('after')]);
		expect(cursorText(editor)).toBe('two');
		expect(editor.state.selection.$from.parentOffset).toBe(1);
	});

	test('can target a group by its position', () => {
		const editor = twoColumns();
		setCursor(editor, 'before');
		expect(editor.commands.removeColumns({ pos: nodePos(editor, 'columns') })).toBe(true);
		expect(content(editor)).toEqual([p('before'), p('one'), p('two'), p('after')]);
	});

	test('works on a selected group', () => {
		const editor = twoColumns();
		selectNode(editor, nodePos(editor, 'columns'));
		expect(editor.commands.removeColumns()).toBe(true);
		expect(content(editor)).toEqual([p('before'), p('one'), p('two'), p('after')]);
	});

	test('does nothing outside a group', () => {
		const editor = twoColumns();
		setCursor(editor, 'before');
		expect(editor.commands.removeColumns()).toBe(false);
	});
});

describe('deleteColumns', () => {
	test('deletes the group and its content', () => {
		const editor = twoColumns();
		setCursor(editor, 'one');
		expect(editor.commands.deleteColumns()).toBe(true);
		expect(content(editor)).toEqual([p('before'), p('after')]);
	});

	test('leaves a valid document when the group was alone', () => {
		const editor = createEditor([columns({}, column({}, p('one')))]);
		setCursor(editor, 'one');
		editor.commands.deleteColumns();
		editor.state.doc.check();
		expect(content(editor)).toEqual([p()]);
	});
});

describe('insertColumnBefore, insertColumnAfter', () => {
	test('add an empty column without size next to the current one, cursor inside', () => {
		const editor = twoColumns();
		setCursor(editor, 'one');
		expect(editor.commands.insertColumnAfter()).toBe(true);
		expect(content(editor)[1]).toEqual(columns({}, column({ width: '30%' }, p('one')), column({}, p()), column({}, p('two'))));
		expect(editor.state.selection.$from.index(-2)).toBe(1);

		setCursor(editor, 'one');
		expect(editor.commands.insertColumnBefore()).toBe(true);
		expect(content(editor)[1].content.map((node) => node.attrs.width)).toEqual([null, '30%', null, null]);
		expect(editor.state.selection.$from.index(-2)).toBe(0);
	});

	test('can target another column than the current one', () => {
		const editor = twoColumns();
		setCursor(editor, 'before');
		expect(editor.commands.insertColumnAfter({ pos: nodePos(editor, 'column', 1) })).toBe(true);
		expect(content(editor)[1].content.map((node) => node.content[0].content?.[0].text)).toEqual(['one', 'two', undefined]);
	});

	test('do nothing outside a column', () => {
		const editor = twoColumns();
		setCursor(editor, 'before');
		expect(editor.commands.insertColumnAfter()).toBe(false);
		expect(editor.commands.insertColumnBefore({ pos: 0 })).toBe(false);
	});
});

describe('appendColumn', () => {
	test('adds a column at the end of the group', () => {
		const editor = twoColumns();
		setCursor(editor, 'one');
		expect(editor.commands.appendColumn()).toBe(true);
		expect(content(editor)[1].content).toHaveLength(3);
		expect(content(editor)[1].content[2]).toEqual(column({}, p()));
		expect(editor.state.selection.$from.index(-2)).toBe(2);
	});

	test('can target a group by its position', () => {
		const editor = twoColumns();
		setCursor(editor, 'after');
		expect(editor.commands.appendColumn({ pos: nodePos(editor, 'columns') })).toBe(true);
		expect(content(editor)[1].content).toHaveLength(3);
	});
});

describe('moveColumnBefore, moveColumnAfter', () => {
	const order = (editor) => content(editor)[0].content.map((node) => node.content[0].content[0].text);

	test('swap the column with its neighbour, the cursor follows', () => {
		const editor = threeColumns();
		setCursor(editor, 'two', 2);
		expect(editor.commands.moveColumnAfter()).toBe(true);
		expect(order(editor)).toEqual(['one', 'three', 'two']);
		expect(cursorText(editor)).toBe('two');
		expect(editor.state.selection.$from.parentOffset).toBe(2);

		expect(editor.commands.moveColumnBefore()).toBe(true);
		expect(editor.commands.moveColumnBefore()).toBe(true);
		expect(order(editor)).toEqual(['two', 'one', 'three']);
		expect(cursorText(editor)).toBe('two');
	});

	test('do nothing at the edges', () => {
		const editor = threeColumns();
		setCursor(editor, 'one');
		expect(editor.commands.moveColumnBefore()).toBe(false);
		setCursor(editor, 'three');
		expect(editor.commands.moveColumnAfter()).toBe(false);
	});

	test('keep a selected column selected', () => {
		const editor = threeColumns();
		selectNode(editor, nodePos(editor, 'column', 0));
		expect(editor.commands.moveColumnAfter()).toBe(true);
		expect(order(editor)).toEqual(['two', 'one', 'three']);
		expect(editor.state.selection.node.textContent).toBe('one');
	});

	test('can target another column than the current one', () => {
		const editor = threeColumns();
		setCursor(editor, 'after');
		expect(editor.commands.moveColumnBefore({ pos: nodePos(editor, 'column', 2) })).toBe(true);
		expect(order(editor)).toEqual(['one', 'three', 'two']);
	});
});

describe('deleteColumnBlock', () => {
	test('deletes the column and its content', () => {
		const editor = threeColumns();
		setCursor(editor, 'two');
		expect(editor.commands.deleteColumnBlock()).toBe(true);
		expect(content(editor)[0]).toEqual(columns({}, column({}, p('one')), column({}, p('three'))));
		expect(cursorText(editor)).toBe('three');
	});

	test('deleting the last column moves the cursor to the previous one', () => {
		const editor = threeColumns();
		setCursor(editor, 'three');
		editor.commands.deleteColumnBlock();
		expect(cursorText(editor)).toBe('two');
	});

	test('deleting the only column deletes the group', () => {
		const editor = createEditor([p('before'), columns({}, column({}, p('one'))), p('after')]);
		setCursor(editor, 'one');
		expect(editor.commands.deleteColumnBlock()).toBe(true);
		expect(content(editor)).toEqual([p('before'), p('after')]);
	});
});

describe('setColumnWidth', () => {
	test('sets, changes and removes the size', () => {
		const editor = twoColumns();
		setCursor(editor, 'two');
		expect(editor.commands.setColumnWidth('12.5rem')).toBe(true);
		expect(content(editor)[1].content[1].attrs.width).toBe('12.5rem');
		expect(editor.commands.setColumnWidth(' 40% ')).toBe(true);
		expect(content(editor)[1].content[1].attrs.width).toBe('40%');
		expect(editor.commands.setColumnWidth('')).toBe(true);
		expect(content(editor)[1].content[1].attrs.width).toBe(null);
		expect(editor.commands.setColumnWidth(null, { pos: nodePos(editor, 'column', 0) })).toBe(true);
		expect(content(editor)[1].content[0].attrs.width).toBe(null);
	});

	test('refuses a malformed size', () => {
		const editor = twoColumns();
		setCursor(editor, 'two');
		expect(editor.commands.setColumnWidth('40')).toBe(false);
		expect(editor.commands.setColumnWidth('-10%')).toBe(false);
		expect(editor.commands.setColumnWidth('10pt')).toBe(false);
		expect(content(editor)[1].content[1].attrs.width).toBe(null);
	});
});

describe('setColumnsWhenNarrow', () => {
	test('sets the behaviour of the group', () => {
		const editor = twoColumns();
		setCursor(editor, 'two');
		expect(editor.commands.setColumnsWhenNarrow('wrap')).toBe(true);
		expect(content(editor)[1].attrs.whenNarrow).toBe('wrap');
		expect(editor.commands.setColumnsWhenNarrow('keep', { pos: nodePos(editor, 'columns') })).toBe(true);
		expect(content(editor)[1].attrs.whenNarrow).toBe('keep');
	});

	test('refuses an unknown value', () => {
		const editor = twoColumns();
		setCursor(editor, 'two');
		expect(editor.commands.setColumnsWhenNarrow('shrink')).toBe(false);
	});
});

describe('can()', () => {
	test('tells which commands apply without changing the document', () => {
		const editor = threeColumns();
		setCursor(editor, 'one');
		const before = editor.state.doc;
		expect(editor.can().moveColumnBefore()).toBe(false);
		expect(editor.can().moveColumnAfter()).toBe(true);
		expect(editor.can().deleteColumnBlock()).toBe(true);
		expect(editor.can().removeColumns()).toBe(true);
		expect(editor.state.doc).toBe(before);
	});
});
