import { parseExcelBuffer } from './excelParser.js';

self.addEventListener('message', async (e) => {
    try {
        const { arrayBuffer, maxRows, maxCols } = e.data;
        const result = await parseExcelBuffer(arrayBuffer, maxRows, maxCols);
        self.postMessage({ success: true, data: result });
    } catch (err) {
        self.postMessage({ success: false, error: err.message || 'Ошибка парсинга Excel' });
    }
});
