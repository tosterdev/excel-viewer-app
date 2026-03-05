import ExcelJS from 'exceljs';

// Коэффициенты пересчета
const COL_WIDTH_FACTOR = 8; // Примерный перевод из единиц Excel в px
const ROW_HEIGHT_FACTOR = 1.33; // Перевод из pt в px

const argbToHex = (colorObj) => {
    if (!colorObj) return null;
    let hex = colorObj.argb || (typeof colorObj === 'string' ? colorObj : null);
    if (!hex && colorObj.theme !== undefined) {
        const themes = ['FFFFFF', '000000', 'EEECE1', '1F497D', '4F81BD', 'C0504D', '9BBB59', '8064A2', '4BACC6', 'F79646'];
        hex = themes[colorObj.theme] || 'FFFFFF';
    }
    if (!hex) return null;
    return hex.length === 8 ? '#' + hex.substring(2) : (hex.startsWith('#') ? hex : '#' + hex);
};


export const parseExcelFile = async (file) => {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);

    const worksheet = workbook.getWorksheet(1);
    const resultRows = [];

    const colWidths = [];
    for (let i = 1; i <= worksheet.columnCount; i++) {
        const excelWidth = worksheet.getColumn(i).width || 10;
        colWidths.push(excelWidth * COL_WIDTH_FACTOR);
    }

    const view = worksheet.views?.[0];
    const frozenRows = (view?.state === 'frozen' ? view.ySplit : 0) || 0;
    const frozenCols = (view?.state === 'frozen' ? view.xSplit : 0) || 0;

    worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
        const rowHeight = (row.height || 15) * ROW_HEIGHT_FACTOR;

        const rowData = {
            id: rowNumber,
            height: rowHeight,
            cells: []
        };

        for (let i = 1; i <= worksheet.columnCount; i++) {
            const cell = row.getCell(i);
            const isMaster = cell.address === cell.master.address;

            let rowSpan = 1, colSpan = 1;
            if (isMaster && cell.isMerged) {
                const mergeRange = worksheet._merges ? Object.values(worksheet._merges).find(m =>
                    cell.row >= m.top && cell.row <= m.bottom && cell.col >= m.left && cell.col <= m.right
                ) : null;
                if (mergeRange) {
                    rowSpan = mergeRange.bottom - mergeRange.top + 1;
                    colSpan = mergeRange.right - mergeRange.left + 1;
                }
            }

            let displayValue = '';
            if (cell.value instanceof Date) {
                displayValue = isNaN(cell.value.getTime()) ? '' : cell.value.toLocaleDateString('ru-RU');
            } else if (cell.value && typeof cell.value === 'object') {
                displayValue = cell.value.result ?? cell.value.richText?.map(t => t.text).join('') ?? cell.value.text ?? '';
            } else {
                displayValue = cell.value ?? '';
            }

            if (displayValue instanceof Date) {
                displayValue = isNaN(displayValue.getTime()) ? '' : displayValue.toLocaleDateString('ru-RU');
            }

            rowData.cells.push({
                value: String(displayValue).trim(),
                isMaster,
                rowSpan,
                colSpan,
                width: colWidths[i - 1],
                style: {
                    fontWeight: cell.font?.bold ? 'bold' : 'normal',
                    fontSize: cell.font?.size ? `${cell.font.size}px` : '13px',
                    color: argbToHex(cell.font?.color) || '#000000',
                    backgroundColor: argbToHex(cell.fill?.fgColor) || 'transparent',
                    textAlign: cell.alignment?.horizontal || 'center',
                    verticalAlign: cell.alignment?.vertical || 'middle',
                }
            });
        }
        resultRows.push(rowData);
    });
    return { rows: resultRows, frozenRows, frozenCols };
};