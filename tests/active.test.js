import { describe, test, expect } from 'bun:test';
import { createEditor, p, column, columns, setCursor, nodePos, selectNode } from './helpers.js';

const classesOf = (editor, typeName, index) => {
	const dom = editor.view.nodeDOM(nodePos(editor, typeName, index));
	return [...dom.classList];
};

describe('active group and column', () => {
	test('the column holding the cursor and its group are marked', () => {
		const editor = createEditor([p('before'), columns({}, column({}, p('one')), column({}, p('two')))]);
		setCursor(editor, 'two');
		expect(classesOf(editor, 'columns', 0)).toContain('tiptap-columns_active');
		expect(classesOf(editor, 'column', 1)).toContain('tiptap-columns__column_active');
		expect(classesOf(editor, 'column', 0)).not.toContain('tiptap-columns__column_active');
	});

	test('nothing is marked when the cursor is outside', () => {
		const editor = createEditor([p('before'), columns({}, column({}, p('one')))]);
		setCursor(editor, 'before');
		expect(classesOf(editor, 'columns', 0)).not.toContain('tiptap-columns_active');
		expect(classesOf(editor, 'column', 0)).not.toContain('tiptap-columns__column_active');
	});

	test('in a nested group, only the innermost column and its group', () => {
		const editor = createEditor([columns({}, column({}, columns({}, column({}, p('inner')))))]);
		setCursor(editor, 'inner');
		expect(classesOf(editor, 'columns', 0)).not.toContain('tiptap-columns_active');
		expect(classesOf(editor, 'columns', 1)).toContain('tiptap-columns_active');
		expect(classesOf(editor, 'column', 0)).not.toContain('tiptap-columns__column_active');
		expect(classesOf(editor, 'column', 1)).toContain('tiptap-columns__column_active');
	});

	test('a selected group is left to ProseMirror', () => {
		const editor = createEditor([p('before'), columns({}, column({}, p('one')))]);
		selectNode(editor, nodePos(editor, 'columns'));
		expect(classesOf(editor, 'columns', 0)).toContain('ProseMirror-selectednode');
		expect(classesOf(editor, 'columns', 0)).not.toContain('tiptap-columns_active');
	});

	test('the marks are not saved', () => {
		const editor = createEditor([columns({}, column({}, p('one')))]);
		setCursor(editor, 'one');
		expect(editor.getHTML()).not.toContain('_active');
	});
});
