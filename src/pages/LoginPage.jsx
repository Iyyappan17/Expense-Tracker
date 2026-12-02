import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function LoginPage() {
  const { login } = useApp();
  const [username, setUsername] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const clean = username.trim();
    if (!clean) {
      setError('Please enter your username to continue.');
      return;
    }
    setError('');
    login(clean);
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="flex-row mb-16" style={{ justifyContent: 'center' }}>
          <img
            src="/logo.jpg"
            alt="Expense Tracker logo"
            className="app-logo"
            style={{ width: 96, height: 96, borderRadius: 22 }}
          />
        </div>

        <h1 className="page-title" style={{ textAlign: 'center', marginBottom: 6 }}>
          Expense Tracker
        </h1>
        <p className="page-subtitle" style={{ textAlign: 'center', marginBottom: 24 }}>
          Enter your name to manage your personal expenses locally.
        </p>

        <form onSubmit={handleSubmit} className="form-grid" noValidate>
          <div className="form-field">
            <label htmlFor="login-username" className="form-label">
              Username
            </label>
            <input
              id="login-username"
              type="text"
              className="form-input"
              placeholder="Enter Your Name"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value);
                if (error) setError('');
              }}
              autoFocus
              required
            />
            {error && <span className="form-error">{error}</span>}
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
            <span>Login</span>
            <ArrowRight size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
