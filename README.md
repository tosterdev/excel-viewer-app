## Excel Viewer App

Небольшая React‑библиотека для **просмотра Excel‑документов** в браузере / Electron‑приложении.

Основана на `exceljs` и кастомном рендерере таблицы, поддерживает закрепленные строки/колонки, базовые стили ячеек.

### Возможности

- **Отображение .xlsx** из URL (`src`)
- **Полноэкранный режим** (переключатель в правом верхнем углу, выход по `Esc`)
- **Скролл с захватом мышью** (drag‑scroll)
- **Подсчёт заполненных строк** через колбэк `onFilledRowsChange`
- Лёгкое внедрение в другие проекты как обычный React‑компонент

### Установка:

```json
// package.json основного проекта
{
  "dependencies": {
    "excel-viewer-app": "git+https://github.com/tosterdev/excel-viewer-app.git"
  }
}
```

Затем:

```bash
cd excel-viewer-app
npm install
```

### Использование

```tsx
import { ExcelViewer } from 'excel-viewer-app';

function Example() {
  return (
    <div style={{ width: '100%', height: '600px' }}>
      <ExcelViewer
        src="https://server.local/files/report.xlsx"
        enableFullscreen
        onError={(message) => {
          console.error('Ошибка ExcelViewer:', message);
        }}
        onFilledRowsChange={(count) => {
          console.log('Заполненных строк:', count);
        }}
      />
    </div>
  );
}
```

### Пропсы `ExcelViewer`

- **`src: string`** – обязательный URL до `.xlsx`‑файла.
- **`enableFullscreen?: boolean`** – включить/выключить кнопку полноэкранного режима (по умолчанию `true`).
- **`onError?: (message: string) => void`** – колбэк при ошибке загрузки/парсинга файла.
- **`onFilledRowsChange?: (count: number) => void`** – колбэк с количеством «заполненных» строк.

### Требования

- React 18+ (в dev‑зависимостях используются версии 19.x, но компонент — обычный функциональный React‑компонент)
- Современный сборщик (Vite / Webpack / др.) с поддержкой ES‑модулей

### Назначение

Эта библиотека рассчитана **в первую очередь как внедряемый Excel‑вьюер**:

- просмотр отчётов/таблиц,
- удобный полноэкранный просмотр без возможности редактирования.