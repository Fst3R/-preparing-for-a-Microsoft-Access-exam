import {useState, useEffect, useRef} from 'react'
import {createRoot} from 'react-dom/client'
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, CircleCheck, CircleAlert,
  CodeXml, Database, Download, Eye, LayoutDashboard, Lightbulb, ListChecks, Maximize,
  Minimize, PanelsTopLeft, Play, Plus, RotateCcw, Tickets, Trash2, Trophy, Upload, FileChartColumn, Table2 } from 'lucide-react'
import {tasks, types} from './data'
import {buildSQL, checkQuery, checkWizard, createDB, empty, run} from './practice'
import {Modal, KindIcons, TableData} from './shared'
import {Query} from './Query'
import {Wizard} from './Wizard'
import './styles.css'

const engine = window.initSqlJs()
const storageKey = 'accesslab-v2'
function load() {
  try {return JSON.parse(localStorage.getItem(storageKey)) || {}} catch {return {}}
}
const initial = load()
const blankTable = (name='НоваяТаблица') => ({name, fields:['Код','Название'], types:['number','text'], rows:[[1,'']]})

function App() {
  const [current,setCurrent] = useState(initial.current || 0)
  const [drafts,setDrafts] = useState(initial.drafts || {})
  const [solved,setSolved] = useState(initial.solved || [])
  const [custom,setCustom] = useState(initial.custom || [{id:'mydb', name:'Моя база', tables:[blankTable('Таблица1')]}])
  const [modal,setModal] = useState('')
  const [expanded,setExpanded] = useState(false)
  const [result,setResult] = useState({})
  const allDBs = [...tasks.map(t=>t.db).filter((d,i,a)=>a.findIndex(x=>x.id===d.id)===i), ...custom]
  const [sandbox,setSandbox] = useState({dbId:'store', design:empty(0), sql:null, sqlMode:false, result:null})
  const task = tasks[current]
  const draft = drafts[current] || {}
  const design = draft.design || empty(task.kind)
  const sql = task.kind === 0 ? draft.sql ?? buildSQL(task.db, design) : ''
  const query = !task.kind
  const Icon = KindIcons[task.kind]
  const close = () => setModal('')
  const save = patch => setDrafts({...drafts,[current]:{...draft,...patch}})
  const update = patch => save({design:{...design,...patch}, sql:null})
  useEffect(() => {
    try {localStorage.setItem(storageKey,JSON.stringify({current,drafts,solved,custom}))} catch {}
  }, [current,drafts,solved,custom])
  function go(index) {
    setCurrent(index)
    close()
    setExpanded(false)
    window.scrollTo(0,0)
  }
  async function execute(check, text = sql) {
    let store
    try {
      let actual, expected, message = ''
      if (query) {
        store = createDB(await engine,task.db)
        actual = run(store,task.db,text)
        if (check) {
          expected = run(store,task.db,buildSQL(task.db,task.answer))
          message = checkQuery(task,actual,expected)
        }
      } else message = checkWizard(task, design)
      if (check && !message && !solved.includes(current)) setSolved([...solved,current])
      setResult({actual,expected,message,check})
    } catch (error) {setResult({message:error.message,check})}
    finally {store?.close()}
    setModal('result')
  }
  async function upload(file) {
    const name = file.name.toLowerCase()
    if (name.endsWith('.accdb') || name.endsWith('.mdb')) {
      setResult({message:`Файл «${file.name}» получен. Браузер не может открыть Access-файл напрямую, поэтому автоматически проверяю SQL/CSV. Для автопроверки выгрузи SQL-запрос (.sql/.txt) или результат в CSV. Сам .accdb файл всё равно можно принести/отправить преподавателю.`, check:true, uploaded:file.name})
      setModal('result'); return
    }
    const text = await file.text()
    if (name.endsWith('.csv')) {
      const rows = text.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(Boolean).map(r=>r.split(';').length>1?r.split(';'):r.split(','))
      const [columns,...values] = rows
      const actual = {columns: columns || [], values: values.map(r => r.map(v => v===''?null:isNaN(v)||v.trim()===''?v:Number(v)))}
      let store, expected, message=''
      try { store=createDB(await engine,task.db); expected=run(store,task.db,buildSQL(task.db,task.answer)); message=checkQuery(task,actual,expected) }
      catch(e){ message=e.message } finally{store?.close()}
      if (!message && !solved.includes(current)) setSolved(s=>s.includes(current)?s:[...s,current])
      setResult({actual,expected,message,check:true,uploaded:file.name}); setModal('result'); return
    }
    save({sql:text, sqlMode:true})
    await execute(true, text)
    setResult(r => ({...r, uploaded:file.name}))
  }
  useEffect(() => {
    const shortcuts = e => {
      if (modal) return
      if (e.key==='Escape') setExpanded(false)
      if ((e.ctrlKey || e.metaKey) && e.key==='Enter') {
        e.preventDefault()
        execute(!query)
      }
    }
    window.addEventListener('keydown',shortcuts)
    return () => window.removeEventListener('keydown',shortcuts)
  })
  return <>
    <header><div className="wrap header-inner">
      <div className="brand"><img src="assets/logo.svg" alt=""/>AccessLab</div>
      <nav>
        <button className="active" onClick={() => window.scrollTo(0,0)}><LayoutDashboard/>Тренажёр</button>
        <button onClick={() => setModal('tasks')}><Tickets/>Все билеты</button>
        <button onClick={() => setModal('mydb')}><Database/>Моя база</button>
        <button onClick={() => setModal('sandbox')}><PanelsTopLeft/>Песочница</button>
        <button onClick={() => setModal('guide')}><BookOpen/>Шпаргалка</button>
      </nav>
      <button className="progress" onClick={() => setModal('tasks')} title="Решённые билеты">
        <Trophy className="trophy" size={22}/><span>{solved.length} из {tasks.length}</span>
        <div className="track"><div style={{width:100*solved.length/tasks.length+'%'}}/></div>
      </button>
    </div></header>
    <main className="wrap">
      <aside>
        <div className="task-card box">
          <div className="ticket-head">
            <div><h1>Билет №{current+1}</h1><div className="kind"><Icon size={16}/>{types[task.kind]}</div></div>
            <img src="assets/computer.svg" alt=""/>
          </div>
          <div className="description">
            <h2>{task.title}{solved.includes(current) && <CircleCheck className="done" aria-label="Решено"/>}</h2>
            {task.exam && <p className="exam-note">Экзаменационный билет: реши сам и загрузи SQL/CSV для проверки.</p>}
            <p>{['Создай запрос, который выводит:', 'Создай форму по образцу:', 'Создай отчёт по требованиям:'][task.kind]}</p>
            <ul>{task.goals.map(g => <li key={g}>{g}</li>)}</ul>
            <button className="source-db" onClick={() => setModal('data')}>
              <div><Database size={21}/></div><span><small>База данных</small>{task.db.name}</span><ChevronRight size={19}/>
            </button>
          </div>
          <div className="help-links">
            <button onClick={() => setModal('hint')}><Lightbulb className="bulb"/>Подсказка<ChevronRight/></button>
            <button onClick={() => setModal('solution')}><Eye className="eye"/>Показать решение<ChevronRight/></button>
          </div>
        </div>
        <div className="paging">
          <button disabled={!current} onClick={() => go(current-1)} aria-label="Предыдущий билет"><ArrowLeft/></button>
          <div>{tasks.map((t,i) => <button key={i} title={`Билет №${i+1}. ${t.title}`} onClick={() => go(i)}
            className={i === current ? 'current' : solved.includes(i) ? 'solved' : ''}/>)}</div>
          <button disabled={current===tasks.length-1} onClick={() => go(current+1)} aria-label="Следующий билет"><ArrowRight/></button>
        </div>
      </aside>
      <section className={'workspace box' + (expanded ? ' expanded' : '')}>
        <div className="toolbar">
          {query ? <div className="tabs">
            <button className={!draft.sqlMode ? 'on' : ''} onClick={() => save({sqlMode:false})}><PanelsTopLeft/>Конструктор</button>
            <button className={draft.sqlMode ? 'on' : ''} onClick={() => save({sqlMode:true})}><CodeXml/>SQL</button>
          </div> : <h3><Icon/>{task.kind === 1 ? 'Мастер форм' : 'Мастер отчётов'}</h3>}
          <div className="tools">
            <button title="Сбросить" onClick={() => setModal('reset')}><RotateCcw size={17}/><span>Сбросить</span></button>
            <button title={expanded ? 'Свернуть' : 'Развернуть'} onClick={() => setExpanded(!expanded)}>
              {expanded ? <Minimize size={18}/> : <Maximize size={18}/>}</button>
          </div>
        </div>
        {query ? <Query key={current} task={task} design={design} update={update} sqlMode={draft.sqlMode} sql={sql} setSql={text=>save({sql:text})}/>
          : <Wizard key={current} task={task} design={design} update={update}/>}
        <div className="workspace-footer">
          {query && <label className="btn run file-btn" title="Загрузить .sql, .csv или .accdb"><Upload size={18}/>Загрузить файл
            <input type="file" accept=".sql,.txt,.csv,.json,.accdb,.mdb" hidden onChange={e => {const f=e.target.files?.[0]; e.target.value=''; if(f) upload(f)}}/></label>}
          {query && <button className="btn run" onClick={() => execute(false)} title="Выполнить запрос (Ctrl + Enter)"><Play size={18}/>Выполнить</button>}
          <button className="btn primary" onClick={() => execute(true)}><Check/>Проверить</button>
        </div>
      </section>
    </main>
    {modal === 'tasks' && <Catalog {...{current,solved,close,go}}/>}
    {modal === 'data' && <Data db={task.db} close={close}/>}
    {modal === 'mydb' && <MyDB custom={custom} setCustom={setCustom} close={close}/>}
    {modal === 'sandbox' && <Sandbox allDBs={allDBs} sandbox={sandbox} setSandbox={setSandbox} close={close}/>}
    {modal === 'guide' && <Guide close={close} openData={() => setModal('data')}/>}
    {modal === 'reset' && <Modal title="Сбросить задание?" close={close}>
      <p>Текущий {query ? 'запрос и текст SQL' : 'макет'} будут очищены. Прогресс по билетам сохранится.</p>
      <div className="actions"><button className="btn" onClick={close}>Отмена</button><button className="btn primary" onClick={() => {
        save({design:empty(task.kind),sql:null,sqlMode:false})
        close()
      }}>Сбросить</button></div>
    </Modal>}
    {modal === 'hint' && <Hints task={task} close={close}/>}
    {modal === 'solution' && <Solution task={task} close={close} apply={() => {
      save({design:task.answer,sql:null,sqlMode:false})
      close()
    }}/>}
    {modal === 'result' && <Result result={result} close={close} task={task} hint={() => setModal('hint')}
      next={() => current < tasks.length-1 ? go(current+1) : setModal('tasks')} last={current===tasks.length-1}/>}
  </>
}

