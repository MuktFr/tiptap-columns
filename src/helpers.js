import { NodeSelection } from '@tiptap/pm/state';

export const defaultClassNames = {
	columns: 'tiptap-columns',
	column: 'tiptap-columns__column',
	wrap: 'tiptap-columns_wrap',
	notStacked: 'tiptap-columns_not-stacked',
	sized: 'tiptap-columns__column_sized',
	activeColumns: 'tiptap-columns_active',
	activeColumn: 'tiptap-columns__column_active',
};

export const defaultCssVariables = {
	width: '--tiptap-columns-width',
	count: '--tiptap-columns-count',
	gap: '--tiptap-columns-gap',
};

export const WHEN_NARROW = ['stack', 'wrap', 'keep'];

const WIDTH = /^(\d+(\.\d+)?|\.\d+)(%|px|em|rem|vw)$/;

// Avoids float noise such as 0.14300000000000002
const round = (number) => Number(number.toPrecision(12));

/**
 * A size as stored in the node: a number and a unit, or null for a column without size.
 *
 * @returns {string|null|undefined} undefined when the value is malformed
 */
export function normalizeWidth(width) {
	if (width === null || width === undefined) {
		return null;
	}
	const value = String(width).trim();
	if (value === '') {
		return null;
	}
	return WIDTH.test(value) ? value : undefined;
}

/**
 * CSS value of a size. A size in % applies to the room left by the gaps,
 * so that two columns of 50% fill the group exactly.
 */
export function widthToCss(width, cssVariables) {
	if (!width.endsWith('%')) {
		return width;
	}
	const ratio = round(parseFloat(width) / 100);
	return `calc((100% - var(${cssVariables.gap}) * (var(${cssVariables.count}) - 1)) * ${ratio})`;
}

/** Reverse of widthToCss, from the style attribute of a column. */
export function widthFromStyle(style, cssVariables) {
	const name = cssVariables.width.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
	const match = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`).exec(style ?? '');
	if (!match) {
		return null;
	}
	const value = match[1].trim();
	const ratio = /^calc\(.*\*\s*([\d.]+)\s*\)$/.exec(value);
	const width = ratio ? `${round(parseFloat(ratio[1]) * 100)}%` : value;
	return normalizeWidth(width) ?? null;
}

/**
 * The node of the given type at `pos`, or else the nearest one holding the selection,
 * or the selected one.
 *
 * @returns {{node: import('@tiptap/pm/model').Node, pos: number}|null}
 */
export function findNode({ doc, selection }, type, pos) {
	if (pos !== undefined) {
		const node = doc.nodeAt(pos);
		return node?.type === type ? { node, pos } : null;
	}
	if (selection instanceof NodeSelection && selection.node.type === type) {
		return { node: selection.node, pos: selection.from };
	}
	const { $from } = selection;
	for (let depth = $from.depth; depth > 0; depth--) {
		if ($from.node(depth).type === type) {
			return { node: $from.node(depth), pos: $from.before(depth) };
		}
	}
	return null;
}
