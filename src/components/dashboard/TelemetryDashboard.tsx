import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import type { RunData, EventData } from '../../types';

interface Props {
    language: 'es' | 'en';
    onClose: () => void;
}

export default function TelemetryDashboard({ language, onClose }: Props) {
    const [data, setData] = useState<{ runs: RunData[]; events: EventData[] }>({ runs: [], events: [] });
    const [loading, setLoading] = useState(true);
    const [expandedRunId, setExpandedRunId] = useState<number | null>(null);
    const [activeTab, setActiveTab] = useState<'telemetry' | 'users' | 'sessions' | 'settings' | 'analytics' | 'welllit'>('telemetry');
    const [users, setUsers] = useState<{ id: number; email: string; role: 'admin' | 'user'; created_at: string }[]>([]);
    const [usersLoading, setUsersLoading] = useState(false);
    const [userError, setUserError] = useState('');
    const [sessions, setSessions] = useState<{ id: number; user_id: number; email: string; workspace_path: string; current_phase: string; learning_mode: boolean; updated_at: string }[]>([]);
    const [sessionsLoading, setSessionsLoading] = useState(false);
    const [selectedModel, setSelectedModel] = useState('google/gemma-4-e2b');
    const [externalGrounding, setExternalGrounding] = useState(false);
    const [settingsLoading, setSettingsLoading] = useState(false);
    const [settingsSaveSuccess, setSettingsSaveSuccess] = useState(false);
    const [settingsError, setSettingsError] = useState('');
    
    // Analytics & Surveys State
    const [analyticsData, setAnalyticsData] = useState<any>(null);
    const [analyticsLoading, setAnalyticsLoading] = useState(true);

    // Well-Lit Paths State
    interface WellLitPath {
        id?: number;
        title: string;
        description: string;
        category: string;
        pattern: string;
        example: string;
        tags: string[];
        created_at?: string;
        updated_at?: string;
    }
    const WELLLIT_CATEGORIES = ['general', 'frontend', 'backend', 'architecture', 'security', 'testing', 'devops', 'performance'];
    const [wellLitPaths, setWellLitPaths] = useState<WellLitPath[]>([]);
    const [wellLitLoading, setWellLitLoading] = useState(false);
    const [wellLitError, setWellLitError] = useState('');
    const [wellLitSaving, setWellLitSaving] = useState(false);
    const [showWellLitForm, setShowWellLitForm] = useState(false);
    const [editingPath, setEditingPath] = useState<WellLitPath | null>(null);
    const [wellLitForm, setWellLitForm] = useState<WellLitPath>({
        title: '', description: '', category: 'general', pattern: '', example: '', tags: []
    });
    const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});
    const [deletingId, setDeletingId] = useState<number | null>(null);

    const fetchTelemetry = async () => {
        setLoading(true);
        try {
            const json = await api.fetchTelemetry();
            setData(json);
        } catch (err) {
            console.error('Error fetching telemetry:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchUsers = async () => {
        setUsersLoading(true);
        setUserError('');
        try {
            const data = await api.fetchUsers();
            setUsers(data);
        } catch (err: any) {
            setUserError(err.message || 'Error fetching users');
        } finally {
            setUsersLoading(false);
        }
    };

    const fetchSessions = async () => {
        setSessionsLoading(true);
        try {
            const data = await api.fetchSessions();
            setSessions(data);
        } catch (err) {
            console.error('Error fetching sessions:', err);
        } finally {
            setSessionsLoading(false);
        }
    };

    const fetchAnalytics = async () => {
        setAnalyticsLoading(true);
        try {
            const data = await api.fetchAnalytics();
            setAnalyticsData(data);
        } catch (err) {
            console.error('Error fetching analytics:', err);
        } finally {
            setAnalyticsLoading(false);
        }
    };

    const fetchWellLitPaths = async () => {
        setWellLitLoading(true);
        setWellLitError('');
        try {
            const data = await api.fetchAdminWellLitPaths();
            setWellLitPaths(data);
            // Auto-expand all categories
            const cats: Record<string, boolean> = {};
            data.forEach((p: WellLitPath) => { cats[p.category] = true; });
            setExpandedCategories(cats);
        } catch (err: any) {
            setWellLitError(err.message || 'Error fetching well-lit paths');
        } finally {
            setWellLitLoading(false);
        }
    };

    const openCreateForm = () => {
        setEditingPath(null);
        setWellLitForm({ title: '', description: '', category: 'general', pattern: '', example: '', tags: [] });
        setShowWellLitForm(true);
        setWellLitError('');
    };

    const openEditForm = (path: WellLitPath) => {
        setEditingPath(path);
        setWellLitForm({ ...path });
        setShowWellLitForm(true);
        setWellLitError('');
    };

    const handleWellLitSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setWellLitSaving(true);
        setWellLitError('');
        try {
            if (editingPath?.id) {
                await api.updateWellLitPath(editingPath.id, wellLitForm);
            } else {
                await api.createWellLitPath(wellLitForm);
            }
            await fetchWellLitPaths();
            setShowWellLitForm(false);
        } catch (err: any) {
            setWellLitError(err.message || 'Error saving well-lit path');
        } finally {
            setWellLitSaving(false);
        }
    };

    const handleWellLitDelete = async (id: number) => {
        setDeletingId(id);
        try {
            await api.deleteWellLitPath(id);
            setWellLitPaths(prev => prev.filter(p => p.id !== id));
        } catch (err: any) {
            setWellLitError(err.message || 'Error deleting well-lit path');
        } finally {
            setDeletingId(null);
        }
    };

    const toggleCategory = (cat: string) => {
        setExpandedCategories(prev => ({ ...prev, [cat]: !prev[cat] }));
    };

    const wellLitByCategory = wellLitPaths.reduce((acc, p) => {
        const cat = p.category || 'general';
        if (!acc[cat]) acc[cat] = [];
        acc[cat].push(p);
        return acc;
    }, {} as Record<string, WellLitPath[]>);

    const CATEGORY_ICONS: Record<string, string> = {
        general: '🔆', frontend: '🖥️', backend: '⚙️', architecture: '🏛️',
        security: '🔒', testing: '🧪', devops: '🚀', performance: '⚡'
    };

    const handleToggleRole = async (userId: number, currentRole: 'admin' | 'user') => {
        const newRole = currentRole === 'admin' ? 'user' : 'admin';
        try {
            await api.updateUserRole(userId, newRole);
            setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u));
        } catch (err: any) {
            alert(err.message || 'Error updating user role');
        }
    };

    const fetchSettings = async () => {
        setSettingsLoading(true);
        setSettingsError('');
        try {
            const data = await api.fetchSystemSettings();
            setSelectedModel(data.llm_model);
            setExternalGrounding(data.external_grounding || false);
        } catch (err: any) {
            setSettingsError(err.message || 'Error fetching system settings');
        } finally {
            setSettingsLoading(false);
        }
    };

    const handleSaveSettings = async (e: React.FormEvent) => {
        e.preventDefault();
        setSettingsLoading(true);
        setSettingsError('');
        setSettingsSaveSuccess(false);
        try {
            await api.updateSystemSettings({ 
                llm_model: selectedModel,
                external_grounding: externalGrounding
            });
            setSettingsSaveSuccess(true);
            setTimeout(() => setSettingsSaveSuccess(false), 3000);
        } catch (err: any) {
            setSettingsError(err.message || 'Error updating system settings');
        } finally {
            setSettingsLoading(false);
        }
    };

    useEffect(() => {
        fetchTelemetry();
        fetchUsers();
        fetchSessions();
        fetchSettings();
        fetchAnalytics();
        fetchWellLitPaths();
    }, []);

    // Calculate statistics
    const totalRuns = data.runs.length;
    const successRuns = data.runs.filter(r => r.status === 'success').length;
    const abortedRuns = data.runs.filter(r => r.status === 'aborted').length;
    const errorRuns = data.runs.filter(r => r.status === 'error').length;
    const successRate = totalRuns > 0 ? Math.round((successRuns / totalRuns) * 100) : 0;

    const avgTurns = totalRuns > 0
        ? (data.runs.reduce((acc, r) => acc + (r.turns_count || 0), 0) / totalRuns).toFixed(1)
        : '0';

    return (
        <div className="flex-1 flex flex-col overflow-hidden max-w-7xl w-full mx-auto p-6 gap-6 relative z-0">
            {/* Top Title/Back Bar */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold text-gray-100 flex items-center gap-2">
                        <span>🛡️</span> {language === 'es' ? 'Panel de Administración' : 'Admin Control Panel'}
                    </h2>
                    <p className="text-xs text-gray-400 mt-1">
                        {language === 'es'
                            ? 'Monitorea la telemetría del sistema, ejecuciones de agentes y administra roles de usuario.'
                            : 'Monitor system telemetry, agent runs, and manage user roles.'}
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={activeTab === 'telemetry' ? fetchTelemetry : (activeTab === 'users' ? fetchUsers : (activeTab === 'sessions' ? fetchSessions : (activeTab === 'analytics' ? fetchAnalytics : (activeTab === 'welllit' ? fetchWellLitPaths : fetchSettings))))}
                        className="px-4 py-2 bg-white/5 border border-white/10 hover:bg-white/10 text-gray-200 text-xs font-bold rounded-xl transition flex items-center gap-1.5"
                    >
                        <span>🔄</span> {language === 'es' ? 'Actualizar' : 'Refresh'}
                    </button>
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-lg shadow-indigo-600/20"
                    >
                        <span>🚪</span> {language === 'es' ? 'Volver al Chat' : 'Back to Chat'}
                    </button>
                </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex border-b border-white/10 gap-6">
                <button
                    onClick={() => setActiveTab('telemetry')}
                    className={`pb-3 text-sm font-bold transition flex items-center gap-2 ${
                        activeTab === 'telemetry'
                            ? 'text-indigo-400 border-b-2 border-indigo-500'
                            : 'text-gray-400 hover:text-gray-200'
                    }`}
                >
                    <span>📊</span> {language === 'es' ? 'Telemetría de Agentes' : 'Agent Telemetry'}
                </button>
                <button
                    onClick={() => setActiveTab('users')}
                    className={`pb-3 text-sm font-bold transition flex items-center gap-2 ${
                        activeTab === 'users'
                            ? 'text-indigo-400 border-b-2 border-indigo-500'
                            : 'text-gray-400 hover:text-gray-200'
                    }`}
                >
                    <span>👥</span> {language === 'es' ? 'Gestión de Usuarios' : 'User Management'}
                </button>
                <button
                    onClick={() => setActiveTab('sessions')}
                    className={`pb-3 text-sm font-bold transition flex items-center gap-2 ${
                        activeTab === 'sessions'
                            ? 'text-indigo-400 border-b-2 border-indigo-500'
                            : 'text-gray-400 hover:text-gray-200'
                    }`}
                >
                    <span>💻</span> {language === 'es' ? 'Instancias Activas' : 'Active Instances'}
                </button>
                <button
                    onClick={() => setActiveTab('analytics')}
                    className={`pb-3 text-sm font-bold transition flex items-center gap-2 ${
                        activeTab === 'analytics'
                            ? 'text-indigo-400 border-b-2 border-indigo-500'
                            : 'text-gray-400 hover:text-gray-200'
                    }`}
                >
                    <span>📈</span> {language === 'es' ? 'Encuestas y Razonamiento' : 'Surveys & Analytics'}
                </button>
                <button
                    onClick={() => setActiveTab('welllit')}
                    className={`pb-3 text-sm font-bold transition flex items-center gap-2 ${
                        activeTab === 'welllit'
                            ? 'text-amber-400 border-b-2 border-amber-500'
                            : 'text-gray-400 hover:text-gray-200'
                    }`}
                >
                    <span>🔆</span> {language === 'es' ? 'Rutas Bien Iluminadas' : 'Well-Lit Paths'}
                </button>
                <button
                    onClick={() => setActiveTab('settings')}
                    className={`pb-3 text-sm font-bold transition flex items-center gap-2 ${
                        activeTab === 'settings'
                            ? 'text-indigo-400 border-b-2 border-indigo-500'
                            : 'text-gray-400 hover:text-gray-200'
                    }`}
                >
                    <span>⚙️</span> {language === 'es' ? 'Configuración' : 'Configuration'}
                </button>
            </div>

            {activeTab === 'telemetry' ? (
                <>
                    {/* Stats Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg shadow-black/20">
                            <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                                {language === 'es' ? 'Ejecuciones Totales' : 'Total Executions'}
                            </span>
                            <span className="text-3xl font-black text-gray-100">{totalRuns}</span>
                        </div>
                        <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg shadow-black/20">
                            <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest">
                                {language === 'es' ? 'Tasa de Éxito' : 'Success Rate'}
                            </span>
                            <span className="text-3xl font-black text-emerald-400">{successRate}%</span>
                        </div>
                        <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg shadow-black/20">
                            <span className="text-[10px] text-amber-400 font-bold uppercase tracking-widest">
                                {language === 'es' ? 'Promedio de Turnos' : 'Average Turns'}
                            </span>
                            <span className="text-3xl font-black text-amber-400">{avgTurns}</span>
                        </div>
                        <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg shadow-black/20">
                            <span className="text-[10px] text-rose-400 font-bold uppercase tracking-widest">
                                {language === 'es' ? 'Cancelados / Errores' : 'Aborted / Errors'}
                            </span>
                            <span className="text-3xl font-black text-rose-400">{abortedRuns + errorRuns}</span>
                        </div>
                    </div>

                    {/* Main Content Area */}
                    <div className="flex-1 flex gap-6 overflow-hidden">
                        {/* Left Side: Runs List */}
                        <div className="flex-1 bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl shadow-black/40">
                            <div className="p-4 border-b border-white/5 text-xs font-bold text-gray-300 bg-gray-950/20">
                                {language === 'es' ? 'Historial de Ejecuciones Recientes' : 'Recent Runs History'}
                            </div>

                            <div className="flex-1 overflow-y-auto">
                                {loading ? (
                                    <div className="flex items-center justify-center h-48 text-xs text-gray-400">
                                        <span className="animate-spin mr-2">🔄</span> Loading telemetry data...
                                    </div>
                                ) : data.runs.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center h-48 text-xs text-gray-500 gap-2">
                                        <span>📭</span> {language === 'es' ? 'No hay ejecuciones registradas en la base de datos.' : 'No run logs saved in the database yet.'}
                                    </div>
                                ) : (
                                    <div className="divide-y divide-white/5">
                                        {data.runs.map(run => {
                                            const isExpanded = expandedRunId === run.id;
                                            const runEvents = data.events.filter(e => e.run_id === run.id);
                                            const dateStr = new Date(run.created_at).toLocaleString();

                                            return (
                                                <div key={run.id} className="transition hover:bg-white/[0.02]">
                                                    {/* Run Header Row */}
                                                    <div
                                                        onClick={() => setExpandedRunId(isExpanded ? null : run.id)}
                                                        className="p-4 flex items-center justify-between cursor-pointer gap-4"
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${run.status === 'success' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' :
                                                                    run.status === 'aborted' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                                                                        run.status === 'error' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                                                                            'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                                                }`}>
                                                                {run.status.toUpperCase()}
                                                            </span>
                                                            <div>
                                                                <div className="text-xs font-bold text-gray-200">{run.agent_name}</div>
                                                                <div className="text-[10px] text-gray-500 mt-0.5 max-w-lg truncate">{run.prompt}</div>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-4 text-xs">
                                                            <span className="text-gray-400 text-[11px] font-medium">{run.turns_count} {language === 'es' ? 'turnos' : 'turns'}</span>
                                                            <span className="text-gray-500 text-[10px] hidden md:inline">{dateStr}</span>
                                                            <span className="text-gray-400">{isExpanded ? '▼' : '▶'}</span>
                                                        </div>
                                                    </div>

                                                    {/* Expanded Section showing reasoning and tool logs */}
                                                    {isExpanded && (
                                                        <div className="px-6 pb-6 pt-2 bg-gray-950/40 border-t border-white/5 flex flex-col gap-3">
                                                            <div className="text-[10px] text-indigo-300 font-bold uppercase tracking-wider mb-1">
                                                                {language === 'es' ? 'Detalles de Ejecución y Razonamiento' : 'Execution Details & Reasoning'}
                                                            </div>

                                                            {/* Raw Prompt */}
                                                            <div className="bg-white/5 border border-white/5 p-3.5 rounded-xl flex flex-col gap-1.5">
                                                                <span className="text-[9px] text-gray-400 font-bold uppercase">{language === 'es' ? 'Prompt Enviado' : 'Input Prompt'}</span>
                                                                <pre className="text-[11px] text-gray-300 font-mono whitespace-pre-wrap leading-relaxed">{run.prompt}</pre>
                                                            </div>

                                                            {/* Chronological Event Logs */}
                                                            <div className="flex flex-col gap-2">
                                                                <span className="text-[9px] text-gray-400 font-bold uppercase">{language === 'es' ? 'Traza de Eventos de Razonamiento' : 'Reasoning Events Trace'}</span>
                                                                {runEvents.length === 0 ? (
                                                                    <p className="text-xs text-gray-500 italic px-2">{language === 'es' ? 'No hay eventos de traza para esta ejecución.' : 'No detailed events logged for this execution.'}</p>
                                                                ) : (
                                                                    <div className="flex flex-col gap-1.5 pl-2 border-l border-white/10">
                                                                        {runEvents.map(event => {
                                                                            let bgClass = 'bg-white/5 border-white/5';
                                                                            let typeLabel = event.event_type.toUpperCase();

                                                                            if (event.event_type === 'thought') {
                                                                                bgClass = 'bg-indigo-500/5 border-indigo-500/10 text-indigo-200';
                                                                                typeLabel = 'THOUGHT (RAZONAMIENTO)';
                                                                            } else if (event.event_type === 'tool_call') {
                                                                                bgClass = 'bg-amber-500/5 border-amber-500/10 text-amber-200';
                                                                                typeLabel = 'TOOL CALL (LLAMADA)';
                                                                            } else if (event.event_type === 'tool_response') {
                                                                                bgClass = 'bg-emerald-500/5 border-emerald-500/10 text-emerald-200';
                                                                                typeLabel = 'TOOL OUTPUT (RESPUESTA)';
                                                                            } else if (event.event_type === 'error') {
                                                                                bgClass = 'bg-rose-500/5 border-rose-500/10 text-rose-300 font-semibold';
                                                                                typeLabel = 'CRITICAL ERROR / ABORT';
                                                                            }

                                                                            return (
                                                                                <div key={event.id} className={`p-2.5 rounded-lg border text-[11px] font-mono leading-relaxed ${bgClass}`}>
                                                                                    <div className="flex items-center justify-between text-[9px] opacity-75 font-bold mb-1">
                                                                                        <span>[{typeLabel}]</span>
                                                                                        <span>{new Date(event.created_at).toLocaleTimeString()}</span>
                                                                                    </div>
                                                                                    <div className="whitespace-pre-wrap">{event.message}</div>
                                                                                    {event.meta && Object.keys(event.meta).length > 0 && (
                                                                                        <details className="mt-1.5 opacity-80 cursor-pointer">
                                                                                            <summary className="text-[9px] font-sans font-bold hover:underline">
                                                                                                {language === 'es' ? 'Ver Parámetros/Payload' : 'View Payload Details'}
                                                                                            </summary>
                                                                                            <pre className="text-[10px] mt-1 p-2 bg-black/30 rounded border border-white/5 overflow-x-auto">
                                                                                                {JSON.stringify(event.meta, null, 2)}
                                                                                            </pre>
                                                                                        </details>
                                                                                    )}
                                                                                </div>
                                                                            );
                                                                        })}
                                                                    </div>
                                                                )}
                                                            </div>

                                                            {/* Final Response */}
                                                            {run.response && (
                                                                <div className="bg-white/5 border border-white/5 p-3.5 rounded-xl flex flex-col gap-1.5">
                                                                    <span className="text-[9px] text-gray-400 font-bold uppercase">{language === 'es' ? 'Respuesta Final' : 'Final Response'}</span>
                                                                    <pre className="text-[11px] text-gray-300 font-mono whitespace-pre-wrap leading-relaxed">{run.response}</pre>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </>
            ) : activeTab === 'users' ? (
                /* User Management Tab */
                <div className="flex-1 bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl shadow-black/40">
                    <div className="p-4 border-b border-white/5 text-xs font-bold text-gray-300 bg-gray-950/20 flex justify-between items-center">
                        <span>{language === 'es' ? 'Usuarios Registrados' : 'Registered Users'}</span>
                        {userError && <span className="text-rose-400 font-normal">{userError}</span>}
                    </div>

                    <div className="flex-1 overflow-y-auto p-4">
                        {usersLoading ? (
                            <div className="flex items-center justify-center h-48 text-xs text-gray-400">
                                <span className="animate-spin mr-2">🔄</span> Loading users...
                            </div>
                        ) : users.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-48 text-xs text-gray-500 gap-2">
                                <span>📭</span> {language === 'es' ? 'No hay usuarios en la base de datos.' : 'No users found.'}
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="border-b border-white/10 text-gray-400">
                                            <th className="py-3 px-4">{language === 'es' ? 'ID' : 'ID'}</th>
                                            <th className="py-3 px-4">{language === 'es' ? 'Correo Electrónico' : 'Email Address'}</th>
                                            <th className="py-3 px-4">{language === 'es' ? 'Rol Actual' : 'Current Role'}</th>
                                            <th className="py-3 px-4">{language === 'es' ? 'Fecha de Creación' : 'Created At'}</th>
                                            <th className="py-3 px-4 text-right">{language === 'es' ? 'Acciones' : 'Actions'}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {users.map(user => (
                                            <tr key={user.id} className="hover:bg-white/[0.02] transition">
                                                <td className="py-3 px-4 text-gray-400 font-mono">{user.id}</td>
                                                <td className="py-3 px-4 text-gray-200 font-medium">{user.email}</td>
                                                <td className="py-3 px-4">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        user.role === 'admin'
                                                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                                            : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                                                    }`}>
                                                        {user.role.toUpperCase()}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-gray-500">{new Date(user.created_at).toLocaleString()}</td>
                                                <td className="py-3 px-4 text-right">
                                                    <button
                                                        onClick={() => handleToggleRole(user.id, user.role)}
                                                        className="px-3 py-1 bg-white/5 border border-white/10 hover:bg-white/10 text-gray-300 hover:text-white rounded-lg transition text-[11px]"
                                                    >
                                                        {language === 'es' ? 'Cambiar Rol' : 'Toggle Role'}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            ) : activeTab === 'sessions' ? (
                /* Active Sessions Tab */
                <div className="flex-1 bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl flex flex-col overflow-hidden shadow-2xl shadow-black/40">
                    <div className="p-4 border-b border-white/5 text-xs font-bold text-gray-300 bg-gray-950/20 flex justify-between items-center">
                        <span>{language === 'es' ? 'Instancias y Ciclos Activos de Desarrollo' : 'Active Development Cycles & Instances'}</span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4">
                        {sessionsLoading ? (
                            <div className="flex items-center justify-center h-48 text-xs text-gray-400">
                                <span className="animate-spin mr-2">🔄</span> Loading instances...
                            </div>
                        ) : sessions.length === 0 ? (
                            <div className="flex flex-col items-center justify-center h-48 text-xs text-gray-500 gap-2">
                                <span>📭</span> {language === 'es' ? 'No hay ciclos o instancias de desarrollo activas.' : 'No active development cycles or instances found.'}
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border-collapse">
                                    <thead>
                                        <tr className="border-b border-white/10 text-gray-400">
                                            <th className="py-3 px-4">{language === 'es' ? 'Usuario' : 'User'}</th>
                                            <th className="py-3 px-4">{language === 'es' ? 'Directorio Workspace' : 'Workspace Directory'}</th>
                                            <th className="py-3 px-4">{language === 'es' ? 'Fase Actual' : 'Current Phase'}</th>
                                            <th className="py-3 px-4">{language === 'es' ? 'Modo Aprendizaje' : 'Learning Mode'}</th>
                                            <th className="py-3 px-4">{language === 'es' ? 'Última Actividad' : 'Last Activity'}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {sessions.map(sessionItem => (
                                            <tr key={sessionItem.id} className="hover:bg-white/[0.02] transition">
                                                <td className="py-3 px-4 text-gray-200 font-medium">{sessionItem.email}</td>
                                                <td className="py-3 px-4 text-gray-400 font-mono truncate max-w-xs" title={sessionItem.workspace_path}>
                                                    {sessionItem.workspace_path}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                                                        {sessionItem.current_phase}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4">
                                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        sessionItem.learning_mode
                                                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                                            : 'bg-gray-500/10 text-gray-400 border border-gray-500/20'
                                                    }`}>
                                                        {sessionItem.learning_mode ? (language === 'es' ? 'ACTIVO' : 'ACTIVE') : (language === 'es' ? 'INACTIVO' : 'INACTIVE')}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-gray-500">{new Date(sessionItem.updated_at).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            ) : activeTab === 'analytics' ? (
                /* Analytics and Survey Feedback Tab */
                <div className="flex-1 flex flex-col gap-6 overflow-y-auto pr-2">
                    {analyticsLoading ? (
                        <div className="flex items-center justify-center h-48 text-xs text-gray-400">
                            <span className="animate-spin mr-2">🔄</span> Loading analytics data...
                        </div>
                    ) : !analyticsData ? (
                        <div className="flex flex-col items-center justify-center h-48 text-xs text-gray-500 gap-2">
                            <span>📭</span> {language === 'es' ? 'No hay datos de encuestas registrados.' : 'No survey analytics saved yet.'}
                        </div>
                    ) : (
                        <>
                            {/* Summary Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg shadow-black/20">
                                    <span className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                                        {language === 'es' ? 'Procesos de Desarrollo Completados' : 'Completed Development Cycles'}
                                    </span>
                                    <span className="text-3xl font-black text-emerald-400">{analyticsData.completion.completed}</span>
                                    <span className="text-[10px] text-gray-500 mt-1">
                                        {language === 'es' ? 'Completaron la fase de desarrollo' : 'Successfully completed development phase'}
                                    </span>
                                </div>
                                <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg shadow-black/20">
                                    <span className="text-[10px] text-rose-400 font-bold uppercase tracking-widest">
                                        {language === 'es' ? 'Procesos Incompletos (Sin Desarrollo)' : 'Incomplete Cycles (No Development)'}
                                    </span>
                                    <span className="text-3xl font-black text-rose-400">{analyticsData.completion.incomplete}</span>
                                    <span className="text-[10px] text-gray-500 mt-1">
                                        {language === 'es' ? 'Analizaron contexto/features pero no desarrollaron' : 'Context or features analyzed but no development done'}
                                    </span>
                                </div>
                                <div className="bg-gray-900/40 border border-white/5 p-5 rounded-2xl backdrop-blur-md flex flex-col gap-1 shadow-lg shadow-black/20">
                                    <span className="text-[10px] text-amber-400 font-bold uppercase tracking-widest">
                                        {language === 'es' ? 'Tasa de Satisfacción General' : 'Overall Satisfaction Rate'}
                                    </span>
                                    <span className="text-3xl font-black text-amber-400">
                                        {(() => {
                                            const total = analyticsData.ratings.reduce((acc: number, r: any) => acc + Number(r.count), 0);
                                            const good = analyticsData.ratings.filter((r: any) => r.rating === 'good').reduce((acc: number, r: any) => acc + Number(r.count), 0);
                                            return total > 0 ? `${Math.round((good / total) * 100)}%` : 'N/A';
                                        })()}
                                    </span>
                                    <span className="text-[10px] text-gray-500 mt-1">
                                        {language === 'es' ? 'Calificaciones buenas vs malas de encuestas' : 'Survey ratings good vs bad ratio'}
                                    </span>
                                </div>
                            </div>

                            {/* Section: Phase Feedback Details & Socrates Recommendations */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {/* Phase Satisfaction Table */}
                                <div className="bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl p-5 flex flex-col shadow-xl">
                                    <h3 className="text-sm font-bold text-gray-200 mb-4 flex items-center gap-2">
                                        <span>📊</span> {language === 'es' ? 'Calificación del Desempeño por Fase' : 'Performance Satisfaction by Phase'}
                                    </h3>
                                    <div className="overflow-x-auto flex-1">
                                        <table className="w-full text-left text-xs border-collapse">
                                            <thead>
                                                <tr className="border-b border-white/10 text-gray-400">
                                                    <th className="py-2.5 px-3">{language === 'es' ? 'Fase / Agente' : 'Phase / Agent'}</th>
                                                    <th className="py-2.5 px-3 text-emerald-400">👍 {language === 'es' ? 'Bueno' : 'Good'}</th>
                                                    <th className="py-2.5 px-3 text-rose-400">👎 {language === 'es' ? 'Malo' : 'Bad'}</th>
                                                    <th className="py-2.5 px-3">{language === 'es' ? 'Aceptación' : 'Acceptance'}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-white/5">
                                                {['AgentCoach', 'AgentAnalyst', 'AgentDeveloper', 'AgentValidator', 'AgentReleaseManager', 'AgentSocrates'].map(phaseName => {
                                                    const good = Number(analyticsData.ratings.find((r: any) => r.phase === phaseName && r.rating === 'good')?.count || 0);
                                                    const bad = Number(analyticsData.ratings.find((r: any) => r.phase === phaseName && r.rating === 'bad')?.count || 0);
                                                    const total = good + bad;
                                                    const pct = total > 0 ? Math.round((good / total) * 100) : 0;
                                                    const phaseLabel = phaseName === 'AgentSocrates' ? 'Socratic Insights (🦉)' : phaseName;

                                                    return (
                                                        <tr key={phaseName} className="hover:bg-white/[0.01] transition">
                                                            <td className="py-2.5 px-3 font-semibold text-gray-300">{phaseLabel}</td>
                                                            <td className="py-2.5 px-3 text-emerald-400 font-bold">{good}</td>
                                                            <td className="py-2.5 px-3 text-rose-400 font-bold">{bad}</td>
                                                            <td className="py-2.5 px-3">
                                                                {total > 0 ? (
                                                                    <div className="flex items-center gap-2">
                                                                        <div className="w-16 bg-white/5 rounded-full h-1.5 overflow-hidden border border-white/5">
                                                                            <div className="bg-emerald-500 h-1.5" style={{ width: `${pct}%` }}></div>
                                                                        </div>
                                                                        <span className="font-bold text-gray-200">{pct}%</span>
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-gray-500 italic">No ratings</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* Reasoning Process Stats */}
                                <div className="bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl p-5 flex flex-col shadow-xl">
                                    <h3 className="text-sm font-bold text-gray-200 mb-4 flex items-center gap-2">
                                        <span>🧠</span> {language === 'es' ? 'Métricas de Razonamiento por Agente' : 'Reasoning Metrics by Agent'}
                                    </h3>
                                    <div className="overflow-x-auto flex-1">
                                        <table className="w-full text-left text-xs border-collapse">
                                            <thead>
                                                <tr className="border-b border-white/10 text-gray-400">
                                                    <th className="py-2.5 px-3">{language === 'es' ? 'Agente' : 'Agent'}</th>
                                                    <th className="py-2.5 px-3">{language === 'es' ? 'Prom. Turnos' : 'Avg Turns'}</th>
                                                    <th className="py-2.5 px-3">{language === 'es' ? 'Max Turnos' : 'Max Turns'}</th>
                                                    <th className="py-2.5 px-3 text-rose-400">{language === 'es' ? 'Errores' : 'Errors'}</th>
                                                    <th className="py-2.5 px-3">{language === 'es' ? 'Éxito' : 'Success'}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-white/5">
                                                {analyticsData.reasoningStats.map((stat: any) => {
                                                    const successRate = stat.total_runs > 0 ? Math.round((stat.success_runs / stat.total_runs) * 100) : 0;
                                                    return (
                                                        <tr key={stat.agent_name} className="hover:bg-white/[0.01] transition">
                                                            <td className="py-2.5 px-3 font-semibold text-gray-300">{stat.agent_name}</td>
                                                            <td className="py-2.5 px-3 text-amber-400 font-bold">{stat.avg_turns.toFixed(1)}</td>
                                                            <td className="py-2.5 px-3 text-gray-400">{stat.max_turns}</td>
                                                            <td className="py-2.5 px-3 text-rose-400 font-medium">{stat.error_runs + stat.aborted_runs}</td>
                                                            <td className="py-2.5 px-3 text-emerald-400 font-bold">{successRate}%</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>

                            {/* Section: Incomplete Cycles List */}
                            <div className="bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl p-5 flex flex-col shadow-xl">
                                <h3 className="text-sm font-bold text-gray-200 mb-4 flex items-center gap-2">
                                    <span>⚠️</span> {language === 'es' ? 'Ciclos Incompletos Identificados' : 'Identified Incomplete Development Cycles'}
                                </h3>
                                <p className="text-xs text-gray-400 mb-3 leading-relaxed">
                                    {language === 'es'
                                        ? 'Los siguientes directorios y usuarios han iniciado la fase de análisis de arquitectura o feature, pero no completaron la fase de desarrollo (es decir, no se crearon ni validaron cambios de código exitosos en esa instancia).'
                                        : 'The following directories and users started the architectural baseline or feature analysis phase, but never completed the developer phase (i.e. no successful code modifications were built and verified in that instance).'}
                                </p>
                                <div className="overflow-x-auto">
                                    {analyticsData.incompleteDetails.length === 0 ? (
                                        <div className="text-xs text-gray-500 italic p-3 text-center">{language === 'es' ? 'No se encontraron ciclos incompletos.' : 'No incomplete cycles found.'}</div>
                                    ) : (
                                        <table className="w-full text-left text-xs border-collapse">
                                            <thead>
                                                <tr className="border-b border-white/10 text-gray-400">
                                                    <th className="py-2 px-3">{language === 'es' ? 'Usuario' : 'User'}</th>
                                                    <th className="py-2 px-3">{language === 'es' ? 'Directorio Workspace' : 'Workspace Directory'}</th>
                                                    <th className="py-2 px-3">{language === 'es' ? 'Última Actividad' : 'Last Activity'}</th>
                                                    <th className="py-2 px-3">{language === 'es' ? 'Estado' : 'Status'}</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-white/5">
                                                {analyticsData.incompleteDetails.map((inc: any) => (
                                                    <tr key={inc.id} className="hover:bg-white/[0.01] transition">
                                                        <td className="py-2.5 px-3 text-gray-300 font-semibold">{inc.email}</td>
                                                        <td className="py-2.5 px-3 text-gray-400 font-mono select-all break-all">{inc.workspace_path}</td>
                                                        <td className="py-2.5 px-3 text-gray-500">{new Date(inc.updated_at).toLocaleString()}</td>
                                                        <td className="py-2.5 px-3">
                                                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                                                                {language === 'es' ? 'INCOMPLETO' : 'INCOMPLETE'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    )}
                                </div>
                            </div>

                            {/* Section: Recent Comments */}
                            <div className="bg-gray-900/40 border border-white/5 rounded-2xl backdrop-blur-xl p-5 flex flex-col shadow-xl">
                                <h3 className="text-sm font-bold text-gray-200 mb-4 flex items-center gap-2">
                                    <span>💬</span> {language === 'es' ? 'Comentarios Recientes de Encuestas' : 'Recent Survey Comments'}
                                </h3>
                                <div className="flex flex-col gap-3">
                                    {analyticsData.comments.length === 0 ? (
                                        <div className="text-xs text-gray-500 italic p-3 text-center">{language === 'es' ? 'No hay comentarios registrados.' : 'No comments submitted yet.'}</div>
                                    ) : (
                                        analyticsData.comments.map((comment: any, idx: number) => (
                                            <div key={idx} className="p-3 bg-white/5 rounded-xl border border-white/5 flex flex-col gap-1.5 hover:bg-white/[0.02] transition">
                                                <div className="flex justify-between items-center text-[10px]">
                                                    <div className="flex items-center gap-2">
                                                        <span className={`px-1.5 py-0.5 rounded font-bold ${
                                                            comment.rating === 'good' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                                        }`}>
                                                            {comment.rating.toUpperCase()}
                                                        </span>
                                                        <span className="font-bold text-gray-300">{comment.phase === 'AgentSocrates' ? 'Socratic Insights' : comment.phase}</span>
                                                        <span className="text-gray-500">by {comment.email}</span>
                                                    </div>
                                                    <span className="text-gray-500">{new Date(comment.created_at).toLocaleString()}</span>
                                                </div>
                                                <p className="text-xs text-gray-200 font-medium italic">"{comment.comment}"</p>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </>
                    )}
                </div>
            ) : null}

            {activeTab === 'welllit' && (
                <div className="flex-1 flex flex-col gap-5 overflow-y-auto pr-2">
                    {/* Header row */}
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="text-sm font-bold text-gray-200 flex items-center gap-2">
                                <span>🔆</span> {language === 'es' ? 'Rutas Bien Iluminadas' : 'Well-Lit Paths'}
                            </h3>
                            <p className="text-xs text-gray-400 mt-1 leading-relaxed max-w-2xl">
                                {language === 'es'
                                    ? 'Define los estándares y mejores prácticas que el modo aprendizaje usará para comparar el código del learner y generar recomendaciones personalizadas.'
                                    : 'Define the standards and best practices that learning mode will use to compare the learner\'s code and generate personalized improvement recommendations.'}
                            </p>
                        </div>
                        <button
                            onClick={openCreateForm}
                            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl transition flex items-center gap-2 shadow-lg shadow-amber-600/20 flex-shrink-0"
                        >
                            <span>➕</span> {language === 'es' ? 'Nueva Ruta' : 'New Path'}
                        </button>
                    </div>

                    {/* Error */}
                    {wellLitError && (
                        <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-xs flex items-center gap-2 font-medium">
                            <span>⚠️</span> {wellLitError}
                        </div>
                    )}

                    {/* Modal Form */}
                    {showWellLitForm && (
                        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
                            <div className="bg-gray-900 border border-white/10 rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col overflow-hidden">
                                <div className="p-5 border-b border-white/10 flex justify-between items-center bg-gray-950/50">
                                    <h3 className="text-sm font-bold text-gray-100 flex items-center gap-2">
                                        <span>🔆</span>
                                        {editingPath ? (language === 'es' ? 'Editar Ruta Bien Iluminada' : 'Edit Well-Lit Path') : (language === 'es' ? 'Nueva Ruta Bien Iluminada' : 'New Well-Lit Path')}
                                    </h3>
                                    <button onClick={() => setShowWellLitForm(false)} className="text-gray-400 hover:text-white text-lg leading-none transition">✕</button>
                                </div>
                                <form onSubmit={handleWellLitSave} className="flex flex-col gap-4 p-5 overflow-y-auto max-h-[75vh]">
                                    {/* Title */}
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                            {language === 'es' ? 'Título *' : 'Title *'}
                                        </label>
                                        <input
                                            type="text"
                                            value={wellLitForm.title}
                                            onChange={e => setWellLitForm(f => ({ ...f, title: e.target.value }))}
                                            required
                                            placeholder={language === 'es' ? 'Ej: Usar React.memo para evitar re-renders' : 'E.g.: Use React.memo to avoid re-renders'}
                                            className="px-3 py-2.5 bg-black/40 border border-white/10 rounded-xl text-xs text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition"
                                        />
                                    </div>
                                    {/* Category */}
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                            {language === 'es' ? 'Categoría' : 'Category'}
                                        </label>
                                        <select
                                            value={wellLitForm.category}
                                            onChange={e => setWellLitForm(f => ({ ...f, category: e.target.value }))}
                                            className="px-3 py-2.5 bg-black/40 border border-white/10 rounded-xl text-xs text-gray-100 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition"
                                        >
                                            {WELLLIT_CATEGORIES.map(cat => (
                                                <option key={cat} value={cat}>{CATEGORY_ICONS[cat] || '📁'} {cat.charAt(0).toUpperCase() + cat.slice(1)}</option>
                                            ))}
                                        </select>
                                    </div>
                                    {/* Description */}
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                            {language === 'es' ? 'Descripción * (¿Por qué esta práctica importa?)' : 'Description * (Why does this practice matter?)'}
                                        </label>
                                        <textarea
                                            value={wellLitForm.description}
                                            onChange={e => setWellLitForm(f => ({ ...f, description: e.target.value }))}
                                            required
                                            rows={3}
                                            placeholder={language === 'es' ? 'Explica el impacto de seguir esta práctica...' : 'Explain the impact of following this practice...'}
                                            className="px-3 py-2.5 bg-black/40 border border-white/10 rounded-xl text-xs text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition resize-none leading-relaxed"
                                        />
                                    </div>
                                    {/* Pattern */}
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                            {language === 'es' ? 'Patrón / Anti-patrón a detectar' : 'Pattern / Anti-pattern to detect'}
                                        </label>
                                        <textarea
                                            value={wellLitForm.pattern}
                                            onChange={e => setWellLitForm(f => ({ ...f, pattern: e.target.value }))}
                                            rows={3}
                                            placeholder={language === 'es' ? 'Describe el patrón de código a buscar (puede ser regex, texto o descripción)' : 'Describe the code pattern to look for (can be regex, text, or description)'}
                                            className="px-3 py-2.5 bg-black/40 border border-white/10 rounded-xl text-xs text-gray-300 placeholder-gray-600 font-mono focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition resize-none leading-relaxed"
                                        />
                                    </div>
                                    {/* Example */}
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                            {language === 'es' ? 'Ejemplo de implementación correcta' : 'Example of correct implementation'}
                                        </label>
                                        <textarea
                                            value={wellLitForm.example}
                                            onChange={e => setWellLitForm(f => ({ ...f, example: e.target.value }))}
                                            rows={4}
                                            placeholder={language === 'es' ? '// Ejemplo de código correcto...\nconst Comp = React.memo(() => <div/>);' : '// Correct code example...\nconst Comp = React.memo(() => <div/>);'}
                                            className="px-3 py-2.5 bg-black/40 border border-white/10 rounded-xl text-xs text-gray-300 placeholder-gray-600 font-mono focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition resize-none leading-relaxed"
                                        />
                                    </div>
                                    {/* Tags */}
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
                                            {language === 'es' ? 'Tags (separados por coma)' : 'Tags (comma-separated)'}
                                        </label>
                                        <input
                                            type="text"
                                            value={wellLitForm.tags.join(', ')}
                                            onChange={e => setWellLitForm(f => ({ ...f, tags: e.target.value.split(',').map(t => t.trim()).filter(Boolean) }))}
                                            placeholder="react, performance, memoization"
                                            className="px-3 py-2.5 bg-black/40 border border-white/10 rounded-xl text-xs text-gray-100 placeholder-gray-600 focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 transition"
                                        />
                                    </div>
                                    {/* Error in form */}
                                    {wellLitError && (
                                        <div className="p-2.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-xs">{wellLitError}</div>
                                    )}
                                    {/* Actions */}
                                    <div className="flex gap-3 pt-2 border-t border-white/5">
                                        <button
                                            type="submit"
                                            disabled={wellLitSaving}
                                            className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 disabled:bg-amber-800 text-white text-xs font-bold rounded-xl transition flex items-center gap-2"
                                        >
                                            {wellLitSaving ? <><span className="animate-spin">🔄</span>{language === 'es' ? 'Guardando...' : 'Saving...'}</> : <><span>💾</span>{language === 'es' ? 'Guardar' : 'Save'}</>}
                                        </button>
                                        <button type="button" onClick={() => setShowWellLitForm(false)} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-gray-300 text-xs font-bold rounded-xl transition">
                                            {language === 'es' ? 'Cancelar' : 'Cancel'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}

                    {/* Paths List */}
                    {wellLitLoading ? (
                        <div className="flex items-center justify-center h-48 text-xs text-gray-400">
                            <span className="animate-spin mr-2">🔄</span> {language === 'es' ? 'Cargando rutas...' : 'Loading paths...'}
                        </div>
                    ) : wellLitPaths.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-48 text-xs text-gray-500 gap-3">
                            <span className="text-4xl">🔆</span>
                            <p>{language === 'es' ? 'No hay rutas bien iluminadas configuradas.' : 'No well-lit paths configured yet.'}</p>
                            <button onClick={openCreateForm} className="px-4 py-2 bg-amber-600/20 border border-amber-500/30 hover:bg-amber-600/30 text-amber-400 text-xs font-bold rounded-xl transition">
                                {language === 'es' ? '+ Crear la primera' : '+ Create the first one'}
                            </button>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {Object.entries(wellLitByCategory).map(([category, paths]) => (
                                <div key={category} className="bg-gray-900/40 border border-white/5 rounded-2xl overflow-hidden shadow-lg">
                                    {/* Category Header (collapsible) */}
                                    <button
                                        onClick={() => toggleCategory(category)}
                                        className="w-full flex items-center justify-between p-4 hover:bg-white/[0.02] transition"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="text-lg">{CATEGORY_ICONS[category] || '📁'}</span>
                                            <div className="text-left">
                                                <span className="text-sm font-bold text-gray-200 capitalize">{category}</span>
                                                <span className="ml-2 px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold rounded">
                                                    {paths.length} {paths.length === 1 ? 'path' : 'paths'}
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-gray-400 text-sm">{expandedCategories[category] ? '▼' : '▶'}</span>
                                    </button>
                                    {/* Category Items */}
                                    {expandedCategories[category] && (
                                        <div className="divide-y divide-white/5 border-t border-white/5">
                                            {paths.map(path => (
                                                <div key={path.id} className="p-4 hover:bg-white/[0.015] transition group">
                                                    <div className="flex items-start justify-between gap-4">
                                                        <div className="flex-1 min-w-0">
                                                            <h4 className="text-sm font-semibold text-gray-200 flex items-center gap-2">
                                                                <span className="text-amber-400">✦</span>
                                                                {path.title}
                                                            </h4>
                                                            <p className="text-xs text-gray-400 mt-1 leading-relaxed">{path.description}</p>
                                                            {/* Tags */}
                                                            {path.tags.length > 0 && (
                                                                <div className="flex flex-wrap gap-1 mt-2">
                                                                    {path.tags.map(tag => (
                                                                        <span key={tag} className="px-1.5 py-0.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[10px] rounded font-medium">#{tag}</span>
                                                                    ))}
                                                                </div>
                                                            )}
                                                            {/* Collapsible details */}
                                                            {(path.pattern || path.example) && (
                                                                <details className="mt-3 group/details">
                                                                    <summary className="text-[10px] font-bold text-gray-500 hover:text-gray-300 cursor-pointer select-none transition">
                                                                        {language === 'es' ? '▶ Ver patrón y ejemplo' : '▶ View pattern & example'}
                                                                    </summary>
                                                                    <div className="mt-2 flex flex-col gap-2">
                                                                        {path.pattern && (
                                                                            <div className="bg-black/30 border border-white/5 rounded-xl p-3">
                                                                                <span className="text-[9px] text-amber-400 font-bold uppercase tracking-wider block mb-1.5">
                                                                                    {language === 'es' ? 'Patrón a detectar' : 'Pattern to detect'}
                                                                                </span>
                                                                                <pre className="text-[11px] text-gray-300 font-mono whitespace-pre-wrap leading-relaxed">{path.pattern}</pre>
                                                                            </div>
                                                                        )}
                                                                        {path.example && (
                                                                            <div className="bg-emerald-950/30 border border-emerald-500/10 rounded-xl p-3">
                                                                                <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-wider block mb-1.5">
                                                                                    {language === 'es' ? 'Implementación correcta' : 'Correct implementation'}
                                                                                </span>
                                                                                <pre className="text-[11px] text-gray-300 font-mono whitespace-pre-wrap leading-relaxed">{path.example}</pre>
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                </details>
                                                            )}
                                                        </div>
                                                        {/* Action buttons */}
                                                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition flex-shrink-0">
                                                            <button
                                                                onClick={() => openEditForm(path)}
                                                                className="px-2.5 py-1.5 bg-white/5 border border-white/10 hover:bg-indigo-500/20 hover:border-indigo-500/30 text-gray-300 hover:text-indigo-300 rounded-lg text-[10px] font-bold transition"
                                                            >
                                                                ✏️ {language === 'es' ? 'Editar' : 'Edit'}
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    if (window.confirm(language === 'es' ? '¿Eliminar esta ruta?' : 'Delete this path?')) {
                                                                        if (path.id) handleWellLitDelete(path.id);
                                                                    }
                                                                }}
                                                                disabled={deletingId === path.id}
                                                                className="px-2.5 py-1.5 bg-white/5 border border-white/10 hover:bg-rose-500/20 hover:border-rose-500/30 text-gray-300 hover:text-rose-400 rounded-lg text-[10px] font-bold transition disabled:opacity-50"
                                                            >
                                                                {deletingId === path.id ? '⏳' : '🗑️'} {language === 'es' ? 'Eliminar' : 'Delete'}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {activeTab === 'settings' && (
                <div className="flex-1 flex flex-col gap-6 overflow-hidden">
                    <div className="bg-gray-900/40 border border-white/5 p-6 rounded-2xl backdrop-blur-md shadow-lg shadow-black/20 flex flex-col gap-6 max-w-2xl">
                        <div>
                            <h3 className="text-base font-bold text-gray-200">
                                {language === 'es' ? 'Configuración del Modelo LLM' : 'LLM Model Configuration'}
                            </h3>
                            <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                                {language === 'es'
                                    ? 'Selecciona o escribe el modelo que utilizarán los agentes de IA. Debe estar cargado en LM Studio.'
                                    : 'Select or write the model to be used by the IA agents. It must be loaded in LM Studio.'}
                            </p>
                        </div>

                        {settingsError && (
                            <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl text-xs flex items-center gap-2 font-medium">
                                <span>⚠️</span> {settingsError}
                            </div>
                        )}

                        {settingsSaveSuccess && (
                            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-xs flex items-center gap-2 font-medium">
                                <span>✅</span> {language === 'es' ? 'Configuración guardada exitosamente.' : 'Configuration saved successfully.'}
                            </div>
                        )}

                        <form onSubmit={handleSaveSettings} className="flex flex-col gap-4">
                            <div className="flex flex-col gap-2">
                                <label className="text-xs text-gray-400 font-bold uppercase tracking-wider">
                                    {language === 'es' ? 'Modelo Seleccionado' : 'Selected Model'}
                                </label>
                                <input
                                    type="text"
                                    value={selectedModel}
                                    onChange={(e) => setSelectedModel(e.target.value)}
                                    className="px-4 py-3 bg-black/40 border border-white/10 rounded-xl text-xs text-gray-100 placeholder-gray-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition font-mono"
                                    placeholder="e.g. google/gemma-4-e2b"
                                    disabled={settingsLoading}
                                    required
                                />
                                <p className="text-[10px] text-gray-500">
                                    {language === 'es'
                                        ? 'Sugerencias: google/gemma-4-e2b, google/gemma-2-9b-it, google/gemma-2-2b-it'
                                        : 'Suggestions: google/gemma-4-e2b, google/gemma-2-9b-it, google/gemma-2-2b-it'}
                                </p>
                            </div>

                            <div className="flex items-start gap-3 mt-2 bg-black/20 p-4 border border-white/5 rounded-xl">
                                <input
                                    type="checkbox"
                                    id="external-grounding-toggle"
                                    checked={externalGrounding}
                                    onChange={(e) => setExternalGrounding(e.target.checked)}
                                    className="mt-1 w-4 h-4 rounded text-indigo-600 bg-black/40 border-white/10 focus:ring-indigo-500 focus:ring-offset-gray-900 focus:ring-2 cursor-pointer"
                                    disabled={settingsLoading}
                                />
                                <div className="flex flex-col">
                                    <label htmlFor="external-grounding-toggle" className="text-xs font-bold text-gray-200 cursor-pointer">
                                        {language === 'es' ? 'Habilitar Grounding Externo (Búsqueda Web)' : 'Enable External Grounding (Web Search)'}
                                    </label>
                                    <p className="text-[10px] text-gray-400 mt-1 leading-normal">
                                        {language === 'es'
                                            ? 'Permite a los agentes (como AgentSocrates) buscar en internet y recuperar documentación técnica en tiempo real para enriquecer sus explicaciones.'
                                            : 'Allows agents (like AgentSocrates) to search the web and retrieve technical documentation in real-time to enrich their explanations.'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex gap-3">
                                <button
                                    type="submit"
                                    disabled={settingsLoading}
                                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800 text-white text-xs font-bold rounded-xl transition flex items-center gap-2 shadow-lg shadow-indigo-600/20"
                                >
                                    {settingsLoading ? (
                                        <>
                                            <span className="animate-spin">🔄</span>
                                            {language === 'es' ? 'Guardando...' : 'Saving...'}
                                        </>
                                    ) : (
                                        <>
                                            <span>💾</span>
                                            {language === 'es' ? 'Guardar Cambios' : 'Save Changes'}
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}