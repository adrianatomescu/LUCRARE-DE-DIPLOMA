import { useCallback, useEffect, useState } from 'react'
import { Database, ChevronLeft, ChevronRight } from 'lucide-react'
import { getTables, getTableRows, type TableData } from '../../api/database'

export default function DatabaseViewer() {
  const [tables, setTables] = useState<string[]>([])
  const [selected, setSelected] = useState<string>('')
  const [data, setData] = useState<TableData | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getTables().then(r => {
      setTables(r.data)
      if (r.data.length > 0) setSelected(r.data[0])
      setLoading(false)
    })
  }, [])

  const loadRows = useCallback(async () => {
    if (!selected) return
    const response = await getTableRows(selected, page, 50)
    setData(response.data)
    setLoading(false)
  }, [selected, page])

  useEffect(() => {
    if (!selected) return
    setLoading(true)
    loadRows()
    const interval = window.setInterval(loadRows, 5_000)
    window.addEventListener('focus', loadRows)
    window.addEventListener('coreshield:data-changed', loadRows)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', loadRows)
      window.removeEventListener('coreshield:data-changed', loadRows)
    }
  }, [selected, page, loadRows])

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Database size={22} className="text-primary-400" />
          <h1 className="text-2xl font-bold gradient-text">Tabele Bază de Date</h1>
        </div>
        <select
          className="select text-sm w-56"
          value={selected}
          onChange={e => { setSelected(e.target.value); setPage(1) }}
        >
          {tables.map(t => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="text-gray-500 text-center py-12">Se încarcă...</div>
      ) : data ? (
        <>
          <div className="card p-0 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-3 text-gray-500">
                  {data.columns.map(col => (
                    <th key={col} className="text-left px-4 py-3 font-medium text-xs uppercase tracking-wider whitespace-nowrap">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.length === 0 && (
                  <tr><td colSpan={data.columns.length} className="text-center text-gray-500 py-8">Tabel gol</td></tr>
                )}
                {data.rows.map((row, i) => (
                  <tr key={i} className="border-t border-line-subtle hover:bg-surface-hover transition-colors">
                    {data.columns.map(col => (
                      <td key={col} className="px-4 py-2.5 text-gray-300 whitespace-nowrap max-w-xs truncate">
                        {row[col] === null || row[col] === undefined ? <span className="text-gray-600">—</span> : String(row[col])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between mt-4">
            <span className="text-gray-500 text-sm">
              {data.total} rânduri · pagina {data.page} din {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="btn-secondary text-sm px-3 py-1.5 inline-flex items-center gap-1 disabled:opacity-40"
              >
                <ChevronLeft size={14} /> Anterior
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="btn-secondary text-sm px-3 py-1.5 inline-flex items-center gap-1 disabled:opacity-40"
              >
                Următor <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}
