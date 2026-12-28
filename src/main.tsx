/**
 * 程式名稱：main.tsx
 * 生成日期：2026-12-05
 * 生成時間：16:00
 * 程式用途：掛載 React 19 StrictMode 根節點與全域樣式表（支援隔離之 M13 W1 原型入口）
 */

import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

const isW1Prototype =
  new URLSearchParams(window.location.search).get('m13-w1') === '1' ||
  window.location.hash === '#m13-w1';

const W1Prototype = lazy(() =>
  import('./modules/attention-reset-w1/W1Prototype').then((m) => ({ default: m.W1Prototype })),
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isW1Prototype ? (
      <Suspense fallback={<div className="p-8 text-center text-sm">載入 W1 原型…</div>}>
        <W1Prototype />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);
