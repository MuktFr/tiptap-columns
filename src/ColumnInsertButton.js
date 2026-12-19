import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Columns } from './Columns.js';

// Distance in pixels from the edges of a gap within which the button shows up
const REACH = 12;

/**
 * The gap between two columns nearest to the pointer, and where to place the button.
 * Columns are side by side, or stacked when the group is narrow.
 *
 * @param {Array<{left: number, top: number, right: number, bottom: number}>} rects columns, in order
 * @param {{x: number, y: number}} point
 * @returns {{index: number, x: number, y: number}|null} index of the column before the gap
 */
export function findInsertPoint(rects, point) {
	let best = null;
	for (let index = 0; index < rects.length - 1; index++) {
		const [a, b] = [rects[index], rects[index + 1]];
		let candidate = null;
		if (b.left >= a.right - 1 && b.top < a.bottom && a.top < b.bottom) {
			const x = (a.right + b.left) / 2;
			const top = Math.min(a.top, b.top);
			const bottom = Math.max(a.bottom, b.bottom);
			if (point.y >= top && point.y <= bottom) {
				candidate = { index, x, y: (top + bottom) / 2, distance: Math.abs(point.x - x), reach: (b.left - a.right) / 2 };
			}
		} else if (b.top >= a.bottom - 1 && b.left < a.right && a.left < b.right) {
			const y = (a.bottom + b.top) / 2;
			const left = Math.max(a.left, b.left);
			const right = Math.min(a.right, b.right);
			if (point.x >= left && point.x <= right) {
				candidate = { index, x: (left + right) / 2, y, distance: Math.abs(point.y - y), reach: (b.top - a.bottom) / 2 };
			}
		}
		if (candidate && candidate.distance <= candidate.reach + REACH && (!best || candidate.distance < best.distance)) {
			best = candidate;
		}
	}
	return best && { index: best.index, x: best.x, y: best.y };
}

class InsertButtonView {
	constructor(view, editor, options) {
		this.view = view;
		this.editor = editor;
		this.target = null;

		this.button = document.createElement('button');
		this.button.type = 'button';
		// Empty: the stylesheet draws the "+", so a theme can replace it with CSS alone
		this.button.className = options.className;
		this.button.setAttribute('aria-label', options.labels.insertColumn);
		this.button.title = options.labels.insertColumn;
		this.button.hidden = true;
		this.button.style.position = 'fixed';

		this.onMove = (event) => this.show(event);
		this.onLeave = (event) => {
			if (event.relatedTarget !== this.button && !view.dom.contains(event.relatedTarget)) {
				this.hide();
			}
		};
		this.onMouseDown = (event) => event.preventDefault();
		this.onClick = () => {
			if (this.target !== null) {
				editor.chain().focus().insertColumnAfter({ pos: this.target }).run();
			}
			this.hide();
		};
		this.onScroll = () => this.hide();

		view.dom.addEventListener('mousemove', this.onMove);
		view.dom.addEventListener('mouseleave', this.onLeave);
		this.button.addEventListener('mouseleave', this.onLeave);
		this.button.addEventListener('mousedown', this.onMouseDown);
		this.button.addEventListener('click', this.onClick);
		window.addEventListener('scroll', this.onScroll, true);
		view.dom.parentElement?.appendChild(this.button);
	}

	// Called by ProseMirror: positions may have moved
	update(view, previousState) {
		if (!view.state.doc.eq(previousState.doc)) {
			this.hide();
		}
	}

	show(event) {
		const found = this.editor.isEditable && this.find(event);
		if (!found) {
			this.hide();
			return;
		}
		this.target = found.pos;
		this.button.style.left = `${found.x}px`;
		this.button.style.top = `${found.y}px`;
		this.button.hidden = false;
	}

	// The innermost group under the pointer, and the gap of this group nearest to it
	find(event) {
		const { view } = this;
		const hit = view.posAtCoords({ left: event.clientX, top: event.clientY });
		if (!hit) {
			return null;
		}
		const $pos = view.state.doc.resolve(hit.pos);
		for (let depth = $pos.depth; depth >= 0; depth--) {
			const group = $pos.node(depth);
			if (group.type.name !== Columns.name) {
				continue;
			}
			const start = depth > 0 ? $pos.start(depth) : 0;
			const positions = [];
			group.forEach((_, offset) => positions.push(start + offset));
			const rects = positions.map((pos) => view.nodeDOM(pos).getBoundingClientRect());
			const point = findInsertPoint(rects, { x: event.clientX, y: event.clientY });
			return point && { pos: positions[point.index], x: point.x, y: point.y };
		}
		return null;
	}

	hide() {
		this.button.hidden = true;
		this.target = null;
	}

	destroy() {
		this.view.dom.removeEventListener('mousemove', this.onMove);
		this.view.dom.removeEventListener('mouseleave', this.onLeave);
		window.removeEventListener('scroll', this.onScroll, true);
		this.button.remove();
	}
}

/**
 * Shows, on hover, a "+" between two columns to insert one there.
 */
export const ColumnInsertButton = Extension.create({
	name: 'columnInsertButton',

	addOptions() {
		return {
			className: 'tiptap-columns__insert-button',
			labels: {
				insertColumn: 'Insert a column',
			},
		};
	},

	addProseMirrorPlugins() {
		return [
			new Plugin({
				key: new PluginKey('columnInsertButton'),
				view: (view) => new InsertButtonView(view, this.editor, this.options),
			}),
		];
	},
});
