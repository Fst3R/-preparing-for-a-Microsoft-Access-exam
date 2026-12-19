import { useEffect, useRef } from 'react'
import { ChevronDown, X, FileChartColumn, PanelsTopLeft, Table2 } from 'lucide-react'

export const KindIcons = [Table2, PanelsTopLeft, FileChartColumn]

export function Modal({title, close, children, wide = false}) {
  const dialog = useRef(null)
  useEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={dialog} className={wide ? 'wide' : ''} aria-label={title} onCancel={close}
    onClick={e => {if (e.target === dialog.current) close()}}>
    <div className="dialog-content">
      <div className="dialog-top"><h2>{title}</h2><button className="icon-btn" onClick={close} aria-label="Закрыть"><X/></button></div>
      {children}
    </div>
  </dialog>
}

export function Select({value, set, label, placeholder = '—', options, children, disabled}) {
  return <div className={'select' + (!value ? ' blank' : '')}>
    <select aria-label={label} value={value} onChange={e => set(e.target.value)} disabled={disabled}>
      <option value="">{placeholder}</option>
      {options && Object.entries(options).map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      {children}
    </select>
    <ChevronDown size={16}/>
  </div>
}

export function TableData({columns, values}) {
  return <div className="data-scroll"><table className="data">
    <thead><tr>{columns.map((c,i) => <th key={i}>{c}</th>)}</tr></thead>
    <tbody>{values.map((row,i) => <tr key={i}>{row.map((v,j) =>
      <td key={j}>{typeof v === 'number' ? v.toLocaleString('ru-RU', {maximumFractionDigits: 4}) :
        v?.replace?.(/^(\d{4})-(\d\d)-(\d\d)$/, '$3.$2.$1') ?? 'NULL'}</td>)}</tr>)}</tbody>
  </table>{!values.length && <p className="muted">Нет подходящих записей</p>}</div>
}

export const settings = (items) => Object.fromEntries(items.map(s => [s, s]))
