import React from 'react';
import s from './ExcelViewer.module.css';

const TableRenderer = ({ data, frozenRows = 0, frozenCols = 0 }) => {
    if (!data) return null;

    const getStickyTop = (index) => {
        let total = 0;
        for (let i = 0; i < index; i++) {
            total += data[i].height;
        }
        return total;
    };

    const getStickyLeft = (index) => {
        let total = 0;
        for (let i = 0; i < index; i++) {
            total += data[0]?.cells[i]?.width || 0;
        }
        return total;
    };

    return (
        <table className={s.table}>
            <tbody>
            {data.map((row, rowIndex) => (
                <tr key={row.id} style={{ height: `${row.height}px` }}>
                    {row.cells.map((cell, colIndex) => {
                        if (!cell.isMaster) return null;

                        const isStickyRow = rowIndex < frozenRows;
                        const isStickyCol = colIndex < frozenCols;
                        const isCorner = isStickyRow && isStickyCol;

                        const cleanValue = (cell.value === "Invalid Date" || !cell.value) ? "" : cell.value;

                        const dynamicStyle = {
                            ...cell.style,
                            backgroundColor: (cell.style.backgroundColor && cell.style.backgroundColor !== 'transparent')
                                ? cell.style.backgroundColor
                                : '#ffffff',
                            position: (isStickyRow || isStickyCol) ? 'sticky' : 'relative',
                            top: isStickyRow ? `${getStickyTop(rowIndex)}px` : undefined,
                            left: isStickyCol ? `${getStickyLeft(colIndex)}px` : undefined,
                            zIndex: isCorner ? 40 : (isStickyRow ? 30 : (isStickyCol ? 20 : 1)),
                            width: `${cell.width}px`,
                            minWidth: `${cell.width}px`
                        };

                        return (
                            <td
                                key={colIndex}
                                rowSpan={cell.rowSpan}
                                colSpan={cell.colSpan}
                                className={s.cell}
                                style={dynamicStyle}
                            >
                                {cleanValue}
                            </td>
                        );
                    })}
                </tr>
            ))}
            </tbody>
        </table>
    );
};

export default TableRenderer;