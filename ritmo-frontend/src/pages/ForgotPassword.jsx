import { useState } from "react";
import { Link } from "react-router-dom";
import authService from "../services/auth.service";
import BrandLogo from "../ui/shell/BrandLogo";
import Icon from "../ui/icons/Icon";
import "../styles/auth.css";

// Todavía no hay envío de correos: la API responde siempre el mismo mensaje genérico y nunca
// devuelve el código ni un enlace. En desarrollo el código se ve en la consola del servidor,
// así que solo ahí se ofrece el paso siguiente.
const SHOW_RESET_LINK = import.meta.env.DEV;

function ForgotPassword() {
  const [correo, setCorreo] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSent(false);
    setLoading(true);

    try {
      await authService.forgotPassword(correo);
      setSent(true);
    } catch (err) {
      setError(err.response?.data?.message || "No se pudo enviar la solicitud");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="main-container">
      <div className="logo-wrapper" role="img" aria-label="Ritmo">
        <BrandLogo size="auth" />
      </div>

      <h1 className="welcome-text">Recupera tu contraseña</h1>
      <p className="subtitle">Escribe el correo con el que te registraste</p>

      {sent && (
        <div className="info-banner" role="status">
          {SHOW_RESET_LINK ? (
            <span>
              Modo desarrollo: si el correo está registrado, el código de recuperación aparece en la
              consola del servidor. Con ese código,{" "}
              <Link to="/reset-password">crea tu nueva contraseña</Link>.
            </span>
          ) : (
            <span>
              La recuperación de contraseña por correo aún no está disponible. Si no puedes entrar a
              tu cuenta, contacta a soporte.
            </span>
          )}
        </div>
      )}

      {error && (
        <div className="error-banner" role="alert">
          <span className="error-icon"><Icon name="info" size={18} strokeWidth={2} /></span>
          <div>
            <strong>No se pudo enviar la solicitud</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      <form className="login-form" onSubmit={handleSubmit}>
        <div className="input-group">
          <label htmlFor="forgot-correo">Correo</label>
          <div className="input-wrapper">
            <input
              id="forgot-correo"
              type="email"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
              maxLength={150}
              autoComplete="email"
              required
            />
          </div>
        </div>

        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? "Enviando..." : "Enviar instrucciones"}
        </button>
      </form>

      <p className="footer-links">
        <Link to="/login">Volver a iniciar sesión</Link>
      </p>
    </div>
  );
}

export default ForgotPassword;
