import React, { useState } from 'react';
import type { EventLog } from '../../types';

interface Props {
    log: EventLog;
    t: any;
}

export default function CollapsibleLog({ log, t }: Props) {
    const [isExpanded, setIsExpanded] = useState(false);
    const shouldCollapse = log.message.length > 250;
    const displayMessage = shouldCollapse && !isExpanded
        ? log.message.slice(0, 250) + '...'
        : log.message;

    return (
        <div className="self-start max-w-[80%] flex flex-col gap-1 items-start animate-fade-in w-full">
            <span className="text-xs text-gray-400 font-semibold px-2">{log.agent}</span>
            <div className="bg-white/5 border border-white/5 rounded-2xl rounded-tl-sm px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap w-full relative">
                {displayMessage}
                {shouldCollapse && (
                    <button
                        type="button"
                        onClick={() => setIsExpanded(!isExpanded)}
                        className="mt-2 text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 transition focus:outline-none"
                    >
                        {isExpanded ? t.showLess : t.showMore}
                    </button>
                )}
            </div>
        </div>
    );
}