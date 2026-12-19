import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  Eye,
  Send,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import {
  AUDIENCES,
  CATEGORIES,
  PRIORITIES,
  categoryById,
} from "../../shared/constants.js";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useToast } from "../lib/toast";
import { useMembers } from "../lib/members";
import Avatar from "./Avatar";
import CategoryIcon from "./CategoryIcon";
import PinToggle from "./PinToggle";
import Spinner from "./Spinner";
import SpecificStudentsPicker from "./SpecificStudentsPicker";

const TEMPLATES = [
  {
    label: "Exam update",
    title: "Mid-semester examination schedule update",
    body:
      "The revised mid-semester examination schedule has been published. Please check your programme sheet for updated room allocations and reporting times.\n\nCarry your university ID to every examination. Contact the examination cell if you have a timetable clash.",
    category: "exams",
    priority: "important",
  },
  {
    label: "Campus event",
    title: "Campus event invitation",
    body:
      "You are invited to a campus event hosted by our department.\n\nDate: \nTime: \nVenue: \n\nWe look forward to seeing you there.",
    category: "events",
    priority: "normal",
  },
  {
    label: "Placement drive",
    title: "Placement drive: registrations open",
    body:
      "Registrations are now open for the upcoming campus placement drive.\n\nEligibility: final-year students\nLast date to register: \n\nBring your updated resume and academic record to the pre-placement talk.",
    category: "placements",
    priority: "important",
  },
];

const AUDIENCE_HELP = {
  everyone: "Students, faculty and staff",
  students: "Student accounts only",
  faculty: "Faculty and staff accounts",
  specific: "Pick the students one by one",
};

