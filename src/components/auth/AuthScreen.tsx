import { useState } from 'react';

interface Props {
    onLoginSuccess: (token: string) => void;
}

export default function AuthScreen({ onLoginSuccess }: Props) {
    const [isRegister, setIsRegister] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const endpoint = isRegister ? '/auth/register' : '/auth/login';

        try {
            const res = await fetch(`http://localhost:8080${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error);

            localStorage.setItem('token', data.token);
            onLoginSuccess(data.token);
            window.location.reload();
        } catch (err: any) {
            setError(err.message);
        }
    };

    return (
        <div className="flex h-screen items-center justify-center bg-[#0B0F19]">
            <form onSubmit={handleSubmit} className="bg-gray-900 p-8 rounded-2xl border border-white/5 w-96 flex flex-col gap-4">
                <h2 className="text-xl font-bold text-white text-center">{isRegister ? 'Registro' : 'Iniciar Sesión'}</h2>
                {error && <p className="text-red-400 text-xs text-center">{error}</p>}
                <input type="email" placeholder="Email" className="p-3 bg-black/40 rounded-xl border border-white/5 text-sm text-white" onChange={e => setEmail(e.target.value)} />
                <input type="password" placeholder="Contraseña" className="p-3 bg-black/40 rounded-xl border border-white/5 text-sm text-white" onChange={e => setPassword(e.target.value)} />
                <button type="submit" className="bg-indigo-600 py-3 rounded-xl font-bold text-sm text-white hover:bg-indigo-500">
                    {isRegister ? 'Registrarse' : 'Entrar'}
                </button>
                <button type="button" className="text-xs text-gray-500 hover:text-white" onClick={() => setIsRegister(!isRegister)}>
                    {isRegister ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Regístrate'}
                </button>
            </form>
        </div>
    );
}