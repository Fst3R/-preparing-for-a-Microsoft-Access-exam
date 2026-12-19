import {useState} from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import {Select, TableData, settings} from './shared'
import {directions, empty} from './practice'

export function Wizard({task, design:d, update}) {
  const source = task.db.tables.find(t => t.name === d.source)
  const choices = settings(d.fields)
  const [record, setRecord] = useState(0)
  function toggle(f) {
    const fields = d.fields.includes(f) ? d.fields.filter(v => v !== f) : [...d.fields,f]
    const valid = key => fields.includes(key) ? key : ''
    update({fields, order:valid(d.order), group:valid(d.group), total:valid(d.total)})
  }
  return <div className="wizard">
    <div className="settings">
      <label>Источник записей<Select value={d.source} label="Источник записей" placeholder="Выбери таблицу"
        options={settings(task.db.tables.map(t => t.name))} set={source => {
          setRecord(0)
          update({...empty(task.kind), source})
        }}/></label>
      {source && <fieldset><legend>Поля</legend>{source.fields.map(f =>
        <label key={f}><input type="checkbox" checked={d.fields.includes(f)} onChange={() => toggle(f)}/>{f}</label>)}</fieldset>}
      {task.kind === 1 ? <>
        <label>Вид формы<Select label="Вид формы" options={settings(['В один столбец','Ленточный'])}
          value={d.layout} set={layout => update({layout})}/></label>
        <label>Заголовок<input value={d.name} placeholder="Имя формы" onChange={e => update({name:e.target.value})}/></label>
      </> : <>
        <label>Группировка<Select label="Группировка" value={d.group} set={group => update({group})} options={choices}/></label>
        <label>Сортировка<Select label="Сортировка" value={d.order} set={order => update({order})} options={choices}/></label>
        {d.order && <label>Порядок<Select label="Порядок" value={d.direction} set={direction => update({direction})} options={directions}/></label>}
        <label>Сумма в группе<Select label="Сумма в группе" value={d.total} set={total => update({total})}
          options={settings(d.fields.filter(f => source.types[source.fields.indexOf(f)] === 'number'))}/></label>
      </>}
    </div>
    <div className="preview-desk"><Preview task={task} d={d} record={record} setRecord={setRecord}/></div>
  </div>
}

function Preview({task, d, record, setRecord}) {
  const t = task.db.tables.find(t => t.name === d.source)
  if (!t || !d.fields.length) return <p className="muted">Выбери таблицу и поля для просмотра</p>
  const value = (row, key) => row[t.fields.indexOf(key)]
  const data = (rows, fields) => <TableData columns={fields} values={rows.map(row => fields.map(f => value(row,f)))}/>
  if (task.kind === 1) return <section className="paper"><h3>{d.name || 'Форма'}</h3>
    {d.layout === 'Ленточный' ? data(t.rows, d.fields) : <>
      {d.fields.map(f => <label key={f}>{f}<input readOnly value={value(t.rows[record], f)}/></label>)}
      <div className="record-nav">
        <button className="icon-btn" aria-label="Предыдущая запись" disabled={!record} onClick={() => setRecord(record-1)}><ChevronLeft/></button>
        {record+1} из {t.rows.length}
        <button className="icon-btn" aria-label="Следующая запись" disabled={record===t.rows.length-1} onClick={() => setRecord(record+1)}><ChevronRight/></button>
      </div></>}
  </section>
  const groups = [...new Set(t.rows.map(r => value(r,d.group)))].sort()
  return <section className="paper"><h3>{task.title}</h3>{groups.map((group,i) => {
    const rows = t.rows.filter(r => value(r,d.group) === group)
    if (d.order) rows.sort((a,b) => String(value(a,d.order)).localeCompare(String(value(b,d.order)),'ru',{numeric:true}) * (d.direction === 'ASC' ? 1 : -1))
    const fields = d.fields.filter(f => f !== d.group)
    return <div key={i} className="report-group">
      {d.group && <b>{d.group}: {group}</b>}
      {fields.length > 0 && data(rows,fields)}
      {d.total && <strong>Итого: {rows.reduce((sum,r) => sum + value(r,d.total),0)}</strong>}
    </div>
  })}</section>
}
