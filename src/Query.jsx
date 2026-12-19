import { useRef, useState } from 'react'
import { CalendarDays, Check, KeyRound, Hash, MousePointerClick, Plus, Sigma, Table2, Type, X, Pencil } from 'lucide-react'
import { Select, Modal } from './shared'
import { col } from './data'
import { directions, hasField, operations, ref } from './practice'

function Schema({db, add, selected}) {
  return <div className="canvas">
    <div className="diagram-scroll"><div className="diagram">
      {db.tables.map((t, index) => <div className={'entity t' + index} key={t.name}>
        <div className="entity-title"><Table2 size={16}/>{t.name}</div>
        <div className="fields">
          {t.fields.map((name, i) => {
            const id = t.name + '.' + name
            const Icon = !i ? KeyRound : t.types[i] === 'date' ? CalendarDays : t.types[i] === 'text' ? Type : Hash
            return <button key={name} title={`Добавить ${id}`} onClick={() => add(id)}
              className={selected.includes(id) ? 'chosen' : ''}>
              <Icon size={14} className={i === 0 ? 'key' : ''}/>{name}
              {selected.includes(id) && <Check size={13} className="selected-tick"/>}
            </button>
          })}
        </div>
        {index < 3 && <Connection t={t} next={db.tables[index + 1]}/>}
      </div>)}
    </div></div>
    <div className="canvas-hint"><MousePointerClick size={17}/>Нажми на поле в таблице, чтобы добавить его в запрос</div>
  </div>
}

function Connection({t, next}) {
  const key = t.fields.find(f => next.fields.includes(f))
  const a = t.fields.indexOf(key), b = next.fields.indexOf(key)
  const offset = b - a + (t.fields.length - next.fields.length) / 2
  return <div className="connection" style={{top: `calc(var(--head) + 5px + ${a + 0.5} * var(--row))`}}>
    <span>{a ? '∞' : '1'}</span><i/>
    <b style={{height: `calc(${Math.abs(offset)} * var(--row))`, top:`calc(${Math.min(0,offset)} * var(--row))`}}/>
    <div style={{top:`calc(${offset} * var(--row))`}}><i/><span>{b ? '∞' : '1'}</span></div>
  </div>
}

function Expression({db, initial, save, close}) {
  const [alias, setAlias] = useState(initial?.alias || '')
  const [text, setText] = useState(initial?.expression || '')
  const input = useRef(null)
  function insert(piece) {
    const field = input.current
    const end = field.selectionStart + piece.length
    setText(text.slice(0, field.selectionStart) + piece + text.slice(field.selectionEnd))
    requestAnimationFrame(() => {field.focus(); field.setSelectionRange(end,end)})
  }
  return <Modal title="Вычисляемое поле" close={close}>
    <label>Название столбца<input autoFocus placeholder="Например, Стоимость" value={alias} maxLength={50}
      onChange={e => setAlias(e.target.value.replace(/[[\].:]/g,''))}/></label>
    <label>Выражение<textarea ref={input} rows="3" placeholder="Выбирай поля и операции ниже или введи формулу" value={text} onChange={e => setText(e.target.value)}/></label>
    <div className="inserts">{['+', '−', '×', '÷', '(', ')'].map((o,i) =>
      <button key={o} onClick={() => insert([' + ', ' - ', ' * ', ' / ', '(', ')'][i])}>{o}</button>)}</div>
    <div className="formula-fields">{db.tables.map(t => <div key={t.name}><b>{t.name}</b>
      {t.fields.map(f => <button key={f} onClick={() => insert(ref(t.name+'.'+f))}>{f}</button>)}</div>)}</div>
    <div className="actions"><button className="btn primary" disabled={!text.trim()}
      onClick={() => save({expression: text.trim(), alias: alias.trim() || 'Выражение'})}>
      <Check/>{initial ? 'Сохранить' : 'Добавить поле'}</button></div>
  </Modal>
}

