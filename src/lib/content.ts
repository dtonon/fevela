import { NostrEvent } from '@nostr/tools/core'
import { Block, parse } from '@nostr/tools/nip27'

const COUNTRY_TLDS =
  'ac ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bm bn bo br bs bt bw by bz ' +
  'ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg er es et eu fi fj fk ' +
  'fm fo fr ga gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir ' +
  'is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mg mh mk ' +
  'ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl ' +
  'pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sk sl sm sn so sr ss st su sv sx sy sz tc ' +
  'td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug uk us uy uz va vc ve vg vi vn vu wf ws ye yt za zm zw'

const GENERIC_TLDS =
  'com net org edu gov mil int info biz name pro mobi xyz app dev page blog art news online site tech store ' +
  'shop club live space website link cloud network digital media email world today life one top wiki chat ' +
  'fun lol social community group agency studio design science academy software solutions services systems ' +
  'tools zone works earth ninja guru rocks wtf bot fyi land city host press market exchange finance money ' +
  'cash family games run icu vip win lat moe ink lgbt pub cafe xxx porn'

const TLDS = new Set([...COUNTRY_TLDS.split(' '), ...GENERIC_TLDS.split(' ')])

// Also common file extensions, linked only when followed by a path
const PATH_ONLY_TLDS = new Set([
  'md',
  'py',
  'sh',
  'rs',
  'pl',
  'pm',
  'ml',
  'so',
  'ps',
  'sc',
  'cs',
  'rb'
])

const BARE_URL_REGEX =
  /(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+([a-zA-Z]{2,24})(?::\d{2,5})?([/?#][^\s<>"]*)?/g

const trimTrailing = (candidate: string) => {
  let result = candidate
  for (;;) {
    const last = result[result.length - 1]
    if (/[.,;:!?'"*_]/.test(last)) {
      result = result.slice(0, -1)
    } else if (last === ')' && result.split('(').length <= result.split(')').length - 1) {
      result = result.slice(0, -1)
    } else if (last === ']' && result.split('[').length <= result.split(']').length - 1) {
      result = result.slice(0, -1)
    } else {
      return result
    }
  }
}

function* splitBareUrls(block: Extract<Block, { type: 'text' }>): Generator<Block> {
  const text = block.text
  let cursor = 0

  for (const match of text.matchAll(BARE_URL_REGEX)) {
    const index = match.index
    const tld = match[1]
    const before = text[index - 1]
    const after = text[index + match[0].length]

    // Skip emails, NIP-05, uppercase endings like "done.So" and parts of longer tokens
    if (before && /[\w@./:-]/.test(before)) continue
    if (after && /[\w@-]/.test(after)) continue
    if (tld !== tld.toLowerCase() || !TLDS.has(tld)) continue

    const candidate = trimTrailing(match[0])
    const domainEnd = index + match[0].length - (match[2]?.length ?? 0)
    const hasPath = index + candidate.length > domainEnd
    if (PATH_ONLY_TLDS.has(tld) && !hasPath) continue

    if (index > cursor) {
      yield {
        type: 'text',
        text: text.slice(cursor, index),
        start: block.start + cursor,
        end: block.start + index
      }
    }
    yield {
      type: 'url',
      url: 'https://' + candidate,
      start: block.start + index,
      end: block.start + index + candidate.length
    }
    cursor = index + candidate.length
  }

  if (cursor === 0) {
    yield block
  } else if (cursor < text.length) {
    yield {
      type: 'text',
      text: text.slice(cursor),
      start: block.start + cursor,
      end: block.end
    }
  }
}

// Like nip27 parse, but also links URLs written without a scheme
export function* parseContent(content: string | NostrEvent): Generator<Block> {
  for (const block of parse(content)) {
    if (block.type === 'text') {
      yield* splitBareUrls(block)
    } else {
      yield block
    }
  }
}
