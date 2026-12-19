import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { CheckCircle2, Info, X, XCircle } from "lucide-react";

const ToastContext = createContext(null);
const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const toast = useCallback(
    (message, options = {}) => {
      const id = (counter.current += 1);
      const type = options.type || "success";
      setToasts((current) => [
        ...current.slice(-3),
        { id, message, title: options.title, type },
      ]);
      window.setTimeout(
        () => dismiss(id),
        type === "error" ? 6200 : 4200,
      );
      return id;
    },
    [dismiss],
  );

  const value = useMemo(() => toast, [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((item) => {
          const Icon = ICONS[item.type] || Info;
          return (
            <div className={`toast toast--${item.type}`} key={item.id}>
              <span className="toast__icon">
                <Icon size={19} />
              </span>
              <div className="toast__body">
                {item.title ? (
                  <p className="toast__title">{item.title}</p>
                ) : null}
                <p className="toast__message">{item.message}</p>
              </div>
              <button
                type="button"
                className="toast__close"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
              >
                <X size={15} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return context;
}
