// Development-only OpenAI-compatible mock server for SkillForge.
// Usage: node scripts/mock-ai-server.mjs
// Point the app at http://127.0.0.1:8787/v1 with any dummy key.
import { createServer } from 'node:http'

const PORT = Number(process.env.MOCK_AI_PORT ?? 8787)
const BAD_ONCE = process.env.MOCK_BAD_ONCE === '1'
const TRUNCATE_ONCE = process.env.MOCK_TRUNCATE_ONCE === '1'
let badEmitted = false
let truncateEmitted = false
let requestCount = 0

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = ''
    request.on('data', (chunk) => {
      body += chunk
    })
    request.on('end', () => {
      try {
        resolve(JSON.parse(body))
      } catch (error) {
        reject(error)
      }
    })
    request.on('error', reject)
  })
}

function userPayload(payload) {
  const message = payload.messages?.find((item) => item.role === 'user')
  if (!message) return {}
  try {
    return JSON.parse(message.content)
  } catch {
    return {}
  }
}

function domainPlan(text, existingDomains = []) {
  const base = text.replace(/^我想学习|^学习|^学习一下/, '').trim() || '新领域'
  let title = base.slice(0, 40)
  if (existingDomains.some((domain) => domain.title === title)) {
    title = `${title}进阶`
  }
  const titles = [
    '概念地图',
    '环境与工具',
    '基础操作',
    '核心概念',
    '第一个小练习',
    '常见错误',
    '进阶方法',
    '组合练习',
    '小项目',
    '复盘与优化',
    '综合挑战',
    '最终项目'
  ]
  const stages = [
    'beginner',
    'beginner',
    'beginner',
    'elementary',
    'elementary',
    'elementary',
    'intermediate',
    'intermediate',
    'intermediate',
    'advanced',
    'advanced',
    'advanced'
  ]
  const difficulties = [
    'easy',
    'easy',
    'easy',
    'medium',
    'medium',
    'medium',
    'medium',
    'hard',
    'hard',
    'hard',
    'hard',
    'boss'
  ]
  const nodes = titles.map((nodeTitle, index) => ({
    tempId: `tmp_node_${index + 1}`,
    title: `${base.slice(0, 14)} · ${nodeTitle}`,
    aliases: index === 0 ? [base] : [],
    description: `围绕「${base}」的${nodeTitle}，可在一天内完成。`,
    icon: null,
    difficulty: difficulties[index],
    xp: null,
    stage: stages[index]
  }))
  const edges = Array.from({ length: titles.length - 1 }, (_, index) => ({
    tempId: `tmp_edge_${index + 1}`,
    sourceTempId: `tmp_node_${index + 1}`,
    targetTempId: `tmp_node_${index + 2}`,
    type: 'prerequisite',
    note: ''
  }))
  edges.push({
    tempId: `tmp_edge_${edges.length + 1}`,
    sourceTempId: 'tmp_node_2',
    targetTempId: 'tmp_node_4',
    type: 'related',
    note: ''
  })
  return {
    title,
    description: `围绕「${base}」的入门到进阶路径。`,
    icon: 'book',
    color: '#5B9BD5',
    nodes,
    edges
  }
}