function Catalog({current, solved, close, go}) {
  const [kind,setKind] = useState(-1)
  return <Modal title="Все билеты" close={close} wide>
    <div className="chips">{['Все',...types].map((name,i) => <button key={name} className="mini" aria-pressed={kind===i-1}
      onClick={() => setKind(i-1)}>{name}</button>)}</div>
    <div className="catalog">{tasks.map((t,i) => {
      const Icon = KindIcons[t.kind]
      return (kind === -1 || kind === t.kind) && <button key={i} className={i===current?'selected':''} onClick={() => go(i)}>
        <span className={'badge b'+t.kind}><Icon/></span>
        <span><small>№{i+1} · {types[t.kind]}</small>{t.title}</span>
        {solved.includes(i) ? <CircleCheck className="done" aria-label="Решено"/> : <ChevronRight/>}
      </button>
    })}</div>
  </Modal>
}

function DownloadDB({db}) {
  return <a className="btn" href={`bases/${db.id}.accdb`} download={`${db.name}.accdb`}><Download/>Скачать базу .accdb</a>
}

function Data({db,close}) {
  const [index,setIndex] = useState(0)
  const t = db.tables[index]
  return <Modal title={db.name} close={close} wide>
    <div className="chips">{db.tables.map((t,i) => <button key={t.name} className="mini" aria-pressed={index===i} onClick={() => setIndex(i)}>
      <Table2 size={16}/>{t.name}</button>)}</div>
    <TableData columns={t.fields} values={t.rows}/>
    <p className="muted">Записей: {t.rows.length}. В файле Access уже есть все четыре таблицы и связи между ними.</p>
    <DownloadDB db={db}/>
  </Modal>
}

