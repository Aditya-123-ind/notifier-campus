import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock3,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  UserRound,
  Users,
  Zap,
} from "lucide-react";
import { UNIVERSITY_NAME } from "../../shared/constants.js";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import Spinner from "../components/Spinner";

const DEMO_ACCOUNTS = [
  {
    role: "admin",
    label: "Admin",
    help: "Manage access",
    email: "admin@northgate.edu",
    password: "admin123",
    icon: ShieldCheck,
  },
  {
    role: "faculty",
    label: "Faculty",
    help: "Send notices",
    email: "faculty@northgate.edu",
    password: "faculty123",
    icon: GraduationCap,
  },
  {
    role: "student",
    label: "Student",
    help: "Read only",
    email: "student@northgate.edu",
    password: "student123",
    icon: Users,
  },
];

export default function LoginPage() {
  const { signIn, signUp } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState("signin");
  const [signupRole, setSignupRole] = useState("student");
  const [signInValues, setSignInValues] = useState({
    email: "",
    password: "",
  });
  const [signUpValues, setSignUpValues] = useState({
    name: "",
    email: "",
    department: "",
    password: "",
  });
  const [adminCode, setAdminCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(null);
  const [demoMode, setDemoMode] = useState(false);
  const [error, setError] = useState(null);
  const [signupSuccess, setSignupSuccess] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api("/auth/config")
      .then((data) => {
        if (!cancelled) setDemoMode(Boolean(data?.demoMode));
      })
      .catch(() => {
        if (!cancelled) setDemoMode(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function changeMode(nextMode) {
    setMode(nextMode);
    setError(null);
    setSignupSuccess(null);
    setShowPassword(false);
  }

  async function handleSignIn(event) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(signInValues.email.trim(), signInValues.password);
      navigate("/app/notifications", { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function handleSignUp(event) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const data = await signUp({
        name: signUpValues.name.trim(),
        email: signUpValues.email.trim(),
        password: signUpValues.password,
        department:
          signupRole === "admin" ? "Administration" : signUpValues.department.trim(),
        role: signupRole,
        adminCode: signupRole === "admin" ? adminCode.trim() : undefined,
      });
      if (data.requiresApproval) {
        setSignupSuccess({
          email: signUpValues.email.trim(),
          message: data.message,
        });
        setSignInValues({
          email: signUpValues.email.trim(),
          password: "",
        });
      } else {
        navigate("/app/notifications", { replace: true });
      }
    } catch (requestError) {
      setError(requestError);
    } finally {
      setBusy(false);
    }
  }

  async function handleDemo(account) {
    setError(null);
    setDemoBusy(account.role);
    try {
      await signIn(account.email, account.password);
      navigate("/app/notifications", { replace: true });
    } catch (requestError) {
      setError(requestError);
    } finally {
      setDemoBusy(null);
    }
  }

  function goToSignIn() {
    setSignupSuccess(null);
    setMode("signin");
    setError(null);
  }

  return (
    <div className="auth-page">
      <section className="auth-showcase">
        <div className="showcase-orbs" aria-hidden="true" />
        <div className="showcase-grid" aria-hidden="true" />

        <div className="showcase-brand">
          <span className="logo-mark logo-mark--lg">
            <Bell size={22} strokeWidth={2.1} />
          </span>
          <div>
            <strong>NOTIFIER</strong>
            <span>{UNIVERSITY_NAME}</span>
          </div>
        </div>

        <div className="showcase-copy">
          <span className="eyebrow">
            <span className="live-dot" />
            Campus communication, live
          </span>
          <h1>
            Every campus update.
            <br />
            <span className="showcase-accent">Zero delay.</span>
          </h1>
          <p>
            Official notices from faculty and administration, delivered to the
            right people the instant they're sent.
          </p>

          <ul className="showcase-points">
            <li>
              <span className="showcase-point__icon">
                <Zap size={17} />
              </span>
              <div>
                <strong>Instant delivery</strong>
                <small>Notices appear live, with no refresh required.</small>
              </div>
            </li>
            <li>
              <span className="showcase-point__icon">
                <ShieldCheck size={17} />
              </span>
              <div>
                <strong>Role-based access</strong>
                <small>Students read. Faculty and admins publish.</small>
              </div>
            </li>
            <li>
              <span className="showcase-point__icon">
                <CheckCircle2 size={17} />
              </span>
              <div>
                <strong>Clear read receipts</strong>
                <small>Faculty know their message reached the campus.</small>
              </div>
            </li>
          </ul>
        </div>

        <div className="showcase-preview" aria-hidden="true">
          <div className="showcase-preview__bar">
            <span className="preview-live">
              <span className="live-dot" />
              Live
            </span>
            <span>Notification feed</span>
            <span className="showcase-preview__dots">
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="mock-notice">
            <span className="mock-notice__icon">
              <FileText size={18} />
            </span>
            <div>
              <div className="mock-notice__meta">
                <span>Examination</span>
                <span className="mock-status">Urgent</span>
                <span className="mock-time">Just now</span>
              </div>
              <strong>Mid-semester examination schedule is now live</strong>
              <p>Check your programme sheet for room allocations.</p>
            </div>
          </div>
          <div className="mock-notice mock-notice--muted">
            <span className="mock-notice__icon mock-notice__icon--green">
              <Sparkles size={18} />
            </span>
            <div>
              <div className="mock-notice__meta">
                <span>Placements</span>
                <span className="mock-time">2m ago</span>
              </div>
              <strong>Infosys &amp; Deloitte campus drive</strong>
              <p>Registrations close on 6 November.</p>
            </div>
          </div>
          <div className="mock-typing">
            <span className="live-dot" />
            Dr. Ananya Rao sent a notification to 248 students
          </div>
        </div>

        <footer className="showcase-footer">
          <span>{UNIVERSITY_NAME}</span>
          <span className="showcase-footer__sep">·</span>
          <span>Secure campus access</span>
        </footer>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-mobile-brand">
            <span className="logo-mark">
              <Bell size={18} strokeWidth={2.1} />
            </span>
            <div>
              <strong>NOTIFIER</strong>
              <span>{UNIVERSITY_NAME}</span>
            </div>
          </div>

          {signupSuccess ? (
            <div className="signup-success">
              <span className="signup-success__icon">
                <Clock3 size={27} />
              </span>
              <span className="signup-success__eyebrow">Request submitted</span>
              <h2>Almost there</h2>
              <p>
                Your faculty access request for{" "}
                <strong>{signupSuccess.email}</strong> has been sent to the
                administrator.
              </p>
              <div className="signup-success__steps">
                <div>
                  <span>1</span>
                  <p>The administrator reviews your request.</p>
                </div>
                <div>
                  <span>2</span>
                  <p>
                    Once approved, sign in with the password you just created.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="button button--primary button--full"
                onClick={goToSignIn}
              >
                Back to sign in
                <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <>
              <div className="auth-tabs" role="tablist" aria-label="Access">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "signin"}
                  className={mode === "signin" ? "is-active" : ""}
                  onClick={() => changeMode("signin")}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "signup"}
                  className={mode === "signup" ? "is-active" : ""}
                  onClick={() => changeMode("signup")}
                >
                  Create account
                </button>
              </div>

              <div className="auth-heading">
                <span className="auth-heading__eyebrow">
                  {mode === "signin"
                    ? "Northgate campus portal"
                    : "Join the campus network"}
                </span>
                <h2>
                  {mode === "signin" ? "Welcome back" : "Create your account"}
                </h2>
                <p>
                  {mode === "signin"
                    ? "Sign in with your university email to open your notification hub."
                    : "Students get instant access. Faculty requests are reviewed by an administrator. New admins need the admin sign-up code."}
                </p>
              </div>

              {error ? (
                <div className="form-alert" role="alert">
                  <AlertCircle size={17} />
                  <span>{error.message}</span>
                </div>
              ) : null}

              {mode === "signin" ? (
                <form className="auth-form" onSubmit={handleSignIn}>
                  <label className="field">
                    <span className="field__label">University email</span>
                    <div className="input-with-icon">
                      <Mail size={17} />
                      <input
                        type="email"
                        autoComplete="email"
                        placeholder="you@northgate.edu"
                        value={signInValues.email}
                        onChange={(event) =>
                          setSignInValues((current) => ({
                            ...current,
                            email: event.target.value,
                          }))
                        }
                        required
                      />
                    </div>
                  </label>

                  <label className="field">
                    <span className="field__label">Password</span>
                    <div className="input-with-icon input-with-icon--action">
                      <Lock size={17} />
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={signInValues.password}
                        onChange={(event) =>
                          setSignInValues((current) => ({
                            ...current,
                            password: event.target.value,
                          }))
                        }
                        required
                      />
                      <button
                        type="button"
                        className="input-action"
                        onClick={() => setShowPassword((current) => !current)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </label>

                  <button
                    type="submit"
                    className="button button--primary button--full auth-submit"
                    disabled={busy}
                  >
                    {busy ? <Spinner size="sm" /> : null}
                    {busy ? "Signing in…" : "Sign in to NOTIFIER"}
                    {!busy ? <ArrowRight size={17} /> : null}
                  </button>
                </form>
              ) : (
                <form className="auth-form" onSubmit={handleSignUp}>
                  <div className="field field--choice">
                    <span className="field__label">I'm joining as</span>
                    <div className="signup-roles">
                      <button
                        type="button"
                        className={`signup-role ${
                          signupRole === "student" ? "is-selected" : ""
                        }`}
                        onClick={() => setSignupRole("student")}
                        aria-pressed={signupRole === "student"}
                      >
                        <GraduationCap size={19} />
                        <span>
                          <strong>Student</strong>
                          <small>Instant access</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        className={`signup-role ${
                          signupRole === "faculty" ? "is-selected" : ""
                        }`}
                        onClick={() => setSignupRole("faculty")}
                        aria-pressed={signupRole === "faculty"}
                      >
                        <UserRound size={19} />
                        <span>
                          <strong>Faculty</strong>
                          <small>Approval required</small>
                        </span>
                      </button>
                      <button
                        type="button"
                        className={`signup-role signup-role--admin ${
                          signupRole === "admin" ? "is-selected" : ""
                        }`}
                        onClick={() => setSignupRole("admin")}
                        aria-pressed={signupRole === "admin"}
                      >
                        <ShieldCheck size={19} />
                        <span>
                          <strong>Admin</strong>
                          <small>Needs admin sign-up code</small>
                        </span>
                      </button>
                    </div>
                  </div>

                  <label className="field">
                    <span className="field__label">Full name</span>
                    <div className="input-with-icon">
                      <UserRound size={17} />
                      <input
                        type="text"
                        autoComplete="name"
                        placeholder="e.g. Priya Sharma"
                        value={signUpValues.name}
                        onChange={(event) =>
                          setSignUpValues((current) => ({
                            ...current,
                            name: event.target.value,
                          }))
                        }
                        required
                      />
                    </div>
                  </label>

                  <label className="field">
                    <span className="field__label">University email</span>
                    <div className="input-with-icon">
                      <Mail size={17} />
                      <input
                        type="email"
                        autoComplete="email"
                        placeholder="you@northgate.edu"
                        value={signUpValues.email}
                        onChange={(event) =>
                          setSignUpValues((current) => ({
                            ...current,
                            email: event.target.value,
                          }))
                        }
                        required
                      />
                    </div>
                  </label>

                  {signupRole === "admin" ? (
                    <label className="field">
                      <span className="field__label">Admin sign-up code</span>
                      <div className="input-with-icon">
                        <Lock size={17} />
                        <input
                          type="password"
                          autoComplete="off"
                          placeholder="Code from the server settings"
                          value={adminCode}
                          onChange={(event) => setAdminCode(event.target.value)}
                        />
                      </div>
                    </label>
                  ) : (
                    <label className="field">
                      <span className="field__label">
                        {signupRole === "faculty"
                          ? "Department"
                          : "Programme or department"}
                      </span>
                      <div className="input-with-icon">
                        <GraduationCap size={17} />
                        <input
                          type="text"
                          placeholder={
                            signupRole === "faculty"
                              ? "e.g. Department of Physics"
                              : "e.g. B.Tech · Computer Science"
                          }
                          value={signUpValues.department}
                          onChange={(event) =>
                            setSignUpValues((current) => ({
                              ...current,
                              department: event.target.value,
                            }))
                          }
                          required
                        />
                      </div>
                    </label>
                  )}

                  <label className="field">
                    <span className="field__label">Password</span>
                    <div className="input-with-icon input-with-icon--action">
                      <Lock size={17} />
                      <input
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder={
                          signupRole === "admin"
                            ? "At least 8 characters"
                            : "At least 6 characters"
                        }
                        minLength={signupRole === "admin" ? 8 : 6}
                        value={signUpValues.password}
                        onChange={(event) =>
                          setSignUpValues((current) => ({
                            ...current,
                            password: event.target.value,
                          }))
                        }
                        required
                      />
                      <button
                        type="button"
                        className="input-action"
                        onClick={() => setShowPassword((current) => !current)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </label>

                  {signupRole === "faculty" ? (
                    <p className="faculty-note">
                      <Clock3 size={14} />
                      An administrator must approve faculty accounts before
                      they can publish notifications.
                    </p>
                  ) : null}
                  {signupRole === "admin" ? (
                    <p className="faculty-note">
                      <ShieldCheck size={14} />
                      An admin account can approve faculty and remove members.
                      The admin sign-up code is set in the server environment
                      variable ADMIN_SIGNUP_CODE. If the site has no admin yet,
                      you can leave the code empty.
                    </p>
                  ) : null}

                  <button
                    type="submit"
                    className="button button--primary button--full auth-submit"
                    disabled={busy}
                  >
                    {busy ? <Spinner size="sm" /> : null}
                    {busy
                      ? "Creating account…"
                      : signupRole === "faculty"
                        ? "Request faculty access"
                        : signupRole === "admin"
                          ? "Create admin account"
                          : "Create student account"}
                    {!busy ? <ArrowRight size={17} /> : null}
                  </button>
                </form>
              )}

              {mode === "signin" && demoMode ? (
                <div className="demo-access">
                  <div className="demo-access__heading">
                    <span>One-click demo access</span>
                    <span className="demo-tag">Demo</span>
                  </div>
                  <div className="demo-grid">
                    {DEMO_ACCOUNTS.map((account) => {
                      const Icon = account.icon;
                      return (
                        <button
                          key={account.role}
                          type="button"
                          className="demo-account"
                          onClick={() => handleDemo(account)}
                          disabled={Boolean(demoBusy) || busy}
                          title={`Sign in as ${account.label}`}
                        >
                          {demoBusy === account.role ? (
                            <Spinner size="sm" />
                          ) : (
                            <Icon size={18} />
                          )}
                          <span>
                            <strong>{account.label}</strong>
                            <small>{account.help}</small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <details className="demo-details">
                    <summary>View demo credentials</summary>
                    <ul>
                      {DEMO_ACCOUNTS.map((account) => (
                        <li key={account.role}>
                          <span>{account.label}</span>
                          <code>{account.email}</code>
                          <code>{account.password}</code>
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              ) : null}

              <p className="auth-security">
                <Lock size={12} />
                Protected with secure, HTTP-only sessions.
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
