// OpenAI の strict: true(Structured Outputs)と Claude の strict tool use の制約を手で確かめる
// OpenAI: ルートは object(anyOf 不可)・すべての object に additionalProperties:false・properties のすべてを required・
//   使えない語(allOf / oneOf / not / if / then / else / patternProperties / dependentRequired ほか)・深さ 10 まで・
//   プロパティは合計 5000 まで・enum の値は合計 1000 まで
// Claude: additionalProperties:false が必須・数の制約(minimum / maximum / multipleOf)・文字の制約(minLength / maxLength)・
//   複雑な配列の制約(minItems 0/1 以外・maxItems・uniqueItems ほか)・再帰は不可

const OPENAI_BAD = ['allOf', 'oneOf', 'not', 'if', 'then', 'else', 'patternProperties', 'dependentRequired', 'dependentSchemas', 'unevaluatedProperties', 'propertyNames', 'contains']
const CLAUDE_BAD = ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'minLength', 'maxLength', 'maxItems', 'uniqueItems', 'contains', 'oneOf', 'not', 'if', 'then', 'else', 'patternProperties']
const KNOWN = new Set(['type', 'properties', 'required', 'additionalProperties', 'items', 'enum', 'const', 'anyOf', 'description', '$ref', '$defs', 'title', 'default', 'format', 'pattern', 'minItems'])

export type StrictIssue = { path: string; rule: string }

export function checkStrictSchema(schema: any): StrictIssue[] {
  const issues: StrictIssue[] = []
  let props = 0
  let enums = 0
  const walk = (s: any, path: string, depth: number) => {
    if (!s || typeof s !== 'object') {
      issues.push({ path, rule: 'schema is not an object' })
      return
    }
    if (depth > 10) issues.push({ path, rule: 'OpenAI: nesting deeper than 10' })
    for (const k of Object.keys(s)) {
      if (OPENAI_BAD.includes(k)) issues.push({ path, rule: `OpenAI strict: unsupported keyword ${k}` })
      if (CLAUDE_BAD.includes(k)) issues.push({ path, rule: `Claude strict: unsupported keyword ${k}` })
      if (!KNOWN.has(k) && !OPENAI_BAD.includes(k) && !CLAUDE_BAD.includes(k)) issues.push({ path, rule: `unknown keyword ${k}` })
    }
    if (s.minItems !== undefined && s.minItems > 1) issues.push({ path, rule: 'Claude strict: minItems other than 0/1' })
    const types = Array.isArray(s.type) ? s.type : s.type ? [s.type] : []
    if (types.includes('object')) {
      if (s.additionalProperties !== false) issues.push({ path, rule: 'object without additionalProperties:false' })
      if (!s.properties || typeof s.properties !== 'object') issues.push({ path, rule: 'object without properties' })
      const keys = Object.keys(s.properties ?? {})
      props += keys.length
      const req: string[] = Array.isArray(s.required) ? s.required : []
      for (const k of keys) if (!req.includes(k)) issues.push({ path: `${path}.${k}`, rule: 'OpenAI strict: property not in required' })
      for (const k of req) if (!keys.includes(k)) issues.push({ path: `${path}.${k}`, rule: 'required names a missing property' })
      for (const k of keys) walk(s.properties[k], `${path}.${k}`, depth + 1)
    }
    if (types.includes('array')) {
      if (!s.items) issues.push({ path, rule: 'array without items' })
      else walk(s.items, `${path}[]`, depth + 1)
    }
    if (Array.isArray(s.enum)) enums += s.enum.length
    if (Array.isArray(s.anyOf)) s.anyOf.forEach((x: any, i: number) => walk(x, `${path}|${i}`, depth + 1))
    if (types.length === 0 && !s.anyOf && !s.enum && s.const === undefined && !s.$ref) issues.push({ path, rule: 'no type' })
  }
  if (schema?.type !== 'object') issues.push({ path: '$', rule: 'root is not type object' })
  if (schema?.anyOf) issues.push({ path: '$', rule: 'OpenAI: root anyOf' })
  walk(schema, '$', 0)
  if (props > 5000) issues.push({ path: '$', rule: 'OpenAI: more than 5000 properties' })
  if (enums > 1000) issues.push({ path: '$', rule: 'OpenAI: more than 1000 enum values' })
  return issues
}