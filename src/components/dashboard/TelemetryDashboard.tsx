import { useState, useEffect } from 'react';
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
    const [activeTab, setActiveTab] = useState<'telemetry' | 'users' | 'sessions' | 'settings'>('telemetry');
    const [users, setUsers] = useState<{ id: number; email: string; role: 'admin' | 'user'; created_at: string }[]>([]);
    const [usersLoading, setUsersLoading] = useState(false);
    const [userError, setUserError] = useState('');
    const [sessions, setSessions] = useState<{ id: number; user_id: number; email: string; workspace_path: string; current_phase: string; learning_mode: boolean; updated_at: string }[]>([]);
    const [sessionsLoading, setSessionsLoading] = useState(false);
    const [selectedModel, setSelectedModel] = useState('google/gemma-4-e2b');
    const [settingsLoading, setSettingsLoading] = useState(false);
    const [settingsSaveSuccess, setSettingsSaveSuccess] = useState(false);
    const [settingsError, setSettingsError] = useState('');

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
            await api.updateSystemSettings({ llm_model: selectedModel });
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
                        onClick={activeTab === 'telemetry' ? fetchTelemetry : (activeTab === 'users' ? fetchUsers : (activeTab === 'sessions' ? fetchSessions : fetchSettings))}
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
            ) : (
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