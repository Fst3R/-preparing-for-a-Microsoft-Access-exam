import { col } from './data.js'

export const empty = kind => kind
  ? {source: '', fields: [], name: '', layout: '', group: '', order: '', direction: 'ASC', total: ''}
  : {columns: [col(), col(), col()], totals: false}
export const hasField = c => !!(c.field || c.expression)
export const operations = {
  GROUP: 'Группировка', Sum: 'Sum', Count: 'Count', Avg: 'Avg', Min: 'Min', Max: 'Max', Where: 'Условие'
}
export const directions = {ASC: 'По возрастанию', DESC: 'По убыванию'}
export const ref = key => `[${key.split('.').join('].[')}]`
export const fieldList = db => db.tables.flatMap(t => t.fields.map(f => `${t.name}.${f}`))

function condition(expr, filter) {
  const value = filter.trim()
  if (/^(between|in|is|not|like)\b/i.test(value)) return `${expr} ${value}`
  const [, op, right] = value.match(/^(>=|<=|<>|=|<|>)?\s*(.*)$/)
  const literal = /^['"#[(]|^-?\d+(\.\d+)?$/.test(right) ? right : `"${right.replaceAll('"','""')}"`
  return `${expr} ${op || '='} ${literal}`
}

// Each training schema is a chain; include the intermediate tables just as in Access.
function fromSql(db, columns) {
  const used = new Set()
  columns.forEach(c => {
    if (c.field) used.add(c.field.split('.')[0])
    if (c.expression) {
      const names = c.expression.replace(/[[\]]/g, '').toLowerCase().split(/[^\p{L}\d_]+/u)
      db.tables.forEach(t => {
        if (names.includes(t.name.toLowerCase()) || t.fields.some(f => names.includes(f.toLowerCase()) &&
          db.tables.filter(other => other.fields.includes(f)).length === 1)) used.add(t.name)
      })
    }
  })
  const indices = db.tables.flatMap((t, i) => used.has(t.name) ? [i] : [])
  const start = indices.length ? Math.min(...indices) : 0
  let sql = ref(db.tables[start].name)
  for (let i = start + 1; i <= Math.max(...indices); i++) {
    const left = db.tables[i - 1], right = db.tables[i]
    const key = left.fields.find(f => right.fields.includes(f))
    if (i > start + 1) sql = `(${sql})`
    sql += `\n  INNER JOIN ${ref(right.name)} ON ${ref(left.name+'.'+key)} = ${ref(right.name+'.'+key)}`
  }
  return sql
}

export function buildSQL(db, design) {
  const fields = design.columns.filter(hasField)
  if (!fields.length) return ''
  const select = [], where = [], group = [], having = [], order = []
  for (const c of fields) {
    const raw = c.expression || ref(c.field)
    const op = design.totals ? c.op : 'GROUP'
    const aggregate = op !== 'GROUP' && op !== 'Where'
    const expr = aggregate ? `${op}(${raw})` : raw
    if (design.totals && op === 'GROUP') group.push(raw)
    if (c.visible && op !== 'Where') select.push(expr + (c.alias ? ` AS ${ref(c.alias)}` : ''))
    if (c.filter.trim()) (aggregate ? having : where).push(condition(expr, c.filter))
    if (c.sort && op !== 'Where') order.push(`${expr} ${c.sort}`)
  }
  if (!select.length) return ''
  let sql = `SELECT ${select.join(',\n       ')}\nFROM ${fromSql(db, fields)}`
  if (where.length) sql += '\nWHERE ' + where.join(' AND ')
  if (group.length) sql += '\nGROUP BY ' + group.join(', ')
  if (having.length) sql += '\nHAVING ' + having.join(' AND ')
  if (order.length) sql += '\nORDER BY ' + order.join(', ')
  return sql + ';'
}

export function createDB(SQL, db) {
  const store = new SQL.Database()
  for (const t of db.tables) {
    const defs = t.fields.map((f, i) => `${ref(f)} ${t.types[i] === 'number' ? 'INTEGER' : 'TEXT'}`)
    store.run(`CREATE TABLE ${ref(t.name)} (${defs})`)
    for (const row of t.rows) store.run(`INSERT INTO ${ref(t.name)} VALUES (${row.map(() => '?')})`, row)
  }
  store.run('PRAGMA query_only=ON')
  return store
}

function translate(db, text) {
  const identifiers = [...fieldList(db).flatMap(n => n.split('.'))]
  return text.replace(/'[^']*'|"[^"]*"|#[^#]+#|[\p{L}_][\p{L}\d_]*/gu, token => {
    if (token.startsWith('#')) {
      const d = token.slice(1,-1).replace(/^(\d\d)\.(\d\d)\.(\d{4})$/, '$3-$2-$1')
      return `'${d}'`
    }
    return identifiers.find(id => id.toLowerCase() === token.toLowerCase()) || token
  }).replace(/(like\s+)(["'])(.*?)\2/gi, (_, op, q, pattern) =>
    op + q + pattern.replaceAll('*','%').replaceAll('?','_') + q)
}

export function run(store, db, text) {
  const sql = text.trim().replace(/;$/, '')
  if (!sql) throw Error('Добавь хотя бы одно поле для вывода на экран или напиши SELECT в режиме SQL.')
  if (!/^select\b/i.test(sql) || /;|--|\/\*/.test(sql)) throw Error('Выполни один запрос на выборку, который начинается с SELECT.')
  if (sql.length > 4000 || (sql.match(/\b(join|select|from)\b/gi) || []).length > 6 || /,\s*\[?\p{L}+\]?\s*(?:,|$)/u.test(sql.split(/\bfrom\b/i)[1]?.split(/\b(where|group|order)\b/i)[0] || ''))
    throw Error('Используй один SELECT и связи INNER JOIN, как в конструкторе.')
  let statement
  try {
    statement = store.prepare(translate(db, sql))
    const columns = statement.getColumnNames()
    const values = []
    while (statement.step()) {
      if (values.length >= 500) throw Error('Получилось больше 500 строк. Проверь связи между таблицами.')
      values.push(statement.get())
    }
    return {columns, values}
  } catch (error) {
    const msg = error.message
      .replace('no such table: ', 'Не найдена таблица: ')
      .replace('no such column: ', 'Проверь имя поля: ')
      .replace('ambiguous column name: ', 'Укажи таблицу перед полем: ')
      .replace('no such function: ', 'Неизвестная функция: ')
      .replace(/near (.*): syntax error/, 'Проверь синтаксис рядом с $1.')
      .replace('incomplete input', 'Запрос не закончен. Проверь скобки и названия полей.')
      .replace(/misuse of aggregate.*/, 'Проверь группировку. Условие на итоговую функцию указывают в HAVING.')
    throw Error(msg)
  } finally { statement?.free() }
}

const valueKey = value => typeof value === 'number' ? Math.round(value * 1e6) / 1e6 : value
const bag = rows => JSON.stringify(rows.map(r => JSON.stringify(r.map(valueKey))).sort())

// Compare data, not the spelling of a query. Allow field permutations and tied sort values.
export function checkQuery(task, actual, expected) {
  const columns = task.answer.columns.filter(c => c.visible)
  if (actual.columns.length !== columns.length)
    return `Нужно вывести ${columns.length} столбца, сейчас — ${actual.columns.length}. Проверь галочки «Вывод на экран».`
  if (actual.values.length !== expected.values.length)
    return `Получилось строк: ${actual.values.length}, ожидается: ${expected.values.length}. ` +
      (task.answer.totals ? 'Проверь «Итоги», группировку и условия отбора.' : 'Проверь условия отбора и связи таблиц.')
  const taken = new Set()
  const indices = []
  for (const [i, c] of columns.entries()) {
    const target = bag(expected.values.map(row => [row[i]]))
    const idx = actual.columns.findIndex((_, j) => !taken.has(j) && bag(actual.values.map(row => [row[j]])) === target)
    if (idx < 0) return `Проверь столбец «${c.alias || c.field.split('.')[1]}». ` +
      (c.expression ? 'Проверь выражение и способ подсчёта.' : c.op !== 'GROUP' ? 'Проверь групповую операцию.' : 'Значения не совпадают с заданием.')
    taken.add(idx)
    indices.push(idx)
  }
  const aligned = actual.values.map(row => indices.map(j => row[j]))
  if (bag(aligned) !== bag(expected.values)) return 'Поля выбраны верно, но данные в строках не совпадают. Проверь связи.'
  const sort = columns.findIndex(c => c.sort)
  if (sort !== -1 && aligned.some((r, i) => valueKey(r[sort]) !== valueKey(expected.values[i][sort])))
    return 'Значения верные! Осталось исправить порядок сортировки.'
  return ''
}

export function checkWizard(task, design) {
  const a = task.answer
  if (design.source !== a.source) return 'Проверь, какая таблица выбрана источником данных.'
  if (a.fields.length !== design.fields.length || a.fields.some(f => !design.fields.includes(f))) return 'Сверь выбранные поля со списком в задании.'
  if (task.kind === 1) {
    if (a.layout !== design.layout) return 'Проверь, как должны располагаться поля формы.'
    if (a.name.toLowerCase() !== design.name.trim().toLowerCase()) return 'Замени заголовок формы на название из задания.'
  } else {
    if (a.group !== design.group) return 'Проверь уровень группировки отчёта.'
    if (a.order !== design.order || a.direction !== design.direction) return 'Проверь поле и направление сортировки.'
    if (a.total !== design.total) return 'Проверь, нужна ли сумма в каждой группе и какое поле нужно сложить.'
  }
  return ''
}
