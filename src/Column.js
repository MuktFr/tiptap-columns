import { Node, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey, NodeSelection, Selection, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import {
	defaultClassNames, defaultCssVariables, normalizeWidth, widthToCss, widthFromStyle, findNode,
} from './helpers.js';

/**
 * A column of a group. It is isolated, like a table cell: ordinary editing never crosses it.
 */
export const Column = Node.create({
	name: 'column',
	content: 'block+',
	isolating: true,

	addOptions() {
		return {
			classNames: defaultClassNames,
			cssVariables: defaultCssVariables,
			HTMLAttributes: {},
		};
	},

	addAttributes() {
		return {
			width: {
				default: null,
				parseHTML: (element) => widthFromStyle(element.getAttribute('style'), this.options.cssVariables),
				renderHTML: () => ({}),
			},
		};
	},

	parseHTML() {
		return [{ tag: `div.${this.options.classNames.column}` }];
	},

	renderHTML({ node, HTMLAttributes }) {
		const { classNames, cssVariables } = this.options;
		const width = normalizeWidth(node.attrs.width);
		const attributes = { class: classNames.column };
		if (width) {
			attributes.class += ` ${classNames.sized}`;
			attributes.style = `${cssVariables.width}: ${widthToCss(width, cssVariables)}`;
		}
		return ['div', mergeAttributes(attributes, this.options.HTMLAttributes, HTMLAttributes), 0];
	},

	addCommands() {
		const insert = (after) => ({ pos } = {}) => ({ tr, dispatch }) => {
			const column = findNode(tr, this.type, pos);
			if (!column) {
				return false;
			}
			if (dispatch) {
				const at = after ? column.pos + column.node.nodeSize : column.pos;
				tr.insert(at, this.type.createAndFill());
				tr.setSelection(Selection.near(tr.doc.resolve(at + 1))).scrollIntoView();
			}
			return true;
		};

		const move = (before) => ({ pos } = {}) => ({ tr, dispatch }) => {
			const column = findNode(tr, this.type, pos);
			if (!column) {
				return false;
			}
			const $pos = tr.doc.resolve(column.pos);
			const target = $pos.index() + (before ? -1 : 1);
			if (target < 0 || target >= $pos.parent.childCount) {
				return false;
			}
			if (dispatch) {
				const sibling = $pos.parent.child(target);
				const start = before ? column.pos - sibling.nodeSize : column.pos;
				const moved = before ? start : start + sibling.nodeSize;
				const { selection } = tr;
				const end = column.pos + column.node.nodeSize;

				tr.replaceWith(start, start + sibling.nodeSize + column.node.nodeSize, before ? [column.node, sibling] : [sibling, column.node]);

				if (selection instanceof NodeSelection && selection.from === column.pos) {
					tr.setSelection(NodeSelection.create(tr.doc, moved));
				} else if (selection.from > column.pos && selection.to < end) {
					const shift = moved - column.pos;
					tr.setSelection(TextSelection.create(tr.doc, selection.anchor + shift, selection.head + shift));
				} else {
					tr.setSelection(Selection.near(tr.doc.resolve(moved + 1)));
				}
				tr.scrollIntoView();
			}
			return true;
		};

		return {
			insertColumnBefore: insert(false),
			insertColumnAfter: insert(true),
			moveColumnBefore: move(true),
			moveColumnAfter: move(false),

			deleteColumnBlock: ({ pos } = {}) => ({ tr, dispatch }) => {
				const column = findNode(tr, this.type, pos);
				if (!column) {
					return false;
				}
				if (dispatch) {
					const $pos = tr.doc.resolve(column.pos);
					const group = $pos.parent;
					if (group.childCount === 1) {
						tr.delete($pos.before(), $pos.after());
					} else {
						const last = $pos.index() === group.childCount - 1;
						tr.delete(column.pos, column.pos + column.node.nodeSize);
						tr.setSelection(Selection.near(tr.doc.resolve(column.pos), last ? -1 : 1));
					}
					tr.scrollIntoView();
				}
				return true;
			},

			setColumnWidth: (width, { pos } = {}) => ({ tr, dispatch }) => {
				const value = normalizeWidth(width);
				const column = findNode(tr, this.type, pos);
				if (!column || value === undefined) {
					return false;
				}
				if (dispatch) {
					tr.setNodeMarkup(column.pos, undefined, { ...column.node.attrs, width: value });
				}
				return true;
			},
		};
	},

	addKeyboardShortcuts() {
		return {
			// Enter in an empty last block of the last column leaves the group, as in a blockquote
			Enter: ({ editor }) => {
				const { $from, empty } = editor.state.selection;
				const depth = $from.depth - 1;
				if (!empty || depth < 2 || !$from.parent.isTextblock || $from.parent.content.size > 0) {
					return false;
				}
				const column = $from.node(depth);
				if (
					column.type !== this.type
					|| column.childCount < 2
					|| $from.index(depth) !== column.childCount - 1
					|| $from.index(depth - 1) !== $from.node(depth - 1).childCount - 1
				) {
					return false;
				}
				const block = $from.parent;
				const groupEnd = $from.after(depth - 1);
				return editor.commands.command(({ tr }) => {
					tr.insert(groupEnd, block);
					tr.delete($from.before(), $from.after());
					tr.setSelection(TextSelection.create(tr.doc, groupEnd - block.nodeSize + 1)).scrollIntoView();
					return true;
				});
			},

			// A first Mod-a selects the column, the next one the enclosing column, then everything
			'Mod-a': ({ editor }) => {
				const { state } = editor;
				const { $from, from, to } = state.selection;
				for (let depth = $from.depth; depth > 0; depth--) {
					if ($from.node(depth).type !== this.type || to > $from.end(depth)) {
						continue;
					}
					const column = TextSelection.between(state.doc.resolve($from.start(depth)), state.doc.resolve($from.end(depth)));
					if (from <= column.from && to >= column.to) {
						continue;
					}
					editor.view.dispatch(state.tr.setSelection(column));
					return true;
				}
				return false;
			},
		};
	},

	addProseMirrorPlugins() {
		const { classNames } = this.options;
		const type = this.type;
		return [
			new Plugin({
				key: new PluginKey('activeColumn'),
				props: {
					decorations(state) {
						const column = findNode(state, type);
						if (!column) {
							return null;
						}
						const $pos = state.doc.resolve(column.pos);
						return DecorationSet.create(state.doc, [
							Decoration.node($pos.before(), $pos.after(), { class: classNames.activeColumns }),
							Decoration.node(column.pos, column.pos + column.node.nodeSize, { class: classNames.activeColumn }),
						]);
					},
				},
			}),
		];
	},
});
