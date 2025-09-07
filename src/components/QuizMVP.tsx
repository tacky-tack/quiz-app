'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';

type Question = {
  id: string;
  category: string;   // 分野
  prompt: string;
  answer: string;
  acceptable?: string[];
};

// 採点用 正規化（全角→半角など軽い吸収）
function normalize(str?: string | null) {
  if (!str) return '';
  const z2h = (s: string) => s.replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0));
  return z2h(str)
    .replace(/\u3000/g, ' ')  // 全角スペース→半角
    .replace(/＋/g, '+')      // 全角＋→半角
    .replace(/[’‘]/g, "'")    // アポストロフィ統一
    .replace(/[“”]/g, '"')    // ダブルクォート統一
    .replace(/\s*\+\s*/g, '+')// ＋前後の空白除去
    .replace(/\s+/g, ' ')     // 連続空白を1つに
    .trim()
    .replace(/[。\.]$/, '')   // 末尾の「。」や「.」無視
    .toLowerCase();
}

export default function QuizMVP() {
  const [all, setAll] = useState<Question[]>([]);
  const [selectedCat, setSelectedCat] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [checked, setChecked] = useState<null | boolean>(null);
  const [finished, setFinished] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // 初回ロード: /questions.json
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/questions.json', { cache: 'no-store' });
        const data = await res.json();
        setAll((data?.questions ?? []) as Question[]);
      } catch (e) {
        console.error('failed to load questions.json', e);
        setAll([]); // 安全側
      }
    })();
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(all.map(q => q.category))).sort(),
    [all]
  );

  const filtered = selectedCat ? all.filter(q => q.category === selectedCat) : [];
  const total = filtered.length;
  const current = filtered[idx];

  useEffect(() => {
    if (selectedCat && !finished) inputRef.current?.focus();
  }, [idx, finished, selectedCat]);

  function startCategory(cat: string) {
    setSelectedCat(cat);
    setIdx(0);
    setUserInput('');
    setChecked(null);
    setFinished(false);
  }

  function backToCategory() {
    setSelectedCat(null);
    setIdx(0);
    setUserInput('');
    setChecked(null);
    setFinished(false);
  }

  function onSubmit() {
    if (!current) return;
    const ok =
      normalize(userInput) === normalize(current.answer) ||
      (current.acceptable ?? []).some(a => normalize(userInput) === normalize(a));
    setChecked(ok);
  }

  function onNext() {
    const next = idx + 1;
    if (next >= total) {
      setFinished(true);
      return;
    }
    setIdx(next);
    setUserInput('');
    setChecked(null);
  }

  function onRestartSameCategory() {
    setIdx(0);
    setUserInput('');
    setChecked(null);
    setFinished(false);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && checked === null) onSubmit();
  }

  if (!selectedCat) {
    return (
      <main className="max-w-[880px] mx-auto my-12 px-4 font-sans">
        <div className="bg-white rounded-2xl shadow-xl p-6">
          <h1 className="text-xl font-bold mb-4">学習分野を選んでください</h1>
          <p className="text-sm text-gray-600 mb-3">
            分野を選択すると、その分野の一問一答が始まります。
          </p>

          {categories.length === 0 ? (
            <div className="text-gray-600">問題データを読み込み中、またはありません。</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {categories.map((cat) => (
                <button
                  key={cat}
                  className="text-left rounded-2xl px-4 py-3 border border-gray-200 hover:border-blue-400 hover:shadow transition"
                  onClick={() => startCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 text-xs text-gray-500">
            ※ Excelを更新 → JSON差し替え で自動反映されます。
          </div>
        </div>
      </main>
    );
  }

  if (selectedCat && total === 0) {
    return (
      <main className="max-w-[720px] mx-auto my-12 px-4 font-sans">
        <div className="bg-white rounded-2xl shadow-xl p-6">
          <h1 className="text-xl font-bold mb-2">{selectedCat}</h1>
          <p className="text-gray-700">この分野の問題はまだ登録されていません。</p>
          <div className="flex gap-2 mt-4">
            <button className="rounded-2xl px-4 py-2 bg-gray-200" onClick={backToCategory}>
              分野選択に戻る
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[720px] mx-auto my-12 px-4 font-sans">
      <div className="bg-white rounded-2xl shadow-xl p-6">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-xl font-bold mb-3">一問一答（{selectedCat}）</h1>
          <button className="rounded-xl px-3 py-1.5 bg-gray-100 text-sm" onClick={backToCategory}>
            分野選択に戻る
          </button>
        </div>

        {finished ? (
          <>
            <p className="text-lg mb-4">お疲れさまです！すべての問題が終了しました。</p>
            <div className="flex gap-2">
              <button className="rounded-2xl px-4 py-2 bg-blue-600 text-white" onClick={onRestartSameCategory}>
                同じ分野を最初から
              </button>
              <button className="rounded-2xl px-4 py-2 bg-gray-200" onClick={backToCategory}>
                分野選択に戻る
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="text-sm text-gray-600 mb-4">
              Q <span>{idx + 1}</span> / <span>{total}</span>
            </div>

            <div className="text-lg leading-7 mb-3 whitespace-pre-wrap">{current?.prompt}</div>

            <input
              ref={inputRef}
              className="w-full text-base px-3 py-2 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-300"
              type="text"
              placeholder="ここに回答を入力"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              onKeyDown={onKeyDown}
              disabled={checked !== null}
              autoComplete="off"
            />

            <div className="flex gap-2 mt-3">
              <button
                className="rounded-2xl px-4 py-2 bg-blue-600 text-white disabled:opacity-40"
                onClick={onSubmit}
                disabled={checked !== null}
              >
                答える
              </button>
              <button
                className="rounded-2xl px-4 py-2 bg-gray-200 disabled:opacity-40"
                onClick={onNext}
                disabled={checked === null}
              >
                次の問題へ
              </button>
            </div>

            {checked !== null && (
              <>
                <div
                  className={
                    'mt-4 p-3 rounded-xl border ' +
                    (checked
                      ? 'bg-green-50 text-green-700 border-green-200'
                      : 'bg-red-50 text-red-700 border-red-200')
                  }
                >
                  {checked ? '正解' : '不正解'}
                </div>
                <div className="mt-2 p-3 rounded-xl border border-dashed border-gray-300 bg-gray-50 font-mono">
                  {current!.answer}
                  {(!checked && current?.acceptable?.length) ? (
                    <div className="text-xs text-gray-500 mt-1">
                      許容: {current.acceptable.join(' / ')}
                    </div>
                  ) : null}
                </div>
              </>
            )}
          </>
        )}
      </div>

      <p className="text-center text-gray-500 mt-2 text-sm">
        ※ 表記ゆれ（空白・大小文字・全角＋・末尾ピリオド等）を自動で吸収します。
      </p>
    </main>
  );
}
