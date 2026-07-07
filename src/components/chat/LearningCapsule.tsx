import React, { useState } from 'react';

interface Props {
    log: any;
    translations: any;
    language: string;
}

export default function LearningCapsule({ log, translations, language }: Props) {
    const [isExpanded, setIsExpanded] = useState(false);

    // AgentSocrates suele generar textos medianos. Mostramos un preview atractivo.
    const isLong = log.message.length > 150;
    const displayMessage = isLong && !isExpanded
        ? log.message.slice(0, 150) + '...'
        : log.message;

    return (
        <div className="self-center w-full max-w-3xl my-6 animate-fade-in">
            <div className="bg-gradient-to-r from-amber-500/10 to-orange-500/5 border border-amber-500/30 rounded-2xl p-5 shadow-lg backdrop-blur-md relative overflow-hidden group transition-all duration-300 hover:border-amber-500/50">

                {/* Decoración visual */}
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>

                <div className="flex items-start gap-4 relative z-10">
                    <div className="flex-shrink-0 w-10 h-10 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-xl shadow-inner">
                        🦉
                    </div>

                    <div className="flex-1 pt-1">
                        <h4 className="text-amber-400 font-bold text-xs uppercase tracking-wider mb-2">
                            Socratic Insight
                        </h4>

                        <div className="text-amber-100/90 text-sm leading-relaxed whitespace-pre-wrap font-medium">
                            {displayMessage}
                        </div>

                        {isLong && (
                            <button
                                onClick={() => setIsExpanded(!isExpanded)}
                                className="mt-3 text-xs font-bold text-amber-500 hover:text-amber-400 flex items-center gap-1 transition-colors focus:outline-none"
                            >
                                {isExpanded ? '▲ ' + translations.showLess : '▼ Profundizar'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}