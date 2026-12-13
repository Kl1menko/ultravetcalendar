import Image from "next/image"

/** Круглий лоадер: комета навколо логотипа. Без label — суто декоративний. */
export function Loader({ className = "" }: { className?: string }) {
  return (
    <div className={`loader ${className}`} aria-hidden="true">
      <span className="loader-ring" />
      <span className="loader-cap" />
      <Image src="/logo.svg" alt="" width={697} height={736} className="loader-logo" priority unoptimized />
    </div>
  )
}

/** Лоадер на місці вмісту сторінки, поки дані ще в дорозі. */
export function PageLoader({ label = "Завантажуємо записи", className = "" }: { label?: string; className?: string }) {
  return (
    <div role="status" className={`page-loader ${className}`}>
      <Loader className="loader-inline" />
      <p className="text-[15px] text-[var(--ink-2)]">{label}</p>
    </div>
  )
}
