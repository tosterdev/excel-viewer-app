import React, { useState, useEffect } from 'react';
import { parseExcelFile } from '../../utils/excelParser';
import TableRenderer from './TableRenderer';
import ScrollContainer from 'react-indiana-drag-scroll';
import s from './ExcelViewer.module.css';

const ExcelViewer = ({
    src,
    enableFullscreen = true,
    onError,
    onFilledRowsChange,
}) => {
    const [tableData, setTableData] = useState(null);
    const [error, setError] = useState(null);
    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
        const fileUrl = src;
        if (!fileUrl) return;

        const loadFile = async () => {
            try {
                setError(null);
                setTableData(null);

                const response = await fetch(fileUrl);
                if (!response.ok) {
                    throw new Error(`Ошибка загрузки файла (${response.status})`);
                }
                const blob = await response.blob();
                const parsedData = await parseExcelFile(blob);
                setTableData(parsedData);

                if (typeof onFilledRowsChange === 'function' && parsedData?.rows) {
                    const filledCount = parsedData.rows.reduce((acc, row, index) => {
                        if (index === 0 || !row?.cells) return acc;
                        const hasValue = row.cells.some((cell) => {
                            if (!cell) return false;
                            const v = cell.value;
                            return v !== undefined && v !== null && String(v).trim() !== '';
                        });
                        return hasValue ? acc + 1 : acc;
                    }, 0);
                    onFilledRowsChange(filledCount);
                }

            } catch (err) {
                const message = err?.message || 'Неизвестная ошибка при загрузке Excel';
                setError(message);
                if (onError) {
                    onError(message);
                }
            }
        };

        loadFile();
    }, [src, onError]);

    useEffect(() => {
        if (!enableFullscreen || !isFullscreen) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setIsFullscreen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isFullscreen, enableFullscreen]);

    if (error) return <div className={s.status}>Ошибка: {error}</div>;
    if (!tableData) return <div className={s.status}>Загрузка...</div>;

    const containerClassName = [
        s.container,
        enableFullscreen && isFullscreen ? s.fullscreen : '',
    ].join(' ').trim();

    return (
        <div className={containerClassName}>
            {enableFullscreen && (
                <button
                    type="button"
                    className={s.fullscreenToggle}
                    title={isFullscreen ? 'Выйти из полноэкранного режима' : 'Развернуть на весь экран'}
                    onClick={() => setIsFullscreen((prev) => !prev)}
                >
                    {isFullscreen ? '⤢ Выйти' : '⤢ На весь экран'}
                </button>
            )}

            <ScrollContainer
                className={s.scrollWrapper}
                hideScrollbars={false}
                ignoreElements="input, textarea"
            >
                <div style={{ display: 'inline-block', verticalAlign: 'top' }}>
                    <TableRenderer
                        data={tableData.rows}
                        frozenRows={tableData.frozenRows}
                        frozenCols={tableData.frozenCols}
                    />
                </div>
            </ScrollContainer>
        </div>
    );
};

export default ExcelViewer;