import React, { useState } from 'react';
import { api } from '../../services/api'; // Ajusta el path según tu estructura
import DiffViewer from './DiffViewer';

interface Props {
    log: any;
    translations: any;
    language: string;
    isOrchestratorRunning?: boolean;
}

export default function ActionApproval({ log, translations, language, isOrchestratorRunning = true }: Props) {
    const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Extraemos los datos del meta enviados por tools.ts
    const { actionId, nombreArchivo, contenido, comando } = log.meta || {};
    const isWriteAction = log.type === 'require_confirmation_file';
    const isCommandAction = log.type === 'require_confirmation_command';
    const isDeleteAction = log.type === 'require_confirmation_file_delete';

    // Auto-reject if the orchestrator finished and this is still pending
    React.useEffect(() => {
        if (!isOrchestratorRunning && status === 'pending') {
            setStatus('rejected');
        }
    }, [isOrchestratorRunning, status]);

    const handleDecision = async (approved: boolean) => {
        if (!actionId) return;
        setIsSubmitting(true);
        try {
            await api.approveAction(actionId, approved);
            setStatus(approved ? 'approved' : 'rejected');
        } catch (error: any) {
            console.error("Error confirming action:", error);
            // If the backend returns 404, the action has already been resolved/expired.
            // Auto-dismiss the dialog as 'expired' to prevent a zombie approval card.
            setStatus('rejected');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (status !== 'pending') {
        return (
            <div className={`self-start max-w-[85%] flex items-center gap-2 px-4 py-2 rounded-lg border ${status === 'approved'
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                } text-xs font-bold animate-fade-in`}>
                {status === 'approved' ? '✓ ' + translations.writeApproved : '✗ ' + translations.writeRejected}
            </div>
        );
    }

    return (
        <div className="self-start w-full max-w-3xl flex flex-col gap-3 items-start animate-fade-in my-2">
            <div className="w-full bg-black/40 border border-indigo-500/30 rounded-2xl p-5 shadow-2xl backdrop-blur-md relative overflow-hidden">

                {/* Indicador visual de alerta */}
                <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>

                <div className="flex items-center gap-2 mb-4">
                    <span className="text-indigo-400">⚠️</span>
                    <h3 className="font-semibold text-gray-200 text-sm">
                        {isWriteAction && translations.confirmWriteTitle}
                        {isCommandAction && translations.confirmCommandTitle}
                        {isDeleteAction && translations.confirmDeleteTitle}
                    </h3>
                </div>

                {/* Renderizado Condicional según el tipo de acción */}
                <div className="mb-5">
                    {isWriteAction && contenido && (
                        <DiffViewer diffText={contenido} filename={nombreArchivo} />
                    )}

                    {isCommandAction && comando && (
                        <div className="bg-black/50 p-3 rounded-lg border border-white/5 font-mono text-sm text-amber-300">
                            $ {comando}
                        </div>
                    )}

                    {isDeleteAction && nombreArchivo && (
                        <div className="bg-rose-500/10 p-3 rounded-lg border border-rose-500/20 text-rose-300 text-sm">
                            <span className="font-bold">Eliminar:</span> {nombreArchivo}
                        </div>
                    )}
                </div>

                {/* Botonera de Acción */}
                <div className="flex justify-end gap-3 border-t border-white/10 pt-4">
                    <button
                        onClick={() => handleDecision(false)}
                        disabled={isSubmitting}
                        className="px-4 py-2 rounded-lg text-xs font-bold bg-white/5 text-gray-300 hover:bg-rose-500/20 hover:text-rose-400 border border-transparent hover:border-rose-500/30 transition-all disabled:opacity-50"
                    >
                        {translations.rejectBtn}
                    </button>

                    <button
                        onClick={() => handleDecision(true)}
                        disabled={isSubmitting}
                        className="px-6 py-2 rounded-lg text-xs font-bold bg-indigo-500 text-white hover:bg-indigo-400 shadow-lg shadow-indigo-500/20 transition-all disabled:opacity-50"
                    >
                        {isSubmitting ? 'Procesando...' : translations.approveWriteBtn}
                    </button>
                </div>
            </div>
        </div>
    );
}