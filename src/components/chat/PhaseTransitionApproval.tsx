import React, { useState } from 'react';
import { api } from '../../services/api';

interface Props {
    log: any;
    translations: any;
    language: string;
}

export default function PhaseTransitionApproval({ log, translations, language }: Props) {
    const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Extract event metadata (assuming the backend sends the current specification in currentSpec)
    const { actionId, requestedPhase, assignedAgent, currentSpec } = log.meta || {};

    // Local state to allow editing the technical plan
    const [editedSpec, setEditedSpec] = useState(currentSpec || '');

    const handleDecision = async (approved: boolean) => {
        if (!actionId) return;
        setIsSubmitting(true);
        try {
            // Send editedSpec back to the backend along with the approval
            await api.approveAction(actionId, approved, editedSpec);
            setStatus(approved ? 'approved' : 'rejected');
        } catch (error) {
            console.error("Error confirmando la transición de fase:", error);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (status !== 'pending') {
        return (
            <div className="self-center w-full max-w-3xl flex flex-col gap-3 animate-fade-in my-6">
                {/* Status banner */}
                <div className={`flex items-center justify-center gap-2 px-4 py-3 rounded-xl border ${status === 'approved'
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                        : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                    } text-sm font-bold shadow-lg`}>
                    {status === 'approved' ? '✓ ✓ ' + (translations.phaseStarted || 'PHASE STARTED') : '✗ ' + (translations.phaseCancelled || 'Phase Cancelled')}
                </div>

                {/* Keep spec visible after approval */}
                <div className="w-full bg-indigo-950/30 border border-indigo-500/20 rounded-2xl p-6 shadow-xl backdrop-blur-md relative overflow-hidden opacity-90">
                    <div className="flex items-center gap-2 mb-3 pb-3 border-b border-indigo-500/15">
                        <span className="text-lg">🧠</span>
                        <h3 className="font-bold text-gray-300 text-sm">
                            {status === 'approved'
                                ? (translations.confirmPhaseTitle || 'Approved Technical Specification')
                                : (translations.confirmPhaseTitle || 'Cancelled Technical Specification')}
                        </h3>
                        <span className="ml-auto text-xs text-gray-500 font-mono">{assignedAgent || 'AgentAnalyst'} ➔ {requestedPhase || 'AgentDeveloper'}</span>
                    </div>
                    <pre className="w-full bg-black/30 border border-white/5 rounded-xl p-4 text-gray-300 font-mono text-[12px] leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-64 overflow-y-auto shadow-inner">
                        {editedSpec || '(no specification)'}
                    </pre>
                </div>
            </div>
        );
    }

    return (
        <div className="self-center w-full max-w-3xl flex flex-col gap-3 items-start animate-fade-in my-6">
            <div className="w-full bg-indigo-950/40 border border-indigo-500/50 rounded-2xl p-6 shadow-2xl backdrop-blur-md relative overflow-hidden">

                {/* Checkpoint Header */}
                <div className="flex items-center gap-3 mb-4 border-b border-indigo-500/20 pb-4">
                    <span className="text-3xl">🧠</span>
                    <div>
                        <h3 className="font-bold text-gray-100 text-lg">
                            {translations.confirmPhaseTitle || 'Revisión de Especificación Técnica'}
                        </h3>
                        <p className="text-indigo-300 text-xs mt-1">
                            {translations.assignedAgent || 'De:'} <span className="font-semibold text-indigo-100">{assignedAgent || 'AgentAnalyst'}</span> ➔ {translations.requestedPhase || 'Hacia:'} <span className="font-semibold text-indigo-100">{requestedPhase || 'AgentDeveloper'}</span>
                        </p>
                    </div>
                </div>

                {/* Specification Editor */}
                <div className="mb-5">
                    <label className="block text-gray-300 text-sm font-semibold mb-2">
                        {translations.commentsLabel || 'Edita y ajusta la especificación antes de autorizar el desarrollo:'}
                    </label>
                    <textarea
                        value={editedSpec}
                        onChange={(e) => setEditedSpec(e.target.value)}
                        className="w-full h-72 bg-black/50 border border-white/10 rounded-xl p-4 text-gray-200 font-mono text-[13px] leading-relaxed focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all resize-y shadow-inner"
                        placeholder={translations.commentsPlaceholder || 'Revisando especificación técnica...'}
                        spellCheck="false"
                    />
                </div>

                {/* Action Buttons */}
                <div className="flex justify-end gap-3 pt-2">
                    <button
                        onClick={() => handleDecision(false)}
                        disabled={isSubmitting}
                        className="px-5 py-2.5 rounded-xl text-sm font-bold bg-white/5 text-gray-300 hover:bg-rose-500/20 hover:text-rose-400 border border-transparent hover:border-rose-500/30 transition-all disabled:opacity-50"
                    >
                        {translations.stopCycleBtn || 'Cancelar Desarrollo'}
                    </button>

                    <button
                        onClick={() => handleDecision(true)}
                        disabled={isSubmitting}
                        className="px-6 py-2.5 rounded-xl text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-500 shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-50 flex items-center gap-2"
                    >
                        {isSubmitting ? 'Procesando...' : (translations.startPhaseBtn || 'Aprobar e Iniciar Desarrollo')}
                    </button>
                </div>
            </div>
        </div>
    );
}