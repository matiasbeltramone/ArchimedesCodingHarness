export interface EventLog {
    agent: string;
    message: string;
    type: string;
    meta?: any;
}

export interface RunData {
    id: number;
    workspace_path: string;
    agent_name: string;
    prompt: string;
    response: string;
    status: string;
    turns_count: number;
    created_at: string;
}

export interface EventData {
    id: number;
    run_id: number;
    event_type: string;
    message: string;
    meta: any;
    created_at: string;
}

export type Phase = 'COACH' | 'ANALYST' | 'DEVELOPER' | 'VALIDATOR' | 'RELEASE';