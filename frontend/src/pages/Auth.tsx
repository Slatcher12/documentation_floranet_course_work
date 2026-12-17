import { FormEvent, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function LoginPage() {
  const { login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const u = await login(email, password);
      toast(`Вітаємо, ${u.fullName.split(' ')[0]}!`);
      nav(loc.state?.from ?? (u.role === 'admin' ? '/admin' : '/cabinet'));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const demo = (em: string, pw: string) => {
    setEmail(em);
    setPassword(pw);
  };

  return (
    <div className="container page narrow">
      <form className="card pad auth-form" onSubmit={submit}>
        <h1>Вхід</h1>
        <label className="field">
          <span>E-mail</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </label>
        <label className="field">
          <span>Пароль</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <div className="alert alert-error">{error}</div>}
        <button className="btn btn-primary btn-block">Увійти</button>
        <p className="muted small">
          Немає акаунта? <Link to="/register">Зареєструватися</Link>
        </p>
        <div className="demo-accounts">
          <div className="muted small">Демо-акаунти:</div>
          <button type="button" className="chip" onClick={() => demo('olena@example.com', 'client123')}>
            👩 Клієнт (Gold)
          </button>
          <button type="button" className="chip" onClick={() => demo('andriy@example.com', 'client123')}>
            👨 Клієнт (бонусна)
          </button>
          <button type="button" className="chip" onClick={() => demo('admin@floranet.ua', 'admin123')}>
            🛠 Адміністратор
          </button>
        </div>
      </form>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await register({ ...form, phone: form.phone || undefined });
      toast('Реєстрація успішна! Вам нараховано 50 вітальних бонусів 🎁');
      nav('/cabinet');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="container page narrow">
      <form className="card pad auth-form" onSubmit={submit}>
        <h1>Реєстрація</h1>
        <p className="muted small">Ви автоматично отримаєте бонусну картку та 50 вітальних бонусів.</p>
        {(['fullName', 'email', 'phone', 'password'] as const).map((k) => (
          <label className="field" key={k}>
            <span>{{ fullName: 'Імʼя та прізвище', email: 'E-mail', phone: 'Телефон', password: 'Пароль (мін. 6 символів)' }[k]}</span>
            <input
              type={k === 'password' ? 'password' : k === 'email' ? 'email' : 'text'}
              value={form[k]}
              required={k !== 'phone'}
              minLength={k === 'password' ? 6 : undefined}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
            />
          </label>
        ))}
        {error && <div className="alert alert-error">{error}</div>}
        <button className="btn btn-primary btn-block">Створити акаунт</button>
        <p className="muted small">
          Вже маєте акаунт? <Link to="/login">Увійти</Link>
        </p>
      </form>
    </div>
  );
}
