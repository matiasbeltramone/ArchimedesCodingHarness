import { useState } from 'react';
import type { EventLog } from '../../types';
import { api } from '../../services/api';

interface Props {
    log: EventLog;
    translations: any;
    language: string;
}

function DiffViewer({ diffText }: { diffText: string }) {
    if (!diffText) return null;
    const lines = diffText.split('\n');
    let addedCount = 0;
    let deletedCount = 0;

    lines.forEach(line => {
        if (line.startsWith('+')) addedCount++;
        else if (line.startsWith('-')) deletedCount++;
    });

    return (
        <div className="flex flex-col gap-2 w-full mt-2">
            <div className="flex items-center justify-between text-xs text-gray-400 bg-white/5 px-3 py-2 rounded-xl border border-white/10">
                <span className="font-semibold text-gray-300">Modifications Summary:</span>
                <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1 font-medium text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                        +{addedCount} {addedCount === 1 ? 'line' : 'lines'}
                    </span>
                    <span className="flex items-center gap-1 font-medium text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">
                        <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
                        -{deletedCount} {deletedCount === 1 ? 'line' : 'lines'}
                    </span>
                </div>
            </div>
            <div className="bg-black/70 border border-white/10 rounded-xl overflow-hidden font-mono text-[11px] leading-relaxed max-h-72 overflow-y-auto shadow-inner text-left">
                {lines.map((line, idx) => {
                    let className = "text-gray-400 px-3 py-[2px] whitespace-pre-wrap font-sans";
                    if (line.startsWith('+')) {
                        className = "bg-emerald-500/10 text-emerald-300 border-l-2 border-emerald-500/80 px-3 py-[2px] whitespace-pre font-mono font-medium";
                    } else if (line.startsWith('-')) {
                        className = "bg-rose-500/10 text-rose-300 border-l-2 border-rose-500/80 px-3 py-[2px] whitespace-pre font-mono font-medium";
                    } else if (line.startsWith('@@')) {
                        className = "bg-indigo-950/40 text-indigo-300 border-y border-white/5 font-semibold px-3 py-1 my-1 block font-mono";
                    } else if (line.startsWith(' ')) {
                        className = "text-gray-400 px-3 py-[2px] whitespace-pre font-mono";
                    }
                    return (
                        <div key={idx} className={className}>
                            {line}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default function ActionApproval({ log, translations: t, language }: Props) {
    const [status, setStatus] = useState<'approved' | 'rejected' | null>(null);
    const [feedback, setFeedback] = useState('');

    const actionId = log.meta?.actionId;

    const handleApprove = async (approved: boolean) => {
        if (!actionId) return;
        try {
            await api.approveAction(actionId, approved, feedback);
            setStatus(approved ? 'approved' : 'rejected');
        } catch (err) {
            console.error(err);
            alert(t.approveConnectionError);
        }
    };

    if (!actionId) return null;

    // 1. ESCRITURA DE ARCHIVO
    if (log.type === 'require_confirmation_file') {
        return (
            <div className="self-center w-full max-w-xl bg-gray-950/60 border border-amber-500/30 rounded-2xl p-5 flex flex-col gap-4 shadow-xl backdrop-blur-xl animate-fade-in my-2">
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                    <div className="flex items-center gap-2">
                        <span className="text-amber-400 text-lg">📝</span>
                        <span className="font-bold text-sm text-amber-200">{t.confirmWriteTitle}</span>
                    </div>
                    <span className="text-xs text-gray-500 font-mono">{log.agent}</span>
                </div>

                <div className="flex flex-col gap-2 text-left">
                    <div className="text-xs text-gray-400 flex items-center justify-between">
                        <div>
                            <span className="font-semibold text-gray-300">{t.fileLabel}</span>{' '}
                            <span className="font-mono text-amber-300 bg-amber-500/5 px-2 py-0.5 rounded border border-amber-500/10">
                                {log.meta?.nombreArchivo}
                            </span>
                        </div>
                    </div>
                    <div className="text-xs text-gray-400 flex flex-col gap-1">
                        <span className="font-semibold text-gray-300">{t.contentLabel}</span>
                        <DiffViewer diffText={log.meta?.contenido} />
                    </div>
                </div>

                {status ? (
                    <div className={`text-center py-2 rounded-xl text-xs font-bold border ${status === 'approved' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                        {status === 'approved' ? t.writeApproved : t.writeRejected}
                    </div>
                ) : (
                    <div className="flex gap-3 justify-end mt-2">
                        <button
                            type="button"
                            onClick={() => handleApprove(false)}
                            className="bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/20 text-gray-300 hover:text-red-400 px-4 py-2 rounded-xl text-xs font-semibold transition"
                        >
                            {t.rejectBtn}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleApprove(true)}
                            className="bg-amber-500 hover:bg-amber-400 text-gray-950 px-5 py-2 rounded-xl text-xs font-bold transition shadow-lg shadow-amber-500/10"
                        >
                            {t.approveWriteBtn}
                        </button>
                    </div>
                )}
            </div>
        );
    }

    // 2. CONFIRMACIÓN DE FASE (TRANSICIÓN DE AGENTES)
    if (log.type === 'require_confirmation_phase') {
        return (
            <div className="self-center w-full max-w-xl bg-gray-950/60 border border-indigo-500/30 rounded-2xl p-5 flex flex-col gap-4 shadow-xl backdrop-blur-xl animate-fade-in my-2">
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                    <div className="flex items-center gap-2">
                        <span className="text-indigo-400 text-lg">⏳</span>
                        <span className="font-bold text-sm text-indigo-200">{t.confirmPhaseTitle}</span>
                    </div>
                    <span className="text-xs text-gray-500 font-mono">{language === 'es' ? 'Orquestador' : 'Orchestrator'}</span>
                </div>

                <div className="flex flex-col gap-1 text-center py-2">
                    <div className="text-xs text-gray-400">{t.requestedPhase}</div>
                    <div className="text-base font-bold text-indigo-300">{log.meta?.fase}</div>
                    <div className="text-xs text-gray-500 mt-1">
                        {t.assignedAgent} <span className="font-mono text-indigo-400">{log.meta?.agentName}</span>
                    </div>
                </div>

                {!status && (
                    <div className="flex flex-col gap-1 text-left">
                        <label className="text-[10px] text-gray-400 font-semibold uppercase tracking-wider">{t.commentsLabel}</label>
                        <textarea
                            value={feedback}
                            onChange={e => setFeedback(e.target.value)}
                            className="w-full bg-black/40 border border-white/5 rounded-lg p-2.5 text-xs text-gray-300 placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition leading-relaxed resize-none h-16 font-sans"
                            placeholder={t.commentsPlaceholder}
                        />
                    </div>
                )}

                {status ? (
                    <div className={`text-center py-2 rounded-xl text-xs font-bold border ${status === 'approved' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                        {status === 'approved'
                            ? `${t.phaseStarted} ${feedback ? `(${language === 'es' ? 'con ajustes' : 'with adjustments'}: "${feedback}")` : ''}`
                            : t.phaseCancelled}
                    </div>
                ) : (
                    <div className="flex gap-3 justify-center mt-2">
                        <button
                            type="button"
                            onClick={() => handleApprove(false)}
                            className="bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/20 text-gray-300 hover:text-red-400 px-5 py-2.5 rounded-xl text-xs font-semibold transition"
                        >
                            {t.stopCycleBtn}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleApprove(true)}
                            className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-xl text-xs font-bold transition shadow-lg shadow-indigo-600/20"
                        >
                            {t.startPhaseBtn}
                        </button>
                    </div>
                )}
            </div>
        );
    }

    // 3. BORRADO DE ARCHIVO
    if (log.type === 'require_confirmation_file_delete') {
        return (
            <div className="self-center w-full max-w-xl bg-gray-950/60 border border-red-500/30 rounded-2xl p-5 flex flex-col gap-4 shadow-xl backdrop-blur-xl animate-fade-in my-2">
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                    <div className="flex items-center gap-2">
                        <span className="text-red-400 text-lg">🗑️</span>
                        <span className="font-bold text-sm text-red-200">{t.confirmDeleteTitle}</span>
                    </div>
                    <span className="text-xs text-gray-500 font-mono">{log.agent}</span>
                </div>

                <div className="flex flex-col gap-1 text-left">
                    <div className="text-xs text-gray-400">
                        {t.deleteConfirmText}
                    </div>
                    <div className="text-sm font-bold text-red-300 mt-1 font-mono">
                        {log.meta?.nombreArchivo}
                    </div>
                </div>

                {status ? (
                    <div className={`text-center py-2 rounded-xl text-xs font-bold border ${status === 'approved' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                        {status === 'approved' ? t.deleteApproved : t.deleteRejected}
                    </div>
                ) : (
                    <div className="flex gap-3 justify-end mt-2">
                        <button
                            type="button"
                            onClick={() => handleApprove(false)}
                            className="bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/20 text-gray-300 hover:text-red-400 px-4 py-2 rounded-xl text-xs font-semibold transition"
                        >
                            {t.rejectBtn}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleApprove(true)}
                            className="bg-red-600 hover:bg-red-500 text-white px-5 py-2 rounded-xl text-xs font-bold transition shadow-lg shadow-red-600/20"
                        >
                            {t.deleteBtn}
                        </button>
                    </div>
                )}
            </div>
        );
    }

    // 4. EJECUCIÓN DE COMANDO
    if (log.type === 'require_confirmation_command') {
        return (
            <div className="self-center w-full max-w-xl bg-gray-950/60 border border-amber-500/30 rounded-2xl p-5 flex flex-col gap-4 shadow-xl backdrop-blur-xl animate-fade-in my-2">
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                    <div className="flex items-center gap-2">
                        <span className="text-amber-400 text-lg">💻</span>
                        <span className="font-bold text-sm text-amber-200">{t.confirmCommandTitle}</span>
                    </div>
                    <span className="text-xs text-gray-500 font-mono">{log.agent}</span>
                </div>

                <div className="flex flex-col gap-1 text-left">
                    <div className="text-xs text-gray-400">
                        {t.commandConfirmText}
                    </div>
                    <pre className="bg-black/40 border border-white/5 rounded-lg p-3 font-mono text-xs text-gray-300 overflow-x-auto whitespace-pre-wrap leading-relaxed mt-1">
                        {log.meta?.comando}
                    </pre>
                </div>

                {status ? (
                    <div className={`text-center py-2 rounded-xl text-xs font-bold border ${status === 'approved' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                        {status === 'approved' ? t.commandApproved : t.commandRejected}
                    </div>
                ) : (
                    <div className="flex gap-3 justify-end mt-2">
                        <button
                            type="button"
                            onClick={() => handleApprove(false)}
                            className="bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/20 text-gray-300 hover:text-red-400 px-4 py-2 rounded-xl text-xs font-semibold transition"
                        >
                            {t.rejectBtn}
                        </button>
                        <button
                            type="button"
                            onClick={() => handleApprove(true)}
                            className="bg-amber-500 hover:bg-amber-400 text-gray-950 px-5 py-2 rounded-xl text-xs font-bold transition shadow-lg shadow-amber-500/10"
                        >
                            {t.runCommandBtn}
                        </button>
                    </div>
                )}
            </div>
        );
    }

    return null;
}