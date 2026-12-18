import { useState } from 'react'
import { useAuth } from '../hooks/useAuth.js'
import './login.css'

export default function RegisterPage() {
  const { register } = useAuth()
  const [errors, setErrors] = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setErrors([])
    setIsSubmitting(true)

    const form = new FormData(event.currentTarget)
    try {
      await register({
        name: form.get('name').trim(),
        email: form.get('email').trim(),
        password: form.get('password'),
        role: form.get('role'),
      })
      // The API logs the user in on registration, so go straight to the app.
      window.location.hash = '#/campaigns'
    } catch (err) {
      // Validation errors come back as [{ path, message }]; show each one.
      if (Array.isArray(err?.details) && err.details.length > 0) {
        setErrors(err.details.map((d) => d.message))
      } else {
        setErrors([err instanceof Error ? err.message : String(err)])
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="auth-layout">
      <div className="auth-intro">
        <span className="eyebrow">YOUR COMMUNITY STARTS HERE</span>
        <h1>Make a difference together.</h1>
        <p>Connect with causes worth caring about.</p>
        <div className="auth-star" aria-hidden="true">✳</div>
      </div>
      <div className="auth-panel">
        <span className="eyebrow">CAMPAIGN CONNECT</span>
        <h2>Create your account</h2>
        <p>Join your community and explore local causes.</p>
        <form id="register-form" onSubmit={handleSubmit}>
          <label htmlFor="name">Name</label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            maxLength={100}
            required
          />
          <label htmlFor="register-email">Email address</label>
          <input
            id="register-email"
            name="email"
            type="email"
            autoComplete="username"
            maxLength={254}
            required
          />
          <label htmlFor="register-password">Password (at least 8 characters)</label>
          <input
            id="register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
          />
          <label htmlFor="register-role">I am registering as</label>
          <select id="register-role" name="role" defaultValue="USER">
            <option value="USER">A community member</option>
            <option value="SMALL_BUSINESS_OWNER">A small business owner</option>
          </select>
          {errors.length > 0 && (
            <div className="notice" role="alert">
              {errors.map((message) => (
                <div key={message}>{message}</div>
              ))}
            </div>
          )}
          <button className="dark" id="register-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Creating account…' : 'Register →'}
          </button>
        </form>
        <a className="auth-switch" href="#/login">Log in now</a>
      </div>
    </section>
  )
}
