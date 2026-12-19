import { describe, test, expect } from 'bun:test';
import { Columns, Column } from '../src/index.js';
import { createEditor, p, column, columns, content } from './helpers.js';

const html = (doc, options) => {
	const editor = createEditor(doc, options);
	const result = editor.getHTML();
	editor.destroy();
	return result;
};

const read = (source, options) => {
	const editor = createEditor([], options);
	editor.commands.setContent(source);
	editor.state.doc.check();
	const result = content(editor);
	editor.destroy();
	return result;
};

const roundTrip = (doc) => read(html(doc));

describe('HTML output', () => {
	test('a group gives its number of columns as a CSS variable', () => {
		expect(html([columns({}, column({}, p('a')), column({}, p('b')))])).toBe(
			'<div class="tiptap-columns" style="--tiptap-columns-count: 2;">'
			+ '<div class="tiptap-columns__column"><p>a</p></div>'
			+ '<div class="tiptap-columns__column"><p>b</p></div>'
			+ '</div>',
		);
	});

	test('a size in % is computed from the space left by the gaps', () => {
		expect(html([columns({}, column({ width: '30%' }, p('a')))])).toContain(
			'<div class="tiptap-columns__column tiptap-columns__column_sized" '
			+ 'style="--tiptap-columns-width: calc((100% - var(--tiptap-columns-gap) * (var(--tiptap-columns-count) - 1)) * 0.3);">',
		);
	});

	test('a size in % with decimals keeps them exactly', () => {
		expect(html([columns({}, column({ width: '14.3%' }, p('a')))])).toContain(') * 0.143)');
	});

	test('a size in another unit is used as is', () => {
		expect(html([columns({}, column({ width: '12.5em' }, p('a')))])).toContain(
			'style="--tiptap-columns-width: 12.5em;"',
		);
	});

	test('a malformed size gives a column without size', () => {
		expect(html([columns({}, column({ width: '30' }, p('a')))])).toContain(
			'<div class="tiptap-columns__column"><p>a</p></div>',
		);
	});

	test('what to do when space runs out', () => {
		expect(html([columns({ whenNarrow: 'wrap' }, column({}, p('a')))])).toContain('class="tiptap-columns tiptap-columns_wrap"');
		expect(html([columns({ whenNarrow: 'keep' }, column({}, p('a')))])).toContain('class="tiptap-columns tiptap-columns_not-stacked"');
	});

	test('class and variable names can be replaced, one by one', () => {
		const classNames = {
			columns: 'md-columns',
			column: 'md-columns__column',
			wrap: 'md-columns_wrap',
			sized: 'md-columns__column_sized',
		};
		const cssVariables = { width: '--md-columns-width', count: '--md-columns-count', gap: '--md-columns-gap' };
		const extensions = [Columns.configure({ classNames, cssVariables }), Column.configure({ classNames, cssVariables })];
		expect(html([columns({ whenNarrow: 'wrap' }, column({ width: '30%' }, p('a')), column({}, p('b')))], { extensions })).toBe(
			'<div class="md-columns md-columns_wrap" style="--md-columns-count: 2;">'
			+ '<div class="md-columns__column md-columns__column_sized" style="--md-columns-width: calc((100% - var(--md-columns-gap) * (var(--md-columns-count) - 1)) * 0.3);"><p>a</p></div>'
			+ '<div class="md-columns__column"><p>b</p></div>'
			+ '</div>',
		);
		expect(html([columns({ whenNarrow: 'keep' }, column({}, p('a')))], { extensions })).toContain('class="md-columns tiptap-columns_not-stacked"');
	});

	test('HTMLAttributes are added to the classes and style', () => {
		const extensions = [
			Columns.configure({ HTMLAttributes: { class: 'extra', 'data-x': '1' } }),
			Column.configure({ HTMLAttributes: { style: 'color: red' } }),
		];
		expect(html([columns({}, column({ width: '10px' }, p('a')))], { extensions })).toBe(
			'<div class="tiptap-columns extra" style="--tiptap-columns-count: 1;" data-x="1">'
			+ '<div class="tiptap-columns__column tiptap-columns__column_sized" style="--tiptap-columns-width: 10px; color: red;"><p>a</p></div>'
			+ '</div>',
		);
	});
});

describe('HTML input', () => {
	test('sizes and the narrow behaviour survive a round trip', () => {
		const doc = [columns(
			{ whenNarrow: 'wrap' },
			column({ width: '33.33%' }, p('a')),
			column({ width: '12.5em' }, p('b')),
			column({}, p('c')),
		)];
		expect(roundTrip(doc)).toEqual(doc);
		const keep = [columns({ whenNarrow: 'keep' }, column({}, p('a')))];
		expect(roundTrip(keep)).toEqual(keep);
	});

	test('content placed directly in a group goes into a column without size', () => {
		expect(read('<div class="tiptap-columns"><p>loose</p><div class="tiptap-columns__column"><p>a</p></div></div>')).toEqual([
			columns({}, column({}, p('loose')), column({}, p('a'))),
		]);
	});

	test('a column outside a group becomes a group of one column', () => {
		expect(read('<p>before</p><div class="tiptap-columns__column"><p>a</p></div>')).toEqual([
			p('before'),
			columns({}, column({}, p('a'))),
		]);
	});

	test('a column pasted outside a group becomes a group of one column', () => {
		const editor = createEditor([p('before'), p()]);
		editor.commands.setTextSelection(editor.state.doc.content.size - 1);
		editor.view.pasteHTML('<div class="tiptap-columns__column"><p>a</p></div>');
		editor.state.doc.check();
		expect(content(editor).at(-1)).toEqual(columns({}, column({}, p('a'))));
		editor.destroy();
	});

	test('a group without columns gets one', () => {
		expect(read('<div class="tiptap-columns"></div>')).toEqual([
			columns({}, column({}, p())),
		]);
	});
});
