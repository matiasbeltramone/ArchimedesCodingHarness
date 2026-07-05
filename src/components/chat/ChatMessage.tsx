import React from 'react';
import type { EventLog } from '../../types';
import CollapsibleLog from '../ui/CollapsibleLog';
import AgentRunSummaryCard from '../ui/AgentRunSummaryCard';

interface Props {
    log: EventLog;
    translations: any;
    language: string;
}

export default function ChatMessage({ log, translations: t, language }: Props) {
    // Mensajes del usuario
    if (log.type === 'user') {
        return (
            <div className="self-end max-w-[80%] flex flex-col gap-1 items-end animate-fade-in">
                <span className="text-xs text-gray-400 font-semibold px-2">{t.you}</span>
                <div className="bg-indigo-600 text-white rounded-2xl rounded-tr-sm px-4 py-3 text-sm leading-relaxed shadow-lg shadow-indigo-600/10 flex flex-col gap-2">
                    {log.meta?.image && (
                        <img
                            src={log.meta.image}
                            alt="Uploaded content"
                            className="max-w-xs max-h-48 rounded-lg object-contain border border-white/10"
                        />
                    )}
                    {log.message && <div>{log.message}</div>}
                </div>
            </div>
        );
    }

    // Respuestas directas
    if (log.type === 'response') {
        return <CollapsibleLog log={log} t={t} />;
    }

    // Tarjeta resumen del agente
    if (log.type === 'agent_run_summary') {
        return <AgentRunSummaryCard summary={log.meta} t={t} language={language} />;
    }

    // Actividades en tiempo real
    if (log.type === 'agent_activity_explore') {
        const base = log.meta?.filename.split('/').pop() || log.meta?.filename;
        return (
            <div className="self-center w-full max-w-xl flex items-center gap-2 text-[11px] text-gray-500 py-1 px-4 animate-fade-in">
                <span>📂</span> {language === 'es' ? 'Explorando' : 'Explored'}: <span className="font-mono text-gray-400">{base}</span>
            </div>
        );
    }

    if (log.type === 'agent_activity_edit') {
        const base = log.meta?.filename.split('/').pop() || log.meta?.filename;
        const ext = log.meta?.ext || 'TS';
        let extBg = 'bg-blue-500/10 text-blue-300 border-blue-500/20';
        if (['PY'].includes(ext)) extBg = 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20';
        if (['JSON'].includes(ext)) extBg = 'bg-amber-500/10 text-amber-300 border-amber-500/20';
        if (['MD', 'TXT'].includes(ext)) extBg = 'bg-gray-500/10 text-gray-300 border-gray-500/20';
        return (
            <div className="self-center w-full max-w-xl flex items-center gap-2 text-[11px] text-gray-300 py-1 px-4 animate-fade-in">
                <span>✏️</span> {language === 'es' ? 'Editando' : 'Editing'} <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${extBg}`}>{ext}</span> <span className="font-mono text-gray-200">{base}</span> <span className="text-emerald-400 font-bold">+{log.meta?.added}</span> <span className="text-red-400 font-bold">-{log.meta?.deleted}</span>
            </div>
        );
    }

    if (log.type === 'agent_activity_thought') {
        const sec = (log.meta?.durationMs / 1000).toFixed(1);
        return (
            <div className="self-center w-full max-w-xl flex items-center gap-2 text-[11px] text-gray-500 py-1 px-4 animate-fade-in">
                <span>⚡</span> {language === 'es' ? `Pensando por ${sec}s` : `Thought for ${sec}s`}
            </div>
        );
    }

    // Logs genéricos del sistema decorados
    let colorClasses = "text-gray-400 border-white/5 bg-white/5";
    if (log.type === 'action') colorClasses = "text-sky-400 border-sky-500/20 bg-sky-500/5";
    if (log.type === 'success' || log.type === 'finish_success') colorClasses = "text-emerald-400 border-emerald-500/20 bg-emerald-500/5";
    if (log.type === 'warning') colorClasses = "text-amber-400 border-amber-500/20 bg-amber-500/5";
    if (log.type === 'error' || log.type === 'finish_error') colorClasses = "text-red-400 border-red-500/20 bg-red-500/5";

    return (
        <div className={`self-center w-full max-w-xl text-center border rounded-lg py-2 px-4 text-xs font-medium flex items-center justify-center gap-2 ${colorClasses}`}>
            <span>⚙️</span> [{log.agent}]: {log.message}
        </div>
    );
}