export default function ComposeModal({ onClose, onSent }) {
  const { user } = useAuth();
  const toast = useToast();
  const members = useMembers();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [category, setCategory] = useState("academic");
  const [priority, setPriority] = useState("normal");
  const [audience, setAudience] = useState("students");
  const [pinned, setPinned] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef(null);
  const sendingRef = useRef(false);

  const allowedAudiences =
    user.role === "admin"
      ? AUDIENCES
      : AUDIENCES.filter((item) => item.id !== "faculty");

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => titleRef.current?.focus(), 80);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !sending) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, sending]);

  function applyTemplate(template) {
    setTitle(template.title);
    setBody(template.body);
    setCategory(template.category);
    setPriority(template.priority);
    setError("");
    titleRef.current?.focus();
  }

  async function handleSubmit(event) {
    event?.preventDefault?.();
    if (sendingRef.current) return;
    setError("");

    if (title.trim().length < 3) {
      setError("Add a title with at least 3 characters.");
      return;
    }
    if (body.trim().length < 5) {
      setError("Write a message before sending.");
      return;
    }

    sendingRef.current = true;
    setSending(true);
    try {
      const data = await api("/notifications", {
        method: "POST",
        body: {
          title: title.trim(),
          body: body.trim(),
          category,
          priority,
          audience,
          pinned,
          selectedStudents:
            audience === "specific" ? members.selectedIds : undefined,
        },
      });
      toast(
        `Delivered instantly to ${data.recipientCount} active ${
          data.recipientCount === 1 ? "account" : "accounts"
        }.`,
        { title: "Notification sent", type: "success" },
      );
      onSent(data.notification);
      onClose();
    } catch (requestError) {
      sendingRef.current = false;
      setError(requestError.message);
      setSending(false);
    }
  }

  const previewCategory = categoryById(category);
  const selectedCount = members.selectedStudents.length;
  const specificDisabled =
    sending ||
    !title.trim() ||
    !body.trim() ||
    (audience === "specific" && selectedCount === 0);

  return createPortal(
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !sending) onClose();
      }}
    >
      <div
        className="compose-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="compose-title"
      >
        <header className="compose-modal__header">
          <div>
            <span className="compose-modal__eyebrow">
              <Sparkles size={13} />
              New announcement
            </span>
            <h2 id="compose-title">Create a notification</h2>
            <p>Share an update with your campus community in real time.</p>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={sending}
            aria-label="Close composer"
          >
            <X size={19} />
          </button>
        </header>

        <div className="compose-modal__body">
          <form className="compose-form" onSubmit={handleSubmit}>
            <div className="quick-templates">
              <span>
                <Zap size={13} />
                Quick start
              </span>
              {TEMPLATES.map((template) => (
                <button
                  key={template.label}
                  type="button"
                  className="quick-template"
                  onClick={() => applyTemplate(template)}
                >
                  {template.label}
                </button>
              ))}
            </div>

            <label className="field">
              <span className="field__label">
                Title <span className="field__hint">Required</span>
              </span>
              <input
                ref={titleRef}
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={120}
                placeholder="e.g. Mid-semester exam schedule released"
              />
              <span className="field__count">{title.length}/120</span>
            </label>

            <label className="field">
              <span className="field__label">
                Message <span className="field__hint">Required</span>
              </span>
              <textarea
                value={body}
                onChange={(event) => setBody(event.target.value)}
                maxLength={2000}
                rows={7}
                placeholder="Write the full notice. Include dates, venues and any action students need to take."
              />
              <span className="field__count">{body.length}/2,000</span>
            </label>

            <div
              className="field field--choice"
              role="group"
              aria-labelledby="compose-category-label"
            >
              <span className="field__label" id="compose-category-label">
                Category
              </span>
              <div className="category-picker">
                {CATEGORIES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`category-choice ${
                      category === item.id ? "is-selected" : ""
                    }`}
                    style={{
                      "--choice-color": item.color,
                      "--choice-soft": item.soft,
                    }}
                    onClick={() => setCategory(item.id)}
                    aria-pressed={category === item.id}
                  >
                    <span className="category-choice__icon">
                      <CategoryIcon category={item.id} size={16} />
                    </span>
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="field field--choice"
              role="group"
              aria-labelledby="compose-priority-label"
            >
              <span className="field__label" id="compose-priority-label">
                Priority
              </span>
              <div className="segmented">
                {PRIORITIES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`segmented__item segmented__item--${item.id} ${
                      priority === item.id ? "is-selected" : ""
                    }`}
                    onClick={() => setPriority(item.id)}
                    aria-pressed={priority === item.id}
                  >
                    <span className="segmented__dot" />
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className="field field--choice"
              role="group"
              aria-labelledby="compose-audience-label"
            >
              <span className="field__label" id="compose-audience-label">
                Send to
              </span>
              <div className="audience-picker">
                {allowedAudiences.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`audience-choice ${
                      audience === item.id ? "is-selected" : ""
                    }`}
                    onClick={() => {
                      setAudience(item.id);
                      if (item.id !== "specific") members.clearSelected();
                    }}
                    aria-pressed={audience === item.id}
                  >
                    <span className="audience-choice__label">{item.label}</span>
                    <span className="audience-choice__help">
                      {AUDIENCE_HELP[item.id]}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="field field--pin">
              <span className="field__label">Pin notification</span>
              <div className="pin-field">
                <PinToggle
                  pinned={pinned}
                  onChange={(next) => setPinned(next)}
                  label={pinned ? "Pinned to top" : "Pin to top of feed"}
                />
                <span className="pin-field__hint">
                  Pinned notices stay above the rest of the feed.
                </span>
              </div>
            </div>

            {audience === "specific" ? (
              <SpecificStudentsPicker
                members={members.students}
                selectedIds={members.selectedIds}
                onChange={(selectedIds) => members.setFromIds(selectedIds)}
              />
            ) : null}

            {error ? (
              <div className="form-alert" role="alert">
                <AlertCircle size={16} />
                {error}
              </div>
            ) : null}
          </form>

          <aside className="compose-preview">
            <div className="compose-preview__label">
              <Eye size={14} />
              Live preview
            </div>
            <div
              className="preview-card"
              style={{
                "--category-color": previewCategory.color,
                "--category-soft": previewCategory.soft,
              }}
            >
              <div className="preview-card__meta">
                <span className="notification__category">
                  {previewCategory.label}
                </span>
                <span className={`priority-pill priority-pill--${priority}`}>
                  {priority !== "normal" ? (
                    <span className="priority-pill__dot" />
                  ) : null}
                  {PRIORITIES.find((item) => item.id === priority)?.label}
                </span>
              </div>
              <h4>{title.trim() || "Your notification title"}</h4>
              <p className={body.trim() ? "" : "is-placeholder"}>
                {body.trim() ||
                  "The message you write will appear here. Recipients will see it in their feed right away."}
              </p>
              <div className="preview-card__author">
                <Avatar name={user.name} size="xs" />
                <span>{user.name}</span>
                <span className="notification__dot">·</span>
                <span>Just now</span>
              </div>
            </div>
            <div className="compose-preview__note">
              <Zap size={14} />
              Recipients see this instantly — no refresh needed.
            </div>
            {audience === "specific" ? (
              <div className="compose-preview__recipients">
                <span>Selected</span>
                <strong>
                  {selectedCount} student{selectedCount !== 1 ? "s" : ""}
                </strong>
              </div>
            ) : (
              <div className="compose-preview__audience">
                <span>Audience</span>
                <strong>
                  {AUDIENCES.find((item) => item.id === audience)?.label}
                </strong>
              </div>
            )}

            {audience === "specific" ? (
              <div className="compose-modal__roadblock">
                <AlertCircle size={14} />
                <ul>
                  <li>Pick at least one student before sending.</li>
                  <li>Anyone not selected will not see this notice.</li>
                </ul>
              </div>
            ) : null}
          </aside>
        </div>

        <footer className="compose-modal__footer">
          <p>
            Signed in as <strong>{user.name}</strong>
            {audience === "specific" ? (
              <span className="compose-modal__meta-note">
                · {selectedCount}{" "}
                {selectedCount === 1 ? "student" : "students"}
              </span>
            ) : null}
          </p>
          <div className="compose-modal__footer-actions">
            <button
              type="button"
              className="button button--ghost"
              onClick={onClose}
              disabled={sending}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button--primary"
              onClick={handleSubmit}
              disabled={specificDisabled}
            >
              {sending ? <Spinner size="sm" /> : <Send size={16} />}
              {sending ? "Sending…" : "Send notification"}
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
