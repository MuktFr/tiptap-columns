import { describe, test, expect } from 'bun:test';
import { Columns, Column, ColumnInsertButton } from '../src/index.js';
import { findInsertPoint } from '../src/ColumnInsertButton.js';
import { createEditor, p, column, columns } from './helpers.js';

const rect = (left, top, width, height) => ({ left, top, right: left + width, bottom: top + height, width, height });

describe('findInsertPoint', () => {
	// Two columns side by side: 0-100 and 120-220, gap from 100 to 120
	const sideBySide = [rect(0, 0, 100, 50), rect(120, 0, 100, 50)];

	test('side by side, in the middle of the gap', () => {
		expect(findInsertPoint(sideBySide, { x: 110, y: 10 })).toEqual({ index: 0, x: 110, y: 25 });
	});

	test('side by side, near the gap', () => {
		expect(findInsertPoint(sideBySide, { x: 95, y: 10 })).toEqual({ index: 0, x: 110, y: 25 });
		expect(findInsertPoint(sideBySide, { x: 60, y: 10 })).toBe(null);
	});

	test('side by side, above or below the columns', () => {
		expect(findInsertPoint(sideBySide, { x: 110, y: 80 })).toBe(null);
	});

	test('stacked, between two columns', () => {
		const stacked = [rect(0, 0, 200, 50), rect(0, 70, 200, 50)];
		expect(findInsertPoint(stacked, { x: 30, y: 62 })).toEqual({ index: 0, x: 100, y: 60 });
		expect(findInsertPoint(stacked, { x: 30, y: 20 })).toBe(null);
	});

	test('the nearest gap wins', () => {
		const three = [rect(0, 0, 100, 50), rect(120, 0, 100, 50), rect(240, 0, 100, 50)];
		expect(findInsertPoint(three, { x: 228, y: 10 })).toEqual({ index: 1, x: 230, y: 25 });
	});

	test('no button across a line break', () => {
		const wrapped = [rect(0, 0, 100, 50), rect(120, 0, 100, 50), rect(0, 70, 100, 50)];
		expect(findInsertPoint(wrapped, { x: 160, y: 60 })).toBe(null);
	});

	test('a single column has no gap', () => {
		expect(findInsertPoint([rect(0, 0, 100, 50)], { x: 50, y: 10 })).toBe(null);
	});
});

describe('ColumnInsertButton', () => {
	const extensions = [Columns, Column, ColumnInsertButton.configure({ labels: { insertColumn: 'Insérer une colonne' } })];

	test('adds a hidden button with its label next to the editor', () => {
		const editor = createEditor([columns({}, column({}, p('one')), column({}, p('two')))], { extensions });
		const button = editor.view.dom.parentElement.querySelector('.tiptap-columns__insert-button');
		expect(button).not.toBe(null);
		expect(button.hidden).toBe(true);
		expect(button.getAttribute('aria-label')).toBe('Insérer une colonne');
		expect(button.type).toBe('button');
		editor.destroy();
	});

	test('the button is empty, so its look belongs to the stylesheet', () => {
		const editor = createEditor([columns({}, column({}, p('one')), column({}, p('two')))], { extensions });
		const button = editor.view.dom.parentElement.querySelector('.tiptap-columns__insert-button');
		expect(button.textContent).toBe('');
		expect(button.childElementCount).toBe(0);
		editor.destroy();
	});

	test('removes the button with the editor', () => {
		const editor = createEditor([p('one')], { extensions });
		const parent = editor.view.dom.parentElement;
		editor.destroy();
		expect(parent.querySelector('.tiptap-columns__insert-button')).toBe(null);
	});
});