function Hints({task,close}) {
  const [n,setN] = useState(1)
  return <Modal title="Подсказка" close={close}>
    <ol>{task.tips.slice(0,n).map(t => <li key={t}>{t}</li>)}</ol>
    <div className="actions">{n < task.tips.length && <button className="btn" onClick={() => setN(n+1)}>Ещё подсказка</button>}
      <button className="btn primary" onClick={close}>Попробовать</button></div>
  </Modal>
}

function Solution({task,close,apply}) {
  return <Modal title={task.title} close={close} wide>
    <h3>Как сделать в Access</h3>
    <ol>{!task.kind && <li>Открой базу «{task.db.name}». Выбери «Создание» → «Конструктор запросов». Добавь таблицы: {
      task.db.tables.filter(t => buildSQL(task.db,task.answer).includes(`[${t.name}]`)).map(t => t.name).join(', ')}.</li>}
      {task.tips.map(t => <li key={t}>{t}</li>)}
      <li>{!task.kind ? 'Нажми «Выполнить» (красный восклицательный знак), затем Ctrl + S.' : 'Нажми «Готово».'} Сохрани под именем «{task.title}».</li>
    </ol>
    {!task.kind && <><h3>Режим SQL</h3><pre>{buildSQL(task.db, task.answer)}</pre></>}
    <div className="actions spread"><DownloadDB db={task.db}/><button className="btn primary" onClick={apply}>Подставить решение</button></div>
  </Modal>
}

