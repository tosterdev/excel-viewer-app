import React, { useState, useEffect, useRef, useCallback } from 'react';
import TableRenderer from './TableRenderer';
import ScrollContainer from 'react-indiana-drag-scroll';
import s from './ExcelViewer.module.css';
import ParserWorker from '../../utils/excelParser.worker.js?worker';

const ExcelViewer = ({
    src,
    enableFullscreen = true,
    onError,
    onFilledRowsChange,
    timeout = 15000,
    maxRows = 150,
    maxCols = 20,
}) => {
    
    const ZOOM_MIN = 0.25;
    const ZOOM_MAX = 3;
    const ZOOM_STEP = 0.1;

    const [tableData, setTableData] = useState(null);
    const [error, setError] = useState(null);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [zoom, setZoom] = useState(1);
    const workerRef = useRef(null);
    const containerRef = useRef(null);

    const clampZoom = (v) => Math.round(Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, v)) * 100) / 100;
    const zoomIn = useCallback(() => setZoom((z) => clampZoom(z + ZOOM_STEP)), []);
    const zoomOut = useCallback(() => setZoom((z) => clampZoom(z - ZOOM_STEP)), []);
    const zoomReset = useCallback(() => setZoom(1), []);
    
    const onErrorRef = useRef(onError);
    const onFilledRowsChangeRef = useRef(onFilledRowsChange);
    onErrorRef.current = onError;
    onFilledRowsChangeRef.current = onFilledRowsChange;

    useEffect(() => {
        const fileUrl = src;
        if (!fileUrl) return;

        const abortController = new AbortController();
        let timerId;

        const loadFile = async () => {
            try {
                setError(null);
                setTableData(null);

                const t0 = performance.now();
                console.log('[ExcelViewer] Начало загрузки:', fileUrl);

                if (timeout > 0) {
                    timerId = setTimeout(() => {
                        abortController.abort();
                        const msg = `Превышено время загрузки (${timeout / 1000} сек)`;
                        setError(msg);
                        onErrorRef.current?.(msg);
                        workerRef.current?.terminate();
                        workerRef.current = null;
                    }, timeout);
                }

                const response = await fetch(fileUrl, { signal: abortController.signal });
                if (!response.ok) {
                    throw new Error(`Ошибка загрузки файла (${response.status})`);
                }
                const arrayBuffer = await response.arrayBuffer();
                const tFetch = performance.now();
                console.log(`[ExcelViewer] Fetch завершён: ${(tFetch - t0).toFixed(0)}ms, размер: ${(arrayBuffer.byteLength / 1024).toFixed(1)} KB`);

                if (abortController.signal.aborted) return;

                const worker = new ParserWorker();
                workerRef.current = worker;
                const tWorkerStart = performance.now();

                worker.onmessage = (e) => {
                    const tWorkerEnd = performance.now();
                    console.log(`[ExcelViewer] Worker парсинг: ${(tWorkerEnd - tWorkerStart).toFixed(0)}ms`);

                    clearTimeout(timerId);
                    workerRef.current = null;
                    if (abortController.signal.aborted) return;

                    if (e.data.success) {
                        const parsedData = e.data.data;
                        const rows = parsedData?.rows?.length || 0;
                        const cols = parsedData?.rows?.[0]?.cells?.length || 0;
                        const { totalRows, totalCols } = parsedData;
                        const trimmed = rows < totalRows || cols < totalCols;
                        console.log(`[ExcelViewer] Данные: ${rows}/${totalRows} строк × ${cols}/${totalCols} колонок${trimmed ? ' (обрезано)' : ''}`);

                        const tRenderStart = performance.now();
                        setTableData(parsedData);
                        requestAnimationFrame(() => {
                            requestAnimationFrame(() => {
                                console.log(`[ExcelViewer] Рендер таблицы: ${(performance.now() - tRenderStart).toFixed(0)}ms`);
                                console.log(`[ExcelViewer] Итого от начала: ${(performance.now() - t0).toFixed(0)}ms`);
                            });
                        });

                        if (typeof onFilledRowsChangeRef.current === 'function' && parsedData?.rows) {
                            const filledCount = parsedData.rows.reduce((acc, row, index) => {
                                if (index === 0 || !row?.cells) return acc;
                                const hasValue = row.cells.some((cell) => {
                                    if (!cell) return false;
                                    const v = cell.value;
                                    return v !== undefined && v !== null && String(v).trim() !== '';
                                });
                                return hasValue ? acc + 1 : acc;
                            }, 0);
                            onFilledRowsChangeRef.current(filledCount);
                        }
                    } else {
                        setError(e.data.error);
                        onErrorRef.current?.(e.data.error);
                    }
                    worker.terminate();
                };

                worker.onerror = (err) => {
                    console.error('[ExcelViewer] Worker ошибка:', err);
                    clearTimeout(timerId);
                    workerRef.current = null;
                    if (abortController.signal.aborted) return;
                    const message = err?.message || 'Ошибка в Web Worker';
                    setError(message);
                    onErrorRef.current?.(message);
                    worker.terminate();
                };

                worker.postMessage({ arrayBuffer, maxRows, maxCols }, [arrayBuffer]);

            } catch (err) {
                clearTimeout(timerId);
                if (abortController.signal.aborted) return;
                const message = err?.message || 'Неизвестная ошибка при загрузке Excel';
                setError(message);
                onErrorRef.current?.(message);
            }
        };

        loadFile();

        return () => {
            clearTimeout(timerId);
            abortController.abort();
            workerRef.current?.terminate();
            workerRef.current = null;
        };
    }, [src, timeout, maxRows, maxCols]);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const handleWheel = (e) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            setZoom((z) => clampZoom(z + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP)));
        };
        el.addEventListener('wheel', handleWheel, { passive: false });
        return () => el.removeEventListener('wheel', handleWheel);
    }, [tableData]);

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
        <div className={containerClassName} ref={containerRef}>
            <div className={s.toolbar}>
                {enableFullscreen && (
                    <button
                        type="button"
                        className={s.toolbarBtn}
                        title={isFullscreen ? 'Выйти из полноэкранного режима' : 'Развернуть на весь экран'}
                        onClick={() => setIsFullscreen((prev) => !prev)}
                    >
                        {isFullscreen ? '⤢ Выйти' : '⤢ Полный экран'}
                    </button>
                )}

                <div className={s.zoomControls}>
                    <button type="button" className={s.toolbarBtn} onClick={zoomOut} title="Уменьшить">−</button>
                    <button type="button" className={s.zoomLabel} onClick={zoomReset} title="Сбросить масштаб">
                        {Math.round(zoom * 100)}%
                    </button>
                    <button type="button" className={s.toolbarBtn} onClick={zoomIn} title="Увеличить">+</button>
                </div>
            </div>

            <ScrollContainer
                className={s.scrollWrapper}
                hideScrollbars={false}
                ignoreElements="input, textarea"
            >
                <div style={{
                    display: 'inline-block',
                    verticalAlign: 'top',
                    zoom: zoom,
                }}>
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