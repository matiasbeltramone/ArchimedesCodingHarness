import { useState, useEffect } from 'react';
import { api } from '../services/api';
import type { EventLog, Phase } from '../types';

function appendNewEvents(prevLogs: EventLog[], newEvents: EventLog[]): EventLog[] {
    const combined = [...prevLogs, ...newEvents];
    const finishedAgents = newEvents
        .filter(e => e.type === 'agent_run_summary')
        .map(e => e.agent);
    if (finishedAgents.length > 0) {
        return combined.filter(e => !(finishedAgents.includes(e.agent) && e.type.startsWith('agent_activity_')));
    }
    return combined;
}

export function useAgentPolling() {
    const [logs, setLogs] = useState<EventLog[]>([]);
    const [isRunning, setIsRunning] = useState(false);
    const [activeAgent, setActiveAgent] = useState<string | null>(null);
    const [currentPhase, setCurrentPhase] = useState<Phase>('COACH');

    // Polling de eventos
    useEffect(() => {
        const interval = setInterval(async () => {
            try {
                const newEvents: EventLog[] = await api.fetchEvents();
                if (newEvents.length > 0) {
                    setLogs(prev => appendNewEvents(prev, newEvents));

                    const lastAction = [...newEvents].reverse().find(e => e.type === 'action');
                    if (lastAction) {
                        setActiveAgent(lastAction.agent);
                    }

                    const hasFinished = newEvents.some(e => e.type === 'finish_success' || e.type === 'finish_error');
                    if (hasFinished) {
                        setIsRunning(false);
                        setActiveAgent(null);
                    }
                }
            } catch (error) {
                // Fallo silencioso para no spammar la consola en caso de micro-cortes
            }
        }, 1000);

        return () => clearInterval(interval);
    }, []);

    const addLog = (log: EventLog) => setLogs(prev => [...prev, log]);

    return {
        logs,
        setLogs,
        addLog,
        isRunning,
        setIsRunning,
        activeAgent,
        currentPhase,
        setCurrentPhase
    };
}