function Result({result:r,task,close,hint,next,last}) {
  const title = r.message ? 'Есть что исправить' : r.check ? 'Всё верно!' : 'Результат запроса'
  return <Modal title={title} close={close} wide={!!r.actual}>
    {r.uploaded && <p className="muted">Файл: {r.uploaded}</p>}
    {r.message ? <p className="feedback wrong"><CircleAlert/>{r.message}</p> :
      r.check && <p className="feedback right"><CircleCheck/>Билет «{task.title}» решён. Прогресс сохранён.</p>}
    {r.actual && <><p>Получено строк: {r.actual.values.length}</p><TableData {...r.actual}/></>}
    {r.message && r.expected && <details><summary>Ожидаемый результат</summary><TableData {...r.expected}/></details>}
    <div className="actions">
      {r.message && <button className="btn" onClick={hint}><Lightbulb/>Подсказка</button>}
      <button className="btn" onClick={close}>К заданию</button>
      {r.check && !r.message && <button className="btn primary" onClick={next}>{last ? 'Все билеты' : 'Следующий билет'}<ArrowRight/></button>}
    </div>
  </Modal>
}

function MyDB({custom,setCustom,close}) {
  const [dbIndex,setDbIndex] = useState(0)
  const [tIndex,setTIndex] = useState(0)
  const db = custom[dbIndex]
  const t = db?.tables[tIndex]
  function setDB(patch){ setCustom(custom.map((d,i)=>i===dbIndex?{...d,...patch}:d)) }
  function setTable(patch){ setDB({tables: db.tables.map((x,i)=>i===tIndex?{...x,...patch}:x)}) }
  function addTable(){ const name=`Таблица${db.tables.length+1}`; setDB({tables:[...db.tables, blankTable(name)]}); setTIndex(db.tables.length) }
  function addField(){ const name=`Поле${t.fields.length+1}`; setTable({fields:[...t.fields,name], types:[...t.types,'text'], rows:t.rows.map(r=>[...r,''])}) }
  function setField(i, name){ const fields=t.fields.slice(); fields[i]=name; setTable({fields}) }
  function setType(i, type){ const types=t.types.slice(); types[i]=type; const rows=t.rows.map(r=>{const row=r.slice(); row[i]=type==='number'?(Number(row[i])||0):String(row[i]??''); return row}); setTable({types,rows}) }
  function delField(i){ if(t.fields.length<=1) return; setTable({fields:t.fields.filter((_,j)=>j!==i), types:t.types.filter((_,j)=>j!==i), rows:t.rows.map(r=>r.filter((_,j)=>j!==i))}) }
  function addRow(){ setTable({rows:[...t.rows, t.types.map(tp=>tp==='number'?0:'')]}) }
  function setCell(r,c,value){ const rows=t.rows.map(row=>row.slice()); rows[r][c]=t.types[c]==='number'?(value===''?0:Number(value)):value; setTable({rows}) }
  function delRow(r){ if(t.rows.length<=1) return; setTable({rows:t.rows.filter((_,i)=>i!==r)}) }
  function addDB(){ setCustom([...custom,{id:'mydb'+Date.now(), name:`Моя база ${custom.length+1}`, tables:[blankTable('Таблица1')]}]); setDbIndex(custom.length); setTIndex(0) }
  return <Modal title="Моя база (создай таблицы сам)" close={close} wide>
    <p className="muted">Здесь можно создать свою базу как в Access: таблицы, поля, типы и записи. Данные сохраняются в браузере. Эту базу удобно использовать для тренировки «с нуля».</p>
    <div className="chips" style={{marginTop:12}}>{custom.map((d,i)=><button key={d.id} className="mini" aria-pressed={dbIndex===i} onClick={()=>{setDbIndex(i);setTIndex(0)}}>{d.name}</button>)}
      <button className="mini" onClick={addDB}><Plus size={16}/>База</button></div>
    {db && <>
      <label>Название базы<input value={db.name} onChange={e=>setDB({name:e.target.value})}/></label>
      <div className="chips">{db.tables.map((x,i)=><button key={i} className="mini" aria-pressed={tIndex===i} onClick={()=>setTIndex(i)}><Table2 size={16}/>{x.name}</button>)}
        <button className="mini" onClick={addTable}><Plus size={16}/>Таблица</button>
        {db.tables.length>1 && <button className="mini" onClick={()=>{setDB({tables:db.tables.filter((_,i)=>i!==tIndex)}); setTIndex(Math.max(0,tIndex-1))}}><Trash2 size={16}/>Удалить таблицу</button>}
      </div>
      {t && <>
        <label>Название таблицы<input value={t.name} onChange={e=>setTable({name:e.target.value})}/></label>
        <div className="data-scroll"><table className="data">
          <thead><tr>{t.fields.map((f,i)=><th key={i}>
            <input value={f} onChange={e=>setField(i,e.target.value)} style={{width:'100%',marginBottom:6}}/>
            <div style={{display:'flex',gap:6,alignItems:'center'}}>
              <select value={t.types[i]} onChange={e=>setType(i,e.target.value)}>
                <option value="text">Текст</option><option value="number">Число</option><option value="date">Дата</option>
              </select>
              <button className="icon-btn" onClick={()=>delField(i)} aria-label="Удалить поле"><Trash2 size={14}/></button>
            </div>
          </th>)}<th style={{width:60}}></th></tr></thead>
          <tbody>{t.rows.map((row,r)=><tr key={r}>{row.map((v,c)=><td key={c}>
            <input value={v ?? ''} type={t.types[c]==='number'?'number':'text'} onChange={e=>setCell(r,c,e.target.value)} style={{width:'100%'}}/>
          </td>)}<td><button className="icon-btn" onClick={()=>delRow(r)} aria-label="Удалить строку"><Trash2 size={14}/></button></td></tr>)}</tbody>
        </table></div>
        <div className="actions" style={{justifyContent:'flex-start'}}>
          <button className="btn" onClick={addField}><Plus size={16}/>Поле</button>
          <button className="btn" onClick={addRow}><Plus size={16}/>Запись</button>
          <button className="btn" onClick={()=>{ const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=db.name+'.json'; a.click(); URL.revokeObjectURL(a.href) }}><Download size={16}/>Скачать базу (JSON)</button>
        </div>
      </>}
    </>}
  </Modal>
}

