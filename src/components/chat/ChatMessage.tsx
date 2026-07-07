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

    // Intelligent separation of content: technical Markdown vs insights JSON
    let messageContent = log.message;
    let insights = null;

    if (log.agent === 'AgentCoach' && log.message.includes('"insights":')) {
        try {
            const jsonMatch = log.message.match(/\{[\s\S]*"insights"[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                insights = parsed.insights;
                messageContent = log.message.replace(jsonMatch[0], '');
            }
        } catch (e) { /* If parsing fails, keep the original message */ }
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
        <div className="self-start w-full animate-fade-in mb-4">
            <span className="text-xs text-gray-400 font-semibold px-2 block mb-1">{log.agent}</span>
            <div className="bg-white/5 border border-white/10 rounded-2xl rounded-tl-sm px-5 py-3 text-sm text-gray-300 leading-relaxed overflow-hidden">

                {/* Technical Response */}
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
                        {messageContent}
                    </ReactMarkdown>
                </div>

                {/* Insights Cards (only if they exist) */}
                {insights && insights.length > 0 && (
                    <LearningInsightsCard insights={insights} />
                )}
            </div>
        </div>
    );
}