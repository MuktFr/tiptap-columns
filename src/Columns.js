import { Node, mergeAttributes } from '@tiptap/core';
import { Selection, TextSelection } from '@tiptap/pm/state';
import { defaultClassNames, defaultCssVariables, WHEN_NARROW, findNode } from './helpers.js';

/**
 * A group of columns, placed side by side.
 */
export const Columns = Node.create({
	name: 'columns',
	group: 'block',
	content: 'column+',
	defining: true,
	isolating: true,

	addOptions() {
		return {
			classNames: defaultClassNames,
			cssVariables: defaultCssVariables,
			HTMLAttributes: {},
		};
	},

	addAttributes() {
		const { classNames } = this.options;
		return {
			whenNarrow: {
				default: 'stack',
				parseHTML: (element) => {
					if (element.classList.contains(classNames.wrap)) {
						return 'wrap';
					}
					return element.classList.contains(classNames.notStacked) ? 'keep' : 'stack';
				},
				renderHTML: () => ({}),
			},
		};
	},

	parseHTML() {
		return [{ tag: `div.${this.options.classNames.columns}` }];
	},

	renderHTML({ node, HTMLAttributes }) {
		const { classNames, cssVariables } = this.options;
		const classes = [classNames.columns];
		if (node.attrs.whenNarrow === 'wrap') {
			classes.push(classNames.wrap);
		}
		if (node.attrs.whenNarrow === 'keep') {
			classes.push(classNames.notStacked);
		}
		return [
			'div',
			mergeAttributes(
				{ class: classes.join(' '), style: `${cssVariables.count}: ${node.childCount}` },
				this.options.HTMLAttributes,
				HTMLAttributes,
			),
			0,
		];
	},

	addCommands() {
		const columnType = () => this.type.contentMatch.defaultType;

		return {
			insertColumns: ({ count = 2 } = {}) => ({ tr, dispatch }) => {
				const empty = () => columnType().createAndFill();
				const { selection } = tr;
				const range = !selection.empty
					&& selection.$from.blockRange(selection.$to, (node) => node.type.contentMatch.matchType(this.type));

				if (range) {
					const first = columnType().create(null, tr.doc.slice(range.start, range.end).content);
					const group = this.type.create(null, [first, ...Array.from({ length: count - 1 }, empty)]);
					if (dispatch) {
						const { from, to } = selection;
						tr.replaceWith(range.start, range.end, group);
						tr.setSelection(TextSelection.create(tr.doc, from + 2, to + 2)).scrollIntoView();
					}
					return true;
				}

				const group = this.type.create(null, Array.from({ length: count }, empty));
				if (dispatch) {
					const { $from } = selection;
					const { parent, parentOffset } = $from;
					let at = $from.pos;
					if (!parent.isTextblock) {
						tr.insert(at, group);
					} else if (parent.content.size === 0) {
						at = $from.before();
						tr.replaceWith(at, $from.after(), group);
					} else {
						if (parentOffset === 0) {
							at = $from.before();
						} else if (parentOffset === parent.content.size) {
							at = $from.after();
						} else {
							tr.split(at);
							at += 1;
						}
						tr.insert(at, group);
					}
					tr.setSelection(Selection.near(tr.doc.resolve(at + 2))).scrollIntoView();
				}
				return true;
			},

			removeColumns: ({ pos } = {}) => ({ tr, dispatch }) => {
				const group = findNode(tr, this.type, pos);
				if (!group) {
					return false;
				}
				if (dispatch) {
					const blocks = [];
					group.node.forEach((column) => column.forEach((block) => blocks.push(block)));

					// Inside column n, positions move back by the opening of the group and of n + 1 columns, minus n closings
					const { $from, empty } = tr.selection;
					let cursor = group.pos;
					for (let depth = $from.depth - 1; empty && depth > 0; depth--) {
						if ($from.before(depth) === group.pos) {
							cursor = $from.pos - 2 - 2 * $from.index(depth);
						}
					}

					tr.replaceWith(group.pos, group.pos + group.node.nodeSize, blocks);
					tr.setSelection(Selection.near(tr.doc.resolve(cursor))).scrollIntoView();
				}
				return true;
			},

			deleteColumns: ({ pos } = {}) => ({ tr, dispatch }) => {
				const group = findNode(tr, this.type, pos);
				if (!group) {
					return false;
				}
				if (dispatch) {
					tr.delete(group.pos, group.pos + group.node.nodeSize).scrollIntoView();
				}
				return true;
			},

			appendColumn: ({ pos } = {}) => ({ tr, dispatch }) => {
				const group = findNode(tr, this.type, pos);
				if (!group) {
					return false;
				}
				if (dispatch) {
					const at = group.pos + group.node.nodeSize - 1;
					tr.insert(at, columnType().createAndFill());
					tr.setSelection(Selection.near(tr.doc.resolve(at + 1))).scrollIntoView();
				}
				return true;
			},

			setColumnsWhenNarrow: (value, { pos } = {}) => ({ tr, dispatch }) => {
				const group = findNode(tr, this.type, pos);
				if (!group || !WHEN_NARROW.includes(value)) {
					return false;
				}
				if (dispatch) {
					tr.setNodeMarkup(group.pos, undefined, { ...group.node.attrs, whenNarrow: value });
				}
				return true;
			},
		};
	},
});
