import { useState, useCallback, useEffect } from 'react'

const API_BASE = 'https://api.odcloud.kr/api/3083730/v1/uddi:6b8d6f79-21df-434b-aca1-d1c4477b3835'
const LOCAL_PROXY = 'http://localhost:8080/proxy?url='
const PER_PAGE = 10
const INITIAL_VISIBLE = 12
const LOAD_MORE_COUNT = 12

function normalizeItem(item, index) {
  return {
    no: item.연번 ?? item.no ?? index + 1,
    category: item.업종명 || item.category || '일반음식점',
    name: item.업소명 || item.name || '-',
    road: item['소재지도로명주소'] || item.소재지도로명주소 || item.road || '',
    jibun: item['소재지지번주소'] || item.소재지지번주소 || item.jibun || '',
    area: item.면적 != null ? String(item.면적) : (item.area != null ? String(item.area) : ''),
    date: item.데이터기준일 || item.date || '',
  }
}

async function fetchPage(apiKey, page, useProxy) {
  const url = `${API_BASE}?page=${page}&perPage=${PER_PAGE}&serviceKey=${encodeURIComponent(apiKey)}`
  const target = useProxy ? `${LOCAL_PROXY}${encodeURIComponent(url)}` : url
  const res = await fetch(target)
  const text = await res.text()
  const data = JSON.parse(text)
  const items = data.data || []
  const totalCount = data.totalCount ?? 0
  return { items, totalCount }
}

const STORAGE_KEY = 'gwanggu_api_key'

export default function App() {
  const [apiKey, setApiKey] = useState('')
  const [useLocalProxy, setUseLocalProxy] = useState(false)
  const [fullList, setFullList] = useState([])
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [keyLoaded, setKeyLoaded] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')

  useEffect(() => {
    if (keyLoaded) return
    let cancelled = false
    async function loadKey() {
      let key = ''
      try {
        const res = await fetch('/api-key.txt')
        if (res.ok) key = (await res.text()).trim()
      } catch {
        /* ignore */
      }
      if (!key) key = localStorage.getItem(STORAGE_KEY) || ''
      if (key && !cancelled) setApiKey(key)
      if (!cancelled) setKeyLoaded(true)
    }
    loadKey()
    return () => { cancelled = true }
  }, [keyLoaded])

  useEffect(() => {
    if (apiKey) localStorage.setItem(STORAGE_KEY, apiKey)
  }, [apiKey])

  const loadAllRestaurants = useCallback(async () => {
    if (!apiKey.trim()) {
      setError('일반인증키를 입력해 주세요.')
      return
    }
    setError(null)
    setLoading(true)
    setFullList([])
    setVisibleCount(INITIAL_VISIBLE)
    setAppliedSearch('')
    setSearchQuery('')

    try {
      const all = []
      let page = 1
      let totalCount = 1

      while (all.length < totalCount) {
        const { items, totalCount: total } = await fetchPage(apiKey.trim(), page, useLocalProxy)
        totalCount = total
        if (!items || items.length === 0) break
        items.forEach((item, i) => all.push(normalizeItem(item, all.length)))
        if (items.length < PER_PAGE) break
        page += 1
      }

      setFullList(all)
    } catch (err) {
      setError(err.message || 'API 호출 실패. 로컬 프록시 사용을 켜고 proxy-server.js를 실행해 보세요.')
    } finally {
      setLoading(false)
    }
  }, [apiKey, useLocalProxy])

  const showMore = () => {
    setVisibleCount((prev) => prev + LOAD_MORE_COUNT)
  }

  const filteredList = !appliedSearch.trim()
    ? fullList
    : fullList.filter((r) => {
        const q = appliedSearch.trim().toLowerCase()
        const name = (r.name || '').toLowerCase()
        const road = (r.road || '').toLowerCase()
        const jibun = (r.jibun || '').toLowerCase()
        return name.includes(q) || road.includes(q) || jibun.includes(q)
      })

  const handleSearch = () => {
    setAppliedSearch(searchQuery.trim())
    setVisibleCount(INITIAL_VISIBLE)
  }

  const visibleList = filteredList.slice(0, visibleCount)
  const hasMore = visibleCount < filteredList.length

  return (
    <>
      <header style={styles.header}>
        <h1 style={styles.title}>광주광역시 서구 음식점</h1>
        <p style={styles.subtitle}>공공데이터 기준 음식점 현황</p>
      </header>

      <section style={styles.section}>
        <label style={styles.label}>일반인증키 (공공데이터 API)</label>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder="인증키 입력"
          style={styles.input}
          disabled={loading}
        />
        <label style={styles.checkboxLabel}>
          <input
            type="checkbox"
            checked={useLocalProxy}
            onChange={(e) => setUseLocalProxy(e.target.checked)}
            disabled={loading}
          />
          로컬 프록시 사용 (proxy-server.js 실행 후)
        </label>
        <button
          type="button"
          onClick={loadAllRestaurants}
          disabled={loading}
          style={{ ...styles.btn, ...(loading ? styles.btnDisabled : {}) }}
        >
          {loading ? '전체 목록 로딩 중…' : '전체 목록 불러오기'}
        </button>
        {error && <p style={styles.error}>{error}</p>}
      </section>

      {fullList.length > 0 && (
        <>
          <section style={styles.searchSection}>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="식당 이름 또는 주소로 검색"
              style={styles.searchInput}
            />
            <button type="button" onClick={handleSearch} style={styles.searchBtn}>
              검색하기
            </button>
          </section>

          <section style={styles.listSection}>
            <div style={styles.listHeader}>
              <h2 style={styles.listTitle}>
                음식점 목록
                {appliedSearch && (
                  <span style={styles.searchBadge}> 검색: &quot;{appliedSearch}&quot;</span>
                )}
              </h2>
              <span style={styles.count}>
                표시 {visibleList.length} / {appliedSearch ? `검색결과 ${filteredList.length}` : `전체 ${fullList.length}`}개
              </span>
            </div>

          {filteredList.length === 0 ? (
            <p style={styles.noResult}>
              {appliedSearch ? `"${appliedSearch}"에 대한 검색 결과가 없습니다.` : '목록이 비어 있습니다.'}
            </p>
          ) : (
          <div className="restaurant-grid" style={styles.grid}>
            {visibleList.map((r) => (
              <article key={`${r.no}-${r.name}-${r.road}`} className="restaurant-card" style={styles.card}>
                <div style={styles.cardName}>{r.name}</div>
                <div style={styles.cardCategory}>{r.category} · 연번 {r.no}</div>
                <div style={styles.cardAddress}>{r.road}</div>
                <div style={styles.cardJibun}>{r.jibun}</div>
                <div style={styles.cardMeta}>
                  {r.area && `면적 ${r.area}㎡`}
                  {r.date && ` · 기준일 ${r.date}`}
                </div>
              </article>
            ))}
          </div>
          )}

          {hasMore && (
            <div style={styles.moreWrap}>
              <button type="button" onClick={showMore} style={styles.moreBtn}>
                더 보기
              </button>
            </div>
          )}
          </section>
        </>
      )}

      <footer style={styles.footer}>
        데이터 기준일: 2025-12-15 · 광주광역시 서구 음식점 공공데이터
      </footer>
    </>
  )
}

