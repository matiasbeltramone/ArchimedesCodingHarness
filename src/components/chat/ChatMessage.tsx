import React from 'react';
import ReactMarkdown from 'react-markdown';
import LearningCapsule from './LearningCapsule';
import LearningInsightsCard from './LearningInsightsCard';

interface Props {
    log: any;
    translations: any;
    language: string;
}

export default function ChatMessage({ log, translations, language }: Props) {
    const isUser = log.type === 'user' || log.agent === 'Tú' || log.agent === 'You';

    if (log.agent === 'AgentSocrates') return <LearningCapsule log={log} translations={translations} language={language} />;

    // Renderizado condicional de Insights (Si es JSON y tiene formato correcto)
    if (log.agent === 'AgentCoach' && log.message.includes('"insights":')) {
        try {
            const jsonStr = log.message.substring(log.message.indexOf('{'), log.message.lastIndexOf('}') + 1);
            const parsed = JSON.parse(jsonStr);
            return (
                <div className="self-start w-full max-w-[85%] animate-fade-in mb-4">
                    <p className="text-gray-300 text-sm mb-4 leading-relaxed">{parsed.summary}</p>
                    {parsed.insights && <LearningInsightsCard insights={parsed.insights} />}
                </div>
            );
        } catch (e) { /* Si falla el parseo, sigue al markdown normal */ }
    }

    if (isUser) {
        return (
            <div className="self-end max-w-[80%] flex flex-col gap-1 items-end animate-fade-in mb-4">
                <span className="text-xs text-indigo-300 font-semibold px-2">{log.agent}</span>
                <div className="bg-indigo-600/20 border border-indigo-500/30 text-white rounded-2xl rounded-tr-sm px-5 py-3 shadow-md">
                    <p className="text-sm leading-relaxed">{log.message}</p>
                </div>
            </div>
        );
    }

    return (
        <div className="self-start max-w-[85%] flex flex-col gap-1 items-start animate-fade-in mb-4 w-full">
            <span className="text-xs text-gray-400 font-semibold px-2">{log.agent}</span>
            <div className="bg-white/5 border border-white/10 rounded-2xl rounded-tl-sm px-5 py-3 text-sm text-gray-300 leading-relaxed overflow-hidden">
                <div className="markdown-body">
                    <ReactMarkdown
                        components={{
                            code: (props: any) => {
                                const { children, className, inline, ...rest } = props;
                                if (inline || !String(children).includes('\n')) {
                                    return <code className="bg-white/10 text-indigo-300 px-1 py-0.5 rounded font-mono text-xs border border-white/5 mx-0.5" {...rest}>{children}</code>;
                                }
                                return <pre className="p-3 my-3 bg-black/60 rounded-xl border border-white/10 overflow-x-auto text-indigo-200 font-mono text-xs shadow-inner"><code className={className} {...rest}>{children}</code></pre>;
                            }
                        }}
                    >
                        {log.message}
                    </ReactMarkdown>
                </div>
            </div>
        </div>
    );
}