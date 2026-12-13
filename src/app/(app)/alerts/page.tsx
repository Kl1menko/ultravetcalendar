"use client"

import { useEffect, useState, useCallback } from "react"
import { Bell, Bug, Lightbulb, MessageSquare, Send, Trash2 } from "lucide-react"
import { useCalendarContext } from "@/context/calendar"
import { fetchNotices, createNotice, deleteNotice } from "@/lib/notices"
import {
  fetchFeedback,
  createFeedback,
  updateFeedbackStatus,
  deleteFeedback,
  fetchReplies,
  createReply,
  deleteReply,
} from "@/lib/feedback"
import { doctorShortName } from "@/lib/doctors"
import { Feedback, FeedbackReply, FeedbackStatus, FeedbackType, Notice } from "@/types"
import { EmptyState, PageHeader, Pills, Segmented } from "@/components/kit"

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "щойно"
  if (mins < 60) return `${mins} хв тому`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} год тому`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} д тому`
  return new Date(iso).toLocaleDateString("uk-UA", { day: "numeric", month: "short" })
}

// ─── Метадані статусів/типів фідбеку ─────────────────────────────────────────

const STATUS_META: Record<FeedbackStatus, { label: string; cls: string }> = {
  new: { label: "Новий", cls: "bg-[var(--blue-bg)] text-[var(--blue)]" },
  in_progress: { label: "В роботі", cls: "bg-[var(--amber-bg)] text-[var(--amber)]" },
  done: { label: "Закрито", cls: "bg-[var(--green-bg)] text-[var(--green)]" },
}
const STATUS_ORDER: FeedbackStatus[] = ["new", "in_progress", "done"]

const TYPE_META: Record<FeedbackType, { label: string; icon: typeof Bug; cls: string }> = {
  bug: { label: "Баг", icon: Bug, cls: "tint-rose" },
  improvement: { label: "Ідея", icon: Lightbulb, cls: "tint-lav" },
}

// ─── Сторінка ─────────────────────────────────────────────────────────────────

export default function AlertsPage() {
  const { user, role } = useCalendarContext()
  const [tab, setTab] = useState<"notices" | "feedback">("notices")

  // Бейдж єдиний на іконці «Сповіщення» й охоплює обидва канали (оголошення +
  // фідбек). Тож відкриття сторінки = переглянуто все: позначаємо обидва
  // last_seen і просимо layout перерахувати бейдж у нуль. Інакше непрочитане
  // в невідкритій вкладці тримало б бейдж нескінченно.
  useEffect(() => {
    const now = new Date().toISOString()
    localStorage.setItem("notices_last_seen", now)
    localStorage.setItem("feedback_last_seen", now)
    document.dispatchEvent(new CustomEvent("notices-seen"))
    document.dispatchEvent(new CustomEvent("feedback-seen"))
  }, [])

  // Admin прирівняний до головного лікаря (БД: is_head_doctor() = head|admin),
  // тож оголошення створюють обидві ролі.
  const isHead = role === "head" || role === "admin"
  const isAdmin = role === "admin"

  return (
    <div className="flex flex-col gap-2.5 md:gap-4">
      <PageHeader light="Сповіщення" strong="команди" />
      <Segmented
        label="Розділ"
        value={tab}
        onChange={setTab}
        className="md:w-[360px]"
        items={[
          { key: "notices", label: "Оголошення" },
          { key: "feedback", label: "Баги та ідеї" },
        ]}
      />
      {tab === "notices" ? (
        <NoticesTab user={user} isHead={isHead} />
      ) : (
        <FeedbackTab user={user} isAdmin={isAdmin} />
      )}
    </div>
  )
}

// Видалення у два дотики: перший показує підтвердження, другий видаляє.
// Втрата фокуса (тап деінде) скасовує.
function DeleteButton({ label, busy, onDelete }: { label: string; busy: boolean; onDelete: () => void }) {
  const [asking, setAsking] = useState(false)
  return (
    <button
      type="button"
      disabled={busy}
      aria-label={asking ? `Підтвердити: ${label}` : label}
      onClick={() => (asking ? onDelete() : setAsking(true))}
      onBlur={() => setAsking(false)}
      className={asking ? "pill pill-danger !px-4" : "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-[var(--ink-2)] transition-colors hover:text-[var(--red)] disabled:opacity-50"}
    >
      {busy ? "…" : asking ? "Видалити?" : <Trash2 className="size-[18px]" />}
    </button>
  )
}

