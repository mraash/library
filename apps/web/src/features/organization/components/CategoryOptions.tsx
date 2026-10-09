import type { ReactElement } from 'react';

import type { CategoryNode } from '../category-tree';

/** A native option cannot be styled, so depth shows as leading spaces. */
const INDENT = '   ';

/** The tree as options of a select, each indented by its depth. */
export function CategoryOptions({
    nodes,
}: {
    readonly nodes: readonly CategoryNode[];
}): ReactElement {
    return (
        <>
            {nodes.map((node) => (
                <option key={node.category.id} value={node.category.id}>
                    {INDENT.repeat(node.depth)}
                    {node.category.name}
                </option>
            ))}
        </>
    );
}