function analysisResponse(payload) {
  const user = userPayload(payload)
  const text = String(user.text ?? '')
  const nodes = Array.isArray(user.nodes) ? user.nodes : []
  const domains = Array.isArray(user.domains) ? user.domains : []

  if (/量子|新领域|从头学一个全新/.test(text)) {
    return {
      summary: `你想学习「${text.slice(0, 40)}」，这是一个全新的领域。`,
      concepts: ['全新领域', '入门路径'],
      advice: '先建立基础概念，再按前置关系逐步推进。',
      matches: [],
      createNode: null,
      createDomain: domainPlan(text, domains)
    }
  }

  if (/泰勒|新节点|补充一个/.test(text) && domains.length > 0) {
    const firstNode = nodes[0]
    return {
      summary: '这条记录包含一个现有目录中没有的知识点。',
      concepts: ['泰勒展开'],
      advice: '先补齐极限与导数基础，再进入泰勒展开。',
      matches: [],
      createNode: {
        domainId: domains[0].id,
        title: text.includes('泰勒') ? '泰勒展开' : text.slice(0, 20),
        aliases: ['泰勒公式'],
        description: '用多项式逼近函数，是级数与极限的综合应用。',
        icon: null,
        difficulty: 'medium',
        xp: null,
        stage: 'intermediate',
        links: firstNode
          ? [{ nodeId: firstNode.id, type: 'prerequisite', direction: 'in' }]
          : [],
        lightAfterCreate: true
      },
      createDomain: null
    }
  }

  const keywordGroups = [
    ['极限', '高数', '第一章'],
    ['python', '函数', '列表'],
    ['英语', '写作', '段落'],
    ['导数', '微分'],
    ['积分']
  ]
  let match = nodes.find((node) =>
    keywordGroups.some(
      (group) =>
        group.some((keyword) => text.toLowerCase().includes(keyword)) &&
        (node.title.toLowerCase().includes(group[0]) ||
          (node.aliases ?? []).some((alias) => alias.includes(group[0])))
    )
  )
  if (/python/i.test(text) || text.includes('列表')) {
    match =
      nodes.find(
        (node) =>
          String(node.domainId).includes('py') &&
          /函数|数据结构|基础语法/.test(node.title)
      ) ?? match
  } else if (/英语|写作|段落/.test(text)) {
    match =
      nodes.find(
        (node) =>
          String(node.domainId).includes('writing') &&
          /段落|句子|写作/.test(node.title)
      ) ?? match
  }
  if (!match) match = nodes[0]

  return {
    summary: `你学习了「${text.slice(0, 40)}」。`,
    concepts: match ? [match.title] : [],
    advice: '用自己的话复述核心概念，并在 24 小时内复习一次。',
    matches: match
      ? [{ nodeId: match.id, confidence: 0.93, reason: '标题或别名与记录匹配' }]
      : [],
    createNode: null,
    createDomain: null
  }
}

function nodeDraftResponse(payload) {
  const user = userPayload(payload)
  const text = String(user.titleHint || user.text || '新节点')
  const nodes = Array.isArray(user.nodes) ? user.nodes : []
  return {
    title: text.slice(0, 80),
    aliases: [text.slice(0, 20)],
    description: 'AI 生成的节点草稿，可继续修改。',
    icon: null,
    difficulty: 'medium',
    xp: null,
    stage: 'beginner',
    links: nodes[0]
      ? [{ nodeId: nodes[0].id, type: 'prerequisite', direction: 'in' }]
      : []
  }
}

const server = createServer(async (request, response) => {
  if (request.method !== 'POST' || !request.url?.endsWith('/chat/completions')) {
    response.writeHead(404)
    response.end('not found')
    return
  }

  requestCount += 1
  try {
    const payload = await readBody(request)
    const system =
      payload.messages?.find((message) => message.role === 'system')?.content ?? ''
    const inputSize = JSON.stringify(payload.messages ?? []).length

    let content
    if (system.includes('学习分析器')) {
      content = JSON.stringify(analysisResponse(payload))
    } else if (system.includes('领域规划器')) {
      const user = userPayload(payload)
      content = JSON.stringify(domainPlan(String(user.text ?? '新领域'), user.domains ?? []))
    } else if (system.includes('节点草稿助手')) {
      content = JSON.stringify(nodeDraftResponse(payload))
    } else {
      content = JSON.stringify({ ok: true })
    }

    let finishReason = 'stop'
    if (BAD_ONCE && !badEmitted) {
      badEmitted = true
      content = '```json\n{ this is not valid json\n```'
    }
    if (TRUNCATE_ONCE && !truncateEmitted) {
      truncateEmitted = true
      content = content.slice(0, Math.max(40, Math.floor(content.length * 0.6)))
      finishReason = 'length'
    }

    console.log(
      `#${requestCount} ${system.includes('学习分析器') ? 'analysis' : system.includes('领域规划器') ? 'domain' : system.includes('节点草稿助手') ? 'draft' : 'other'} input=${inputSize}B auth=${Boolean(request.headers.authorization)}`
    )

    const body = JSON.stringify({
      choices: [{ message: { role: 'assistant', content }, finish_reason: finishReason }]
    })
    response.writeHead(200, {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body)
    })
    response.end(body)
  } catch (error) {
    response.writeHead(500, { 'Content-Type': 'application/json' })
    response.end(JSON.stringify({ error: String(error) }))
  }
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`mock AI server: http://127.0.0.1:${PORT}/v1`)
})
