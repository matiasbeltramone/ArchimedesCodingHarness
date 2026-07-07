import React from 'react';

export default function CompactActivity({ log }: { log: any }) {
    const { type, meta, message } = log;

    // Estilo base de terminal: monoespaciado, pequeño y sutil
    const baseClass = "text-[13px] font-mono flex items-start gap-3 py-0.5 animate-fade-in pl-12";

    if (type === 'agent_activity_explore') {
        if (meta?.isSearch) {
            return (
                <div className={baseClass}>
                    <span className="text-gray-500 mt-0.5">🔍</span>
                    <div className="text-gray-400">
                        Searched <span className="text-indigo-300 bg-indigo-500/10 px-1.5 py-0.5 rounded ml-1">{meta.query}</span>
                    </div>
                </div>
            );
        }

        const baseName = meta?.filename?.split('/').pop() || meta?.filename;
        const rangeStr = (meta?.start && meta?.end) ? `#L${meta.start}-${meta.end}` : '';

        return (
            <div className={baseClass}>
                <span className="text-sky-500/70 mt-0.5">⚛️</span>
                <div className="text-gray-400">
                    Analyzed <span className="text-indigo-300 ml-1">{baseName}</span><span className="text-gray-600 font-bold">{rangeStr}</span>
                </div>
            </div>
        );
    }

    if (type === 'agent_activity_edit') {
        const baseName = meta?.filename?.split('/').pop() || meta?.filename;
        const ext = meta?.ext || 'TS';

        return (
            <div className={baseClass}>
                <span className="text-emerald-500/70 mt-0.5">✏️</span>
                <div className="text-gray-300 flex items-center gap-2">
                    <span>Edited</span>
                    <span className="text-blue-400 font-bold text-[10px] uppercase">{ext}</span>
                    <span className="font-bold text-gray-200">{baseName}</span>
                    <span className="text-emerald-400 font-bold">+{meta?.added || 0}</span>
                    <span className="text-rose-400 font-bold">-{meta?.deleted || 0}</span>
                </div>
            </div>
        );
    }

    if (type === 'agent_activity_thought') {
        return (
            <div className={baseClass}>
                <span className="text-amber-500/70 mt-0.5">⚡</span>
                <div className="text-gray-400">
                    {meta?.durationMs
                        ? `Thought for ${(meta.durationMs / 1000).toFixed(1)}s`
                        : `Thinking...`}
                </div>
            </div>
        );
    }

    if (type === 'info') {
        return (
            <div className={baseClass}>
                <span className="text-gray-600 mt-0.5">ℹ️</span>
                <div className="text-gray-500">{message}</div>
            </div>
        );
    }

    return null;
}