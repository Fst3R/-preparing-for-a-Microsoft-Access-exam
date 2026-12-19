import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { databases } from './data.js'

mkdirSync('bases', {recursive: true})
for (const db of databases) {
  const path = `bases/${db.id}.accdb`
  if (existsSync(path)) throw Error(`Move ${path} before regenerating it`)
  execFileSync('powershell.exe', ['-NoProfile', '-Command', `
    $ErrorActionPreference = 'Stop'
    [Console]::InputEncoding = [Text.Encoding]::UTF8
    $def = [Console]::In.ReadToEnd() | ConvertFrom-Json
    $engine = New-Object -ComObject DAO.DBEngine.120
    $db = $engine.CreateDatabase((Join-Path $pwd '${path}'), ';LANGID=0x0419;CP=1251;COUNTRY=0', 128)
    try {
      $types = @{number='LONG'; date='DATETIME'; text='TEXT(100)'}
      foreach ($t in $def.tables) {
        $parts = for ($i=0; $i -lt $t.fields.Length; $i++) {
          $type = if ($i -eq 0) {'COUNTER PRIMARY KEY'} else {$types[$t.types[$i]]}
          "[$($t.fields[$i])] $type"
        }
        $db.Execute("CREATE TABLE [$($t.name)] (" + ($parts -join ', ') + ')',128)
        foreach ($row in $t.rows) {
          $values = for ($i=0; $i -lt $row.Length; $i++) {
            switch ($t.types[$i]) {
              text {"'" + $row[$i].Replace("'","''") + "'"}
              date {"#" + $row[$i].Replace('-','/') + "#"}
              number {$row[$i]}
            }
          }
          $fields = '[' + ($t.fields -join '],[') + ']'
          $db.Execute("INSERT INTO [$($t.name)] ($fields) VALUES (" + ($values -join ', ') + ')',128)
        }
      }
      foreach ($t in $def.tables) {
        $key = $t.fields[0]
        foreach ($child in $def.tables) {
          if ($child.name -ne $t.name -and $child.fields -contains $key) {
            $db.Execute("ALTER TABLE [$($child.name)] ADD CONSTRAINT [ref_$key] FOREIGN KEY ([$key]) REFERENCES [$($t.name)] ([$key])",128)
          }
        }
      }
    } finally { $db.Close() }
  `], { input: JSON.stringify(db) })
}
