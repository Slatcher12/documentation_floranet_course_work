import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export function Layout() {
  const { user, unread, logout } = useAuth();
  const { count } = useCart();
  const nav = useNavigate();

  return (
    <div className="app">
      <header className="header">
        <div className="container header-inner">
          <Link to="/" className="logo">
            <span>🌸</span>
            <span>
              Flora<b>Net</b>
            </span>
          </Link>
          <nav className="nav">
            <NavLink to="/catalog">Каталог</NavLink>
            <NavLink to="/constructor">Конструктор букета</NavLink>
            <NavLink to="/salons">Салони</NavLink>
            {user?.role === 'admin' && <NavLink to="/admin">Адмін-панель</NavLink>}
          </nav>
          <div className="header-actions">
            {user && (
              <Link to="/cabinet/notifications" className="icon-link" title="Сповіщення">
                🔔{unread > 0 && <span className="counter">{unread}</span>}
              </Link>
            )}
            <Link to="/cart" className="icon-link" title="Кошик">
              🛒{count > 0 && <span className="counter">{count}</span>}
            </Link>
            {user ? (
              <>
                <Link to="/cabinet" className="btn btn-ghost btn-sm">
                  👤 {user.fullName.split(' ')[0]}
                </Link>
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    logout();
                    nav('/');
                  }}
                >
                  Вийти
                </button>
              </>
            ) : (
              <Link to="/login" className="btn btn-primary btn-sm">
                Увійти
              </Link>
            )}
          </div>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
      <footer className="footer">
        <div className="container row-between">
          <span>© 2026 FloraNet — мережа салонів квітів (навчальний проєкт)</span>
          <span className="muted">Курсова робота з дисципліни «Документування ПЗ та шаблони проєктування»</span>
        </div>
      </footer>
    </div>
  );
}
