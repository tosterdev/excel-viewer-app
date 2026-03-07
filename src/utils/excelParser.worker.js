import ExcelJS from 'exceljs';

const COL_WIDTH_FACTOR = 8;
const ROW_HEIGHT_FACTOR = 1.33;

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

const parseArrayBuffer = async (arrayBuffer, maxRows = 0, maxCols = 0) => {
    const t0 = performance.now();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);
    
    console.log(`[Worker] xlsx.load: ${(performance.now() - t0).toFixed(0)}ms`);

    const worksheet = workbook.worksheets[0] || workbook.getWorksheet(1);
    if (!worksheet) {
        throw new Error('Файл не содержит ни одного листа');
    }

    const totalRows = worksheet.rowCount;
    const totalCols = worksheet.columnCount;
    const effectiveRows = maxRows > 0 ? Math.min(maxRows, totalRows) : totalRows;
    const effectiveCols = maxCols > 0 ? Math.min(maxCols, totalCols) : totalCols;

    const t1 = performance.now();
    const resultRows = [];
    const colWidths = [];
    
    for (let i = 1; i <= effectiveCols; i++) {
        const excelWidth = worksheet.getColumn(i).width || 10;
        colWidths.push(excelWidth * COL_WIDTH_FACTOR);
    }

    const mergeMap = new Map();
    if (worksheet._merges) {
        for (const m of Object.values(worksheet._merges)) {
            const key = `${m.top},${m.left}`;
            mergeMap.set(key, m);
        }
    }

    const view = worksheet.views?.[0];
    const frozenRows = (view?.state === 'frozen' ? view.ySplit : 0) || 0;
    const frozenCols = (view?.state === 'frozen' ? view.xSplit : 0) || 0;

    worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
        if (rowNumber > effectiveRows) return;

        const rowHeight = (row.height || 15) * ROW_HEIGHT_FACTOR;
        const rowData = { id: rowNumber, height: rowHeight, cells: [] };

        for (let i = 1; i <= effectiveCols; i++) {
            const cell = row.getCell(i);
            const isMaster = cell.address === cell.master.address;

            let rowSpan = 1, colSpan = 1;
            if (isMaster && cell.isMerged) {
                const mergeRange = mergeMap.get(`${cell.row},${cell.col}`);
                if (mergeRange) {
                    rowSpan = Math.min(mergeRange.bottom, effectiveRows) - mergeRange.top + 1;
                    colSpan = Math.min(mergeRange.right, effectiveCols) - mergeRange.left + 1;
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

    console.log(`[Worker] Обход строк: ${(performance.now() - t1).toFixed(0)}ms, строк: ${resultRows.length}/${totalRows}, колонок: ${effectiveCols}/${totalCols}`);
    console.log(`[Worker] Итого парсинг: ${(performance.now() - t0).toFixed(0)}ms`);
    
    return { 
        rows: resultRows, 
        frozenRows, 
        frozenCols,
        totalRows,
        totalCols 
    };
};

self.addEventListener('message', async (e) => {
    try {
        const { arrayBuffer, maxRows, maxCols } = e.data;
        const result = await parseArrayBuffer(arrayBuffer, maxRows, maxCols);
        self.postMessage({ success: true, data: result });
    } catch (err) {
        self.postMessage({ success: false, error: err.message || 'Ошибка парсинга Excel' });
    }
});
