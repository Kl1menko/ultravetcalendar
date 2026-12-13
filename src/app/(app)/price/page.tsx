"use client"

import { useState, useMemo } from "react"
import { PRICE_LIST, type PriceCategory } from "@/lib/price-list"
import { EmptyState, Highlight, PageHeader, Pills, SearchField } from "@/components/kit"
import { SearchX } from "lucide-react"

function norm(s: string) {
  return s.trim().toLowerCase()
}

/** Лишає категорії з елементами, що збігаються із запитом (по назві/нотатці/тарифах). */
function filterPrice(query: string): PriceCategory[] {
  const q = norm(query)
  if (!q) return PRICE_LIST

  return PRICE_LIST.map((cat) => {
    const catMatch = norm(cat.title).includes(q)
    const items = cat.items.filter((item) => {
      if (catMatch) return true
      const haystack = [
        item.name,
        item.note ?? "",
        item.price ?? "",
        ...(item.tiers?.map((t) => `${t.label} ${t.price}`) ?? []),
      ]
        .join(" ")
        .toLowerCase()
      return haystack.includes(q)
    })
    return { ...cat, items }
  }).filter((cat) => cat.items.length > 0)
}

const TINTS = ["tint-lav", "tint-rose", "tint-sky", "tint-mint", "tint-sand"]
const ALL = "all"
const CATEGORIES = [
  { key: ALL, label: "Усе" },
  ...PRICE_LIST.map((c) => ({ key: c.title, label: c.title })),
]

export default function PricePage() {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState(ALL)
  // Пошук іде по всьому прайсу, навіть якщо обрано категорію: людина шукає
  // послугу, а не місце, де вона лежить.
  const filtered = useMemo(() => {
    if (norm(query)) return filterPrice(query)
    return category === ALL ? PRICE_LIST : PRICE_LIST.filter((c) => c.title === category)
  }, [query, category])

  return (
    <div className="flex flex-col gap-2.5 md:gap-4">
      <PageHeader light="Прайс" strong="клініки" />
      <SearchField value={query} onChange={setQuery} placeholder="Назва послуги" />
      {!norm(query) && (
        <Pills items={CATEGORIES} value={category} onChange={setCategory} label="Категорія" className="-mx-4 px-4 md:mx-0 md:flex-wrap md:px-0" />
      )}

      {filtered.length === 0 ? (
        <EmptyState icon={<SearchX className="size-6" />} title="Такої послуги немає" text="Спробуйте іншу назву або частину слова." />
      ) : (
        <div className="gap-4 md:columns-2 xl:columns-3">
          {filtered.map((cat) => (
            <section
              key={cat.title}
              className={`${TINTS[PRICE_LIST.findIndex((c) => c.title === cat.title) % TINTS.length]} mb-2.5 break-inside-avoid rounded-[26px] p-2 md:mb-4`}
            >
              <div className="px-3 pb-3 pt-2.5">
                <h2 className="text-[18px] font-semibold leading-tight text-[var(--ink)]">{cat.title}</h2>
                {cat.subtitle && <p className="mt-1 text-[13px] text-[var(--ink-2)]">{cat.subtitle}</p>}
              </div>
              <ul className="rounded-[20px] bg-[var(--raised)] px-4">
                {cat.items.map((item) => (
                  <li key={item.name} className="border-b border-[var(--line)] py-3.5 last:border-b-0">
                    <div className="flex items-baseline justify-between gap-4">
                      <span className="min-w-0 text-[15px] leading-snug text-[var(--ink)]">
                        <Highlight text={item.name} query={query} />
                      </span>
                      {item.price && (
                        <span className="shrink-0 text-[16px] font-semibold text-[var(--ink)]">{item.price}</span>
                      )}
                    </div>
                    {item.tiers && (
                      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                        {item.tiers.map((t) => (
                          <div key={t.label} className="flex flex-wrap items-baseline justify-between gap-x-2 rounded-[12px] bg-[var(--surface)] px-3 py-2">
                            <span className="text-[13px] text-[var(--ink-2)]">{t.label}</span>
                            <span className="text-[14px] font-semibold text-[var(--ink)]">{t.price}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {item.note && <p className="mt-2 text-[13px] text-[var(--amber)]">{item.note}</p>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