function Sandbox({allDBs,sandbox,setSandbox,close}){
  const db = allDBs.find(d=>d.id===sandbox.dbId) || allDBs[0]
  const task = {db, kind:0, title:'Песочница', goals:[], tips:[], answer:{columns:[], totals:false}}
  const design = sandbox.design || empty(0)
  const sql = sandbox.sql ?? buildSQL(db, design)
  const update = patch => setSandbox(s=>({...s, design:{...design,...patch}, sql:null, result:null}))
  const save = patch => setSandbox(s=>({...s,...patch}))
  async function runIt(){
    let store
    try { store=createDB(await engine,db); const actual=run(store,db, sandbox.sqlMode ? sandbox.sql : sql); save({result:{actual,message:''}}) }
    catch(e){ save({result:{message:e.message}}) }
    finally{ store?.close() }
  }
  return <Modal title="Песочница — тренируйся свободно" close={close} wide>
    <p className="muted">Выбери базу (в том числе свою), собери запрос и запусти. Это режим свободной практики — как настоящий Access, только на сайте.</p>
    <div className="chips" style={{margin:'12px 0'}}>
      {allDBs.map(d => <button key={d.id} className="mini" aria-pressed={db.id===d.id} onClick={()=>setSandbox({dbId:d.id,design:empty(0),sql:null,sqlMode:false,result:null})}>{d.name}</button>)}
    </div>
    <div className="box" style={{overflow:'hidden'}}>
      <div className="toolbar">
        <div className="tabs">
          <button className={!sandbox.sqlMode ? 'on' : ''} onClick={()=>save({sqlMode:false})}><PanelsTopLeft/>Конструктор</button>
          <button className={sandbox.sqlMode ? 'on' : ''} onClick={()=>save({sqlMode:true, sql:sandbox.sql ?? buildSQL(db,design)})}><CodeXml/>SQL</button>
        </div>
        <div className="tools"><button onClick={()=>setSandbox(s=>({...s,design:empty(0),sql:null,result:null}))}><RotateCcw size={17}/><span>Сбросить</span></button></div>
      </div>
      <Query key={db.id + String(sandbox.sqlMode)} task={task} design={design} update={update} sqlMode={sandbox.sqlMode} sql={sandbox.sql ?? sql} setSql={text=>save({sql:text})}/>
      <div className="workspace-footer">
        <button className="btn primary" onClick={runIt}><Play size={18}/>Выполнить</button>
      </div>
    </div>
    {sandbox.result?.message && <p className="feedback wrong" style={{marginTop:16}}><CircleAlert/>{sandbox.result.message}</p>}
    {sandbox.result?.actual && <div style={{marginTop:16}}><p>Строк: {sandbox.result.actual.values.length}</p><TableData {...sandbox.result.actual}/></div>}
  </Modal>
}