export function Query({task, design, update, sqlMode, sql, setSql}) {
  const {columns, totals} = design
  const [expression, setExpression] = useState(null)
  const scroll = useRef(null)
  const db = task.db
  const change = (index, patch) => update({columns: columns.map((c,i) => i === index ? {...c, ...patch} : c)})
  function add(newColumn, at = columns.findIndex(c => !hasField(c))) {
    if (at >= 0) change(at, newColumn)
    else {
      update({columns: [...columns, col('', newColumn)]})
      requestAnimationFrame(() => { if(scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth })
    }
  }
  function remove(index) {
    const next = columns.filter((_,i) => i !== index)
    if (next.length < 3) next.push(col())
    update({columns: next})
  }
  const rows = [
    ['Поле', (c, i) => <div className="field-select">
      {c.expression ?
        <button className="edit-expression" onClick={() => setExpression(i)} title={c.expression}>
          <span>{c.alias}</span><Pencil size={14}/></button> :
        <Select value={c.field} label={`Поле ${i+1}`} placeholder="Выбери поле" set={field => {
          if (field === 'formula') setExpression(i)
          else change(i, field ? {field} : col())
        }}>
          {db.tables.map(t => <optgroup key={t.name} label={t.name}>{t.fields.map(f =>
            <option key={f} value={t.name+'.'+f}>{f}</option>)}</optgroup>)}
          <option value="formula">ƒx Выражение…</option>
        </Select>}
      {(hasField(c) || columns.length > 3) && <button className="remove" title="Убрать столбец" onClick={() => remove(i)}><X size={14}/></button>}
    </div>],
    ['Имя таблицы', c => <span className="source-name">{c.field.split('.')[0] || '—'}</span>],
    ...(totals ? [['Групповая операция', (c,i) =>
      <Select label={`Групповая операция ${i+1}`} value={hasField(c) ? c.op : ''} options={operations} disabled={!hasField(c)}
        set={op => change(i, {op: op || 'GROUP', visible: op !== 'Where' && (c.visible || c.op === 'Where')})}/>]] : []),
    ['Сортировка', (c,i) => <Select label={`Сортировка ${i+1}`} options={directions} value={c.sort} set={sort => change(i, {sort})}/>],
    ['Вывод на экран', (c,i) => <input aria-label={`Вывод на экран ${i+1}`} type="checkbox" checked={hasField(c) && c.visible}
      disabled={!hasField(c) || (totals && c.op === 'Where')} onChange={e => change(i, {visible:e.target.checked})}/>],
    ['Условие отбора', (c,i) => <input aria-label={`Условие отбора ${i+1}`} type="text" value={c.filter} placeholder="—"
      onChange={e => change(i, {filter:e.target.value})}/>]
  ]
  if (sqlMode) return <div className="sql-pane">
    <div className="sql-label">SQL запроса</div>
    <textarea spellCheck="false" autoFocus aria-label="SQL запроса" value={sql} onChange={e => setSql(e.target.value)}
      placeholder={'SELECT [Название], [Цена]\nFROM [Товары];'.replace('[Название], [Цена]', '*').replace('Товары',db.tables[0].name)}/>
    <p>Редактор для SELECT. Изменения SQL хранятся отдельно от бланка. Изменение бланка заново соберёт SQL.</p>
  </div>
  return <>
    <Schema db={db} add={field => add({field})} selected={columns.map(c => c.field)}/>
    <div className="grid-bar">
      <button className="mini" aria-pressed={totals} onClick={() => update({totals:!totals,
        columns:columns.map(c => c.op === 'Where' ? {...c, op:'GROUP', visible:true} : c)})}><Sigma size={17}/>Итоги</button>
      <button className="mini" onClick={() => setExpression(-1)}><i>ƒx</i>Выражение</button>
      <button className="add-column" onClick={() => add({},-1)}><Plus size={17}/>Столбец</button>
    </div>
    <div className="grid-scroll" ref={scroll}>
      <table className="query-grid" style={{'--count': columns.length}}>
        <tbody>{rows.map(([name, render]) => <tr key={name}><th>{name}</th>
          {columns.map((c,i) => <td key={i} className={hasField(c) ? 'populated' : ''}>{render(c,i)}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    {expression !== null && <Expression db={db} initial={columns[expression]} close={() => setExpression(null)}
      save={value => {add({field:'', ...value}, expression === -1 ? undefined : expression); setExpression(null)}}/>}
  </>
}
