import React, { useState } from 'react';

interface Props {
    summary: any;
    t: any;
    language: string;
}

export default function AgentRunSummaryCard({ summary, t, language }: Props) {
    const [isOpen, setIsOpen] = useState(true);
    const durationSec = (summary.durationMs / 1000).toFixed(1);
    const workedText = language === 'es'
        ? `Trabajó durante ${durationSec}s`
        : `Worked for ${durationSec}s`;

    return (
        <div className="self-center w-full max-w-xl bg-gray-950/40 border border-white/5 rounded-2xl overflow-hidden shadow-xl my-2 backdrop-blur-md">
            {/* Header */}
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between px-4 py-3 bg-white/5 hover:bg-white/10 transition text-left text-xs font-semibold text-gray-300 focus:outline-none"
            >
                <div className="flex items-center gap-2">
                    <span className="text-indigo-400">🤖</span>
                    <span>{summary.agentName}</span>
                    <span className="text-[10px] bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full font-normal">
                        {workedText}
                    </span>
                </div>
                <span className="text-gray-500 text-[10px]">
                    {isOpen ? '▲' : '▼'}
                </span>
            </button>

            {/* Body */}
            {isOpen && (
                <div className="p-4 flex flex-col gap-2.5 bg-black/20 border-t border-white/5">
                    {summary.activities && summary.activities.map((act: any, idx: number) => {
                        if (act.type === 'thought') {
                            const sec = (act.meta?.durationMs / 1000).toFixed(1);
                            return (
                                <div key={idx} className="flex items-center gap-2 text-[11px] text-gray-400 ml-2">
                                    <span className="text-amber-400 text-xs">⚡</span>
                                    <span>{language === 'es' ? `Pensó durante ${sec}s` : `Thought for ${sec}s`}</span>
                                </div>
                            );
                        }
                        if (act.type === 'explore') {
                            const base = act.meta?.filename.split('/').pop() || act.meta?.filename;
                            return (
                                <div key={idx} className="flex items-center gap-2 text-[11px] text-gray-400 ml-2">
                                    <span className="text-sky-400 text-xs">📂</span>
                                    <span>{language === 'es' ? `Exploró el archivo:` : `Explored file:`} <code className="text-indigo-300 font-mono">{base}</code></span>
                                </div>
                            );
                        }
                        if (act.type === 'edit') {
                            const base = act.meta?.filename.split('/').pop() || act.meta?.filename;
                            const ext = act.meta?.ext || 'TS';
                            let extBg = 'bg-blue-500/10 text-blue-300 border-blue-500/20';
                            if (['PY'].includes(ext)) extBg = 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
                            if (['JSON'].includes(ext)) extBg = 'bg-amber-500/10 text-amber-300 border-amber-500/20';
                            if (['MD', 'TXT'].includes(ext)) extBg = 'bg-gray-500/10 text-gray-300 border-gray-500/20';

                            return (
                                <div key={idx} className="flex items-center gap-2 text-[11px] text-gray-300 ml-2">
                                    <span className="text-emerald-400 text-xs">✏️</span>
                                    <span>{language === 'es' ? 'Editó' : 'Edited'}</span>
                                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${extBg}`}>{ext}</span>
                                    <code className="text-gray-200 font-mono font-semibold">{base}</code>
                                    <span className="text-emerald-400 font-mono font-bold">+{act.meta?.added}</span>
                                    <span className="text-red-400 font-mono font-bold">-{act.meta?.deleted}</span>
                                </div>
                            );
                        }
                        return null;
                    })}
                </div>
            )}
        </div>
    );
}