function Guide({close,openData}) {
  return <Modal title="Шпаргалка по Access" close={close} wide>
    <p>Начни с билета №2, если пока не собирал запросы. В каждом билете слева есть готовая база: её можно скачать и открыть в Access.</p>
    {[
      [ListChecks,'Как собрать запрос', 'В Access: «Создание» → «Конструктор запросов». Добавь нужные таблицы и дважды щёлкни по полям. Здесь достаточно одного нажатия. Связи по кодам уже созданы. «Выполнить» покажет данные, «Проверить» сравнит их с заданием.'],
      [Table2,'Условия и сортировка','В строке «Условие отбора» под нужным полем пиши >30000, Between 200 And 400, "Казань" или Like "А*". Условия в одной строке работают как И. Если поле нужно только для отбора, сними галочку «Вывод на экран». Для дорогих товаров в начале выбери сортировку по убыванию.'],
      [Database,'Σ Итоги и группировка','Включи «Итоги» (в Access — «Групповые операции»). У поля, для которого нужна отдельная строка, оставь «Группировка». Для чисел выбери Sum — сумма, Count — число непустых значений, Avg — среднее, Min или Max — минимум или максимум. Условие до группировки задают операцией «Условие».'],
      [CodeXml,'Вычисляемое поле','В Access в строке «Поле» свободного столбца напиши, например, Стоимость: [Товары].[Цена] * [Продажи].[Количество]. В тренажёре нажми «Выражение» и введи имя отдельно. Для общей стоимости включи «Итоги» и выбери Sum.'],
      [PanelsTopLeft,'Форма','«Создание» → «Мастер форм». Выбери источник и перенеси нужные поля. Вид «В один столбец» показывает одну запись, «Ленточный» — список. Введи заголовок и нажми «Готово».'],
      [FileChartColumn,'Отчёт','«Создание» → «Мастер отчётов». Добавь поля, выбери уровень группировки, затем сортировку внутри групп. Для чисел нажми «Итоги» и отметь Sum, если требуется сумма. Проверь результат в предварительном просмотре.']
    ].map(([Icon,title,text],i) => <details key={title} open={!i}><summary><Icon/>{title}</summary><p>{text}</p></details>)}
    <div className="actions"><button className="btn" onClick={openData}><Database/>База билета</button><button className="btn primary" onClick={close}>К заданию</button></div>
  </Modal>
}

createRoot(document.getElementById('root')).render(<App/>)
