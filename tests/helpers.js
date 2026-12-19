import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TextSelection, NodeSelection } from '@tiptap/pm/state';
import { Columns, Column } from '../src/index.js';

export const text = (value) => ({ type: 'text', text: value });
export const p = (value) => ({ type: 'paragraph', ...(value ? { content: [text(value)] } : {}) });
export const column = (attrs, ...content) => ({ type: 'column', attrs: { width: null, ...attrs }, content });
export const columns = (attrs, ...content) => ({ type: 'columns', attrs: { whenNarrow: 'stack', ...attrs }, content });

export function createEditor(content, { extensions = [Columns, Column], starterKit = {} } = {}) {
	return new Editor({
		element: document.createElement('div'),
		extensions: [StarterKit.configure({ trailingNode: false, ...starterKit }), ...extensions],
		content: { type: 'doc', content },
	});
}

// Position of the first occurrence of a string in the document, plus an offset
export function posOf(editor, search, offset = 0) {
	let found = null;
	editor.state.doc.descendants((node, pos) => {
		if (found === null && node.isText && node.text.includes(search)) {
			found = pos + node.text.indexOf(search) + offset;
		}
		return found === null;
	});
	if (found === null) {
		throw new Error(`"${search}" not found`);
	}
	return found;
}

export function setCursor(editor, search, offset = 0) {
	const pos = posOf(editor, search, offset);
	editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, pos)));
}

// Position of the n-th node of the given type, in document order
export function nodePos(editor, typeName, index = 0) {
	const found = [];
	editor.state.doc.descendants((node, pos) => {
		if (node.type.name === typeName) {
			found.push(pos);
		}
	});
	return found[index];
}

export function selectNode(editor, pos) {
	editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos)));
}

// Text of the block holding the cursor
export const cursorText = (editor) => editor.state.selection.$from.parent.textContent;

export const content = (editor) => editor.getJSON().content;