const styles = {
  header: {
    textAlign: 'center',
    marginBottom: '2rem',
    paddingBottom: '1.5rem',
    borderBottom: '1px solid var(--border)',
  },
  title: {
    fontSize: '1.75rem',
    fontWeight: 700,
    color: 'var(--accent)',
    marginBottom: '0.5rem',
  },
  subtitle: {
    fontSize: '0.95rem',
    color: 'var(--muted)',
  },
  section: {
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: 12,
    padding: '1rem 1.25rem',
    marginBottom: '2rem',
  },
  label: {
    display: 'block',
    fontSize: '0.85rem',
    color: 'var(--muted)',
    marginBottom: '0.5rem',
  },
  input: {
    width: '100%',
    padding: '0.6rem 0.75rem',
    fontSize: '0.9rem',
    border: '1px solid var(--border)',
    borderRadius: 8,
    background: 'var(--bg)',
    color: 'var(--text)',
    fontFamily: 'inherit',
  },
  checkboxLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '0.5rem',
    marginTop: '0.75rem',
    fontSize: '0.85rem',
    color: 'var(--muted)',
  },
  btn: {
    display: 'block',
    width: '100%',
    marginTop: '0.75rem',
    padding: '0.6rem 1rem',
    fontSize: '0.9rem',
    fontFamily: 'inherit',
    fontWeight: 600,
    color: 'var(--bg)',
    background: 'var(--accent)',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
  },
  btnDisabled: {
    opacity: 0.6,
    cursor: 'not-allowed',
  },
  error: {
    marginTop: '0.5rem',
    fontSize: '0.85rem',
    color: '#f85149',
  },
  searchSection: {
    display: 'flex',
    gap: '0.75rem',
    marginBottom: '1.5rem',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    padding: '0.6rem 0.75rem',
    fontSize: '0.95rem',
    border: '1px solid var(--border)',
    borderRadius: 8,
    background: 'var(--card)',
    color: 'var(--text)',
    fontFamily: 'inherit',
  },
  searchBtn: {
    padding: '0.6rem 1.25rem',
    fontSize: '0.9rem',
    fontFamily: 'inherit',
    fontWeight: 600,
    color: 'var(--bg)',
    background: 'var(--accent)',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
  },
  searchBadge: {
    fontWeight: 400,
    fontSize: '0.9rem',
    color: 'var(--muted)',
  },
  noResult: {
    padding: '2rem',
    textAlign: 'center',
    color: 'var(--muted)',
    fontSize: '0.95rem',
  },
  listSection: {
    marginBottom: '2rem',
  },
  listHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  listTitle: {
    fontSize: '1.1rem',
    fontWeight: 600,
  },
  count: {
    fontSize: '0.85rem',
    color: 'var(--muted)',
  },
  grid: {},
  card: {
    background: 'var(--card)',
    border: '1px solid var(--border)',
    borderRadius: 12,
    padding: '1.25rem 1.5rem',
    transition: 'border-color 0.2s, box-shadow 0.2s',
  },
  cardName: {
    fontSize: '1.1rem',
    fontWeight: 700,
    color: 'var(--accent)',
    marginBottom: '0.35rem',
  },
  cardCategory: {
    fontSize: '0.8rem',
    color: 'var(--muted)',
    marginBottom: '0.75rem',
  },
  cardAddress: {
    fontSize: '0.9rem',
    marginBottom: '0.25rem',
  },
  cardJibun: {
    fontSize: '0.85rem',
    color: 'var(--muted)',
    marginBottom: '0.25rem',
  },
  cardMeta: {
    fontSize: '0.85rem',
    color: 'var(--muted)',
    marginTop: '0.5rem',
  },
  moreWrap: {
    textAlign: 'center',
    marginTop: '1.5rem',
  },
  moreBtn: {
    padding: '0.6rem 2rem',
    fontSize: '0.95rem',
    fontFamily: 'inherit',
    fontWeight: 600,
    color: 'var(--bg)',
    background: 'var(--accent)',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
  },
  footer: {
    textAlign: 'center',
    marginTop: '2rem',
    paddingTop: '1rem',
    fontSize: '0.8rem',
    color: 'var(--muted)',
  },
}