// Текст у полі лишається, тож достатньо натиснути кнопку ще раз.
function SendError() {
  return (
    <p role="alert" className="mt-2 text-[14px] font-medium text-[var(--red)]">
      Не вдалося надіслати. Перевірте інтернет і спробуйте ще раз.
    </p>
  )
}

function ListSkeleton() {
  return (
    <div role="status" aria-label="Завантаження" className="grid animate-pulse gap-2.5 md:grid-cols-2 md:gap-4">
      {[0, 1, 2, 3].map((i) => <div key={i} className="bento h-32" />)}
    </div>
  )
}

const NOTICE_TINTS = ["tint-lav", "tint-sky", "tint-rose", "tint-sand", "tint-mint"]

// ─── Вкладка: оголошення (head → усі) ────────────────────────────────────────

function NoticesTab({
  user,
  isHead,
}: {
  user: ReturnType<typeof useCalendarContext>["user"]
  isHead: boolean
}) {
  const [notices, setNotices] = useState<Notice[]>([])
  const [loading, setLoading] = useState(true)
  const [text, setText] = useState("")
  const [publishing, setPublishing] = useState(false)
  const [failed, setFailed] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const data = await fetchNotices()
    setNotices(data)
    setLoading(false)
    localStorage.setItem("notices_last_seen", new Date().toISOString())
    document.dispatchEvent(new CustomEvent("notices-seen"))
  }, [])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setPublishing(true)
    const { error } = await createNotice(text.trim(), user.id)
    setPublishing(false)
    setFailed(Boolean(error))
    if (error) return
    setText("")
    load()
  }

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    await deleteNotice(id)
    setDeletingId(null)
    load()
  }

  return (
    <div className="flex flex-col gap-2.5 md:gap-4">
      {isHead && (
        <form onSubmit={handlePublish} className="bento p-4 md:p-5">
          <label className="field-label">
            Нове оголошення для всіх лікарів
            <textarea
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Наприклад: у п’ятницю працюємо до 16:00"
              required
              className="field !h-auto resize-none py-3 leading-relaxed"
            />
          </label>
          {failed && <SendError />}
          <button type="submit" disabled={publishing || !text.trim()} className="pill pill-dark mt-3 w-full md:ml-auto md:flex md:w-auto">
            <Send className="size-4" />
            {publishing ? "Надсилаю…" : "Надіслати всім"}
          </button>
        </form>
      )}

      {loading && notices.length === 0 ? (
        <ListSkeleton />
      ) : notices.length === 0 ? (
        <EmptyState icon={<Bell className="size-6" />} title="Поки тихо" text="Нових оголошень немає." />
      ) : (
        <div className="grid grid-cols-1 items-start gap-2.5 md:grid-cols-2 md:gap-4 xl:grid-cols-3">
          {notices.map((notice, i) => (
            <article key={notice.id} className={`${NOTICE_TINTS[i % NOTICE_TINTS.length]} rounded-[26px] p-5`}>
              <p className="whitespace-pre-wrap break-words text-[16px] leading-relaxed text-[var(--ink)]">{notice.text}</p>
              <div className="mt-2 flex min-h-11 items-center justify-between gap-2">
                <time dateTime={notice.created_at} className="text-[13px] text-[var(--ink-2)]">{timeAgo(notice.created_at)}</time>
                {isHead && (
                  <DeleteButton label="Видалити оголошення" busy={deletingId === notice.id} onDelete={() => handleDelete(notice.id)} />
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── Вкладка: фідбек (команда → admin) ───────────────────────────────────────

function FeedbackTab({
  user,
  isAdmin,
}: {
  user: ReturnType<typeof useCalendarContext>["user"]
  isAdmin: boolean
}) {
  const [items, setItems] = useState<Feedback[]>([])
  const [loading, setLoading] = useState(true)
  const [type, setType] = useState<FeedbackType>("bug")
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [filter, setFilter] = useState<FeedbackStatus | "all">("all")

  const authorName = (() => {
    const m = user.user_metadata ?? {}
    return (
      (typeof m.display_name === "string" && m.display_name.trim()) ||
      (typeof m.full_name === "string" && m.full_name.trim()) ||
      (user.email || "").split("@")[0]
    )
  })()

  const load = useCallback(async () => {
    setLoading(true)
    setItems(await fetchFeedback())
    setLoading(false)
    // Відкрили вкладку фідбеку → позначаємо активність переглянутою й
    // повідомляємо layout перерахувати бейдж.
    localStorage.setItem("feedback_last_seen", new Date().toISOString())
    document.dispatchEvent(new CustomEvent("feedback-seen"))
  }, [])

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load() }, [load])

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return
    setSending(true)
    const { error } = await createFeedback({ type, title: title.trim(), body: body.trim(), authorName })
    setSending(false)
    setFailed(Boolean(error))
    if (error) return
    setTitle("")
    setBody("")
    setType("bug")
    load()
  }

  const handleStatus = async (id: string, status: FeedbackStatus) => {
    setBusyId(id)
    await updateFeedbackStatus(id, status)
    setBusyId(null)
    load()
  }

  const handleDelete = async (id: string) => {
    setBusyId(id)
    await deleteFeedback(id)
    setBusyId(null)
    load()
  }

  const visible = filter === "all" ? items : items.filter((i) => i.status === filter)

  return (
    <div className="flex flex-col gap-2.5 md:gap-4">
      {/* Форма створення тікета — для команди. Адмін тікети приймає, а не
          створює, тож йому форму не показуємо. */}
      {!isAdmin && (
        <form onSubmit={handleSend} className="bento flex flex-col gap-3 p-4 md:p-5">
          <Segmented
            label="Тип звернення"
            value={type}
            onChange={setType}
            className="!bg-[var(--raised)]"
            items={[
              { key: "bug", label: <><Bug className="size-4" />Щось зламалось</> },
              { key: "improvement", label: <><Lightbulb className="size-4" />Є ідея</> },
            ]}
          />
          <label className="field-label">
            {type === "bug" ? "Що зламалось" : "Що покращити"}
            <input value={title} onChange={(e) => setTitle(e.target.value)} required className="field" />
          </label>
          <label className="field-label">
            <span>Деталі <span className="font-normal text-[var(--muted-col)]">необов’язково</span></span>
            <textarea
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={type === "bug" ? "На якому екрані, що робили, чого очікували" : "Як це мало б працювати"}
              className="field !h-auto resize-none py-3 leading-relaxed"
            />
          </label>
          {failed && <SendError />}
          <div className="flex flex-col gap-3 md:flex-row-reverse md:items-center md:justify-between">
            <button type="submit" disabled={sending || !title.trim()} className="pill pill-dark w-full md:w-auto">
              <Send className="size-4" />
              {sending ? "Надсилаю…" : "Надіслати"}
            </button>
            <p className="text-center text-[13px] text-[var(--muted-col)]">
              Від імені <span className="text-[var(--ink)]">{authorName}</span>
            </p>
          </div>
        </form>
      )}

      {items.length > 0 && (
        <Pills
          label="Статус"
          value={filter}
          onChange={setFilter}
          className="-mx-4 px-4 md:mx-0 md:px-0"
          items={[
            { key: "all", label: "Усі", count: items.length },
            ...STATUS_ORDER.map((st) => ({
              key: st,
              label: STATUS_META[st].label,
              count: items.filter((i) => i.status === st).length,
            })),
          ]}
        />
      )}

      {loading && items.length === 0 ? (
        <ListSkeleton />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<Lightbulb className="size-6" />}
          title={items.length > 0 ? "З таким статусом нічого немає" : "Тут поки тихо"}
          text={items.length > 0 ? undefined : isAdmin ? "Звернень від команди ще не було." : "Помітили помилку чи маєте ідею? Напишіть у формі вище."}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-2.5 md:grid-cols-2 md:gap-4">
          {visible.map((item) => {
            const T = TYPE_META[item.type]
            const canDelete = isAdmin || item.created_by === user.id
            return (
              <article key={item.id} className="bento p-4 md:p-5">
                <div className="flex min-h-11 items-center gap-2">
                  <span className={`${T.cls} inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium leading-none text-[var(--ink)]`}>
                    <T.icon className="size-3.5" />
                    {T.label}
                  </span>
                  {!isAdmin && (
                    <span className={`rounded-full px-3 py-1.5 text-[13px] font-medium leading-none ${STATUS_META[item.status].cls}`}>
                      {STATUS_META[item.status].label}
                    </span>
                  )}
                  {canDelete && (
                    <span className="ml-auto">
                      <DeleteButton label="Видалити звернення" busy={busyId === item.id} onDelete={() => handleDelete(item.id)} />
                    </span>
                  )}
                </div>

                <h2 className="mt-2 break-words text-[17px] font-semibold leading-snug text-[var(--ink)]">{item.title}</h2>
                {item.body && (
                  <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-[var(--ink-2)]">{item.body}</p>
                )}
                <p className="mt-2 text-[13px] text-[var(--muted-col)]">
                  {item.author_name ? doctorShortName(item.author_name) : "—"} · {timeAgo(item.created_at)}
                </p>

                {/* Зміна статусу — лише admin */}
                {isAdmin && (
                  <div role="group" aria-label="Статус звернення" className="mt-3 flex rounded-full bg-[var(--raised)] p-1">
                    {STATUS_ORDER.map((st) => (
                      <button
                        key={st}
                        type="button"
                        aria-pressed={item.status === st}
                        disabled={busyId === item.id || item.status === st}
                        onClick={() => handleStatus(item.id, st)}
                        className={`h-10 flex-1 cursor-pointer rounded-full text-[13px] font-medium transition-colors disabled:cursor-default ${
                          item.status === st ? STATUS_META[st].cls : "text-[var(--ink-2)]"
                        }`}
                      >
                        {STATUS_META[st].label}
                      </button>
                    ))}
                  </div>
                )}

                {/* Тред відповідей — пишуть admin та автор тікета */}
                <FeedbackReplies
                  feedbackId={item.id}
                  replyCount={item.reply_count ?? 0}
                  canReply={isAdmin || item.created_by === user.id}
                  isAdmin={isAdmin}
                  currentUserId={user.id}
                  authorName={authorName}
                />
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ─── Тред відповідей на тікет ────────────────────────────────────────────────

function FeedbackReplies({
  feedbackId,
  replyCount,
  canReply,
  isAdmin,
  currentUserId,
  authorName,
}: {
  feedbackId: string
  replyCount: number
  canReply: boolean
  isAdmin: boolean
  currentUserId: string
  authorName: string
}) {
  const [open, setOpen] = useState(false)
  const [replies, setReplies] = useState<FeedbackReply[]>([])
  const [loading, setLoading] = useState(false)
  const [text, setText] = useState("")
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setReplies(await fetchReplies(feedbackId))
    setLoading(false)
  }, [feedbackId])

  const toggle = () => {
    const next = !open
    setOpen(next)
    if (next && replies.length === 0) load()
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setSending(true)
    const { error } = await createReply({ feedbackId, body: text.trim(), authorName })
    setSending(false)
    setFailed(Boolean(error))
    if (error) return
    setText("")
    load()
  }

  const handleDelete = async (id: string) => {
    setBusyId(id)
    await deleteReply(id)
    setBusyId(null)
    load()
  }

  // Лічильник у згорнутому стані бере серверний replyCount; коли відкрито —
  // фактичну довжину завантаженого треду (актуальніше після додавання/видалення).
  const count = open ? replies.length : replyCount

  // Чужий тікет без відповідей: ні читати, ні писати нічого.
  if (!canReply && count === 0 && !open) return null

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="flex min-h-11 cursor-pointer items-center gap-2 text-[14px] font-medium text-[var(--ink)]"
      >
        <MessageSquare className="size-4" />
        {count > 0 ? `Відповіді · ${count}` : "Відповісти"}
      </button>

      {open && (
        <div className="flex flex-col gap-2">
          {loading && replies.length === 0 && (
            <span className="text-[14px] text-[var(--muted-col)]">Завантаження…</span>
          )}

          {replies.map((r) => {
            const mine = r.created_by === currentUserId
            return (
              <div
                key={r.id}
                className={`max-w-[88%] rounded-[18px] px-4 py-3 ${mine ? "tint-lav self-end rounded-br-[6px]" : "self-start rounded-bl-[6px] bg-[var(--raised)]"}`}
              >
                <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed text-[var(--ink)]">{r.body}</p>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[13px] text-[var(--ink-2)]">
                    {r.author_name ? doctorShortName(r.author_name) : "—"} · {timeAgo(r.created_at)}
                  </span>
                  {(isAdmin || mine) && (
                    <DeleteButton label="Видалити відповідь" busy={busyId === r.id} onDelete={() => handleDelete(r.id)} />
                  )}
                </div>
              </div>
            )
          })}

          {failed && <SendError />}
          {canReply && (
            <form onSubmit={handleSend} className="flex items-end gap-2">
              <textarea
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Ваша відповідь"
                aria-label="Ваша відповідь"
                className="field !h-auto min-h-12 flex-1 resize-none py-[11px]"
              />
              <button
                type="submit"
                aria-label="Надіслати відповідь"
                disabled={sending || !text.trim()}
                className="grid size-12 shrink-0 cursor-pointer place-items-center rounded-full bg-[var(--teal)] text-[var(--on-teal)] transition-opacity disabled:opacity-40"
              >
                <Send className="size-[18px]" />
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  )